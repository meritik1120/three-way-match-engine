const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();

const PurchaseOrder = require('../models/PurchaseOrder');
const Grn = require('../models/Grn');
const Invoice = require('../models/Invoice');
const MatchAudit = require('../models/MatchAudit');

const { extractDocument } = require('../services/gemini');
const { resolveItems } = require('../services/masterResolution');
const {
  normalisePoPayload,
  normaliseGrnPayload,
  normaliseInvoicePayload,
  assertRequired,
} = require('../utils/validation');
const { checkDuplicatePo, checkDuplicateGrn, checkDuplicateInvoice } = require('../services/duplication');

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Unsupported file type. Only PDF/PNG/JPG/WEBP are accepted.'));
    }
    cb(null, true);
  },
});

async function addAuditStep(poNumber, step, status, message) {
  if (!poNumber) return;
  await MatchAudit.findOneAndUpdate(
    { poNumber },
    { $push: { steps: { step, status, message, at: new Date() } } },
    { upsert: true, new: true }
  );
}

// POST /documents/upload  (multipart: file, documentType)
router.post('/upload', upload.single('file'), async (req, res) => {
  const { documentType } = req.body;
  const file = req.file;

  if (!file) return res.status(400).json({ error: 'file is required' });
  if (!['po', 'grn', 'invoice'].includes(documentType)) {
    fs.unlink(file.path, () => {});
    return res.status(400).json({ error: 'documentType must be one of: po, grn, invoice' });
  }

  let parsed;
  try {
    parsed = await extractDocument(documentType, file.path, file.mimetype);
  } catch (err) {
    await addAuditStep(null, 'parse', 'error', err.message);
    return res.status(422).json({
      error: 'Failed to extract structured data from the document',
      detail: err.message,
    });
  }

  let payload;
  if (documentType === 'po') payload = normalisePoPayload(parsed);
  else if (documentType === 'grn') payload = normaliseGrnPayload(parsed);
  else payload = normaliseInvoicePayload(parsed);

  const validationError = assertRequired(documentType, payload);
  if (validationError) {
    await addAuditStep(payload.poNumber || null, 'validate', 'error', validationError);
    return res.status(422).json({ error: 'Extracted data failed validation', detail: validationError });
  }

  await addAuditStep(payload.poNumber, 'parse', 'ok', `Parsed ${documentType} successfully`);

  // Master resolution — never blocks persistence
  const resolvedItems = await resolveItems(payload.items);
  const unmappedCount = resolvedItems.filter((i) => i.unmappedReason).length;
  await addAuditStep(
    payload.poNumber,
    'resolve_master',
    unmappedCount > 0 ? 'warning' : 'ok',
    unmappedCount > 0
      ? `${unmappedCount} item(s) could not be resolved to a SKU Master record`
      : 'All items resolved to SKU Master'
  );

  const fileMeta = {
    sourceFile: file.filename,
    originalFileName: file.originalname,
    mimeType: file.mimetype,
  };

  try {
    let saved;
    let duplicateReason = null;

    if (documentType === 'po') {
      saved = await PurchaseOrder.create({
        poNumber: payload.poNumber,
        poDate: payload.poDate,
        vendorName: payload.vendorName,
        items: resolvedItems,
        rawParsed: parsed,
        ...fileMeta,
      });
      duplicateReason = await checkDuplicatePo(saved);
    } else if (documentType === 'grn') {
      saved = await Grn.create({
        grnNumber: payload.grnNumber,
        poNumber: payload.poNumber,
        grnDate: payload.grnDate,
        items: resolvedItems,
        rawParsed: parsed,
        ...fileMeta,
      });
      duplicateReason = await checkDuplicateGrn(saved);
    } else {
      saved = await Invoice.create({
        invoiceNumber: payload.invoiceNumber,
        poNumber: payload.poNumber,
        invoiceDate: payload.invoiceDate,
        items: resolvedItems,
        rawParsed: parsed,
        ...fileMeta,
      });
      duplicateReason = await checkDuplicateInvoice(saved);
    }

    await addAuditStep(
      payload.poNumber,
      'persist',
      'ok',
      `${documentType.toUpperCase()} ${saved._id} persisted`
    );

    if (duplicateReason) {
      await addAuditStep(payload.poNumber, 'duplicate_check', 'warning', duplicateReason);
    } else {
      await addAuditStep(payload.poNumber, 'duplicate_check', 'ok', 'No duplicate detected');
    }

    return res.status(201).json({
      document: saved,
      documentType,
      unmappedItemCount: unmappedCount,
      duplicate: duplicateReason,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to persist document', detail: err.message });
  }
});

function modelFor(type) {
  return { po: PurchaseOrder, grn: Grn, invoice: Invoice }[type];
}

// GET /documents?type=&poNumber=
router.get('/', async (req, res) => {
  const { type, poNumber } = req.query;
  const types = type ? [type] : ['po', 'grn', 'invoice'];

  try {
    const results = {};
    for (const t of types) {
      const Model = modelFor(t);
      if (!Model) continue;
      const filter = poNumber ? { poNumber } : {};
      results[t] = await Model.find(filter).sort({ createdAt: 1 }).populate('items.skuMaster');
    }
    return res.json(results);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch documents', detail: err.message });
  }
});

async function findDocById(id) {
  for (const [type, Model] of Object.entries({ po: PurchaseOrder, grn: Grn, invoice: Invoice })) {
    const doc = await Model.findById(id).populate('items.skuMaster');
    if (doc) return { type, doc };
  }
  return null;
}

// GET /documents/:id
router.get('/:id', async (req, res) => {
  try {
    const found = await findDocById(req.params.id);
    if (!found) return res.status(404).json({ error: 'Document not found' });
    return res.json({ documentType: found.type, document: found.doc });
  } catch (err) {
    return res.status(400).json({ error: 'Invalid document id' });
  }
});

// GET /documents/:id/file
router.get('/:id/file', async (req, res) => {
  try {
    const found = await findDocById(req.params.id);
    if (!found) return res.status(404).json({ error: 'Document not found' });
    const filePath = path.join(UPLOAD_DIR, found.doc.sourceFile || '');
    if (!found.doc.sourceFile || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Original file is not available for preview' });
    }
    return res.sendFile(path.resolve(filePath));
  } catch (err) {
    return res.status(400).json({ error: 'Invalid document id' });
  }
});

module.exports = router;
