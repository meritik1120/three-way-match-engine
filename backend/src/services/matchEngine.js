const PurchaseOrder = require('../models/PurchaseOrder');
const Grn = require('../models/Grn');
const Invoice = require('../models/Invoice');
const { normalise } = require('./masterResolution');

const HARD_CODES = new Set([
  'grn_qty_exceeds_po_qty',
  'invoice_qty_exceeds_grn_qty',
  'invoice_qty_exceeds_po_qty',
  'invoice_date_after_po_date',
  'duplicate_po',
  'duplicate_document',
  'item_missing_in_po',
]);

const SOFT_CODES = new Set(['price_mismatch', 'mrp_mismatch', 'unmapped_master_sku']);

function avg(nums) {
  const valid = nums.filter((n) => typeof n === 'number' && !Number.isNaN(n));
  if (!valid.length) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

/**
 * The matching key for an item: the resolved SkuMaster's id when available,
 * otherwise the normalised raw itemCode. This is what lets a PO line and a
 * GRN/Invoice line for the "same" physical product be compared even when
 * their description text differs, while still surfacing unresolved items
 * (grouped by their own normalised code) rather than dropping them.
 */
function keyFor(item) {
  if (item.skuMaster) {
    const id = item.skuMaster._id ? String(item.skuMaster._id) : String(item.skuMaster);
    return `sku:${id}`;
  }
  return `raw:${normalise(item.itemCode)}`;
}

function makeEmptyEntry(key) {
  return {
    key,
    skuMaster: null,
    description: '',
    itemCodes: new Set(),
    poQty: 0,
    grnQty: 0,
    invoiceQty: 0,
    invoiceRates: [],
    invoiceMrps: [],
    grnMrps: [],
    inPo: false,
    inGrn: false,
    inInvoice: false,
    reasons: new Set(),
  };
}

/**
 * Recomputes the full three-way match for a poNumber from whatever
 * documents currently exist in the DB. Always live — never cached.
 */
async function computeMatch(poNumber) {
  const [pos, grns, invoices] = await Promise.all([
    PurchaseOrder.find({ poNumber }).sort({ createdAt: 1 }).populate('items.skuMaster').lean(),
    Grn.find({ poNumber }).sort({ createdAt: 1 }).populate('items.skuMaster').lean(),
    Invoice.find({ poNumber }).sort({ createdAt: 1 }).populate('items.skuMaster').lean(),
  ]);

  if (pos.length === 0 || grns.length === 0 || invoices.length === 0) {
    return {
      poNumber,
      status: 'insufficient_documents',
      docCounts: { po: pos.length, grn: grns.length, invoice: invoices.length },
      reasons: [],
      items: [],
      documents: { purchaseOrders: pos, grns, invoices },
    };
  }

  // Primary PO = first non-duplicate PO uploaded (falls back to the first
  // uploaded PO if, somehow, all are flagged). Later duplicate POs are
  // stored and surfaced as a conflict but do not contribute to totals —
  // this avoids silently double-counting ordered quantity.
  const primaryPo = pos.find((p) => !p.isDuplicate) || pos[0];
  const duplicatePos = pos.filter((p) => p !== primaryPo);

  const nonDuplicateGrns = grns.filter((g) => !g.isDuplicate);
  const duplicateGrns = grns.filter((g) => g.isDuplicate);
  const nonDuplicateInvoices = invoices.filter((i) => !i.isDuplicate);
  const duplicateInvoices = invoices.filter((i) => i.isDuplicate);

  const itemMap = new Map();
  const ensure = (key) => {
    if (!itemMap.has(key)) itemMap.set(key, makeEmptyEntry(key));
    return itemMap.get(key);
  };

  for (const item of primaryPo.items) {
    const key = keyFor(item);
    const e = ensure(key);
    e.poQty += Number(item.quantity) || 0;
    e.inPo = true;
    if (!e.description) e.description = item.description;
    e.itemCodes.add(item.itemCode);
    if (item.skuMaster) e.skuMaster = item.skuMaster;
    if (item.unmappedReason) e.reasons.add('unmapped_master_sku');
  }

  for (const grn of nonDuplicateGrns) {
    for (const item of grn.items) {
      const key = keyFor(item);
      const e = ensure(key);
      e.grnQty += Number(item.receivedQuantity) || 0;
      e.inGrn = true;
      if (!e.description) e.description = item.description;
      e.itemCodes.add(item.itemCode);
      if (item.skuMaster) e.skuMaster = item.skuMaster;
      if (item.mrp !== null && item.mrp !== undefined) e.grnMrps.push(item.mrp);
      if (item.unmappedReason) e.reasons.add('unmapped_master_sku');
    }
  }

  for (const inv of nonDuplicateInvoices) {
    for (const item of inv.items) {
      const key = keyFor(item);
      const e = ensure(key);
      e.invoiceQty += Number(item.quantity) || 0;
      e.inInvoice = true;
      if (!e.description) e.description = item.description;
      e.itemCodes.add(item.itemCode);
      if (item.skuMaster) e.skuMaster = item.skuMaster;
      if (item.unitRate !== null && item.unitRate !== undefined) e.invoiceRates.push(item.unitRate);
      if (item.mrp !== null && item.mrp !== undefined) e.invoiceMrps.push(item.mrp);
      if (item.unmappedReason) e.reasons.add('unmapped_master_sku');
    }
  }

  // Item-level reason codes
  for (const e of itemMap.values()) {
    if (!e.inPo && (e.inGrn || e.inInvoice)) {
      e.reasons.add('item_missing_in_po');
    }
    if (e.grnQty > e.poQty) e.reasons.add('grn_qty_exceeds_po_qty');
    if (e.invoiceQty > e.grnQty) e.reasons.add('invoice_qty_exceeds_grn_qty');
    if (e.invoiceQty > e.poQty) e.reasons.add('invoice_qty_exceeds_po_qty');

    if (e.skuMaster && e.skuMaster.agreedRate !== null && e.skuMaster.agreedRate !== undefined && e.skuMaster.agreedRate !== 0 && e.invoiceRates.length) {
      const rate = avg(e.invoiceRates);
      const tolerance = e.skuMaster.priceTolerance ?? 0.05;
      const diff = Math.abs(rate - e.skuMaster.agreedRate) / e.skuMaster.agreedRate;
      if (diff > tolerance) e.reasons.add('price_mismatch');
    }

    if (e.skuMaster && e.skuMaster.mrp !== null && e.skuMaster.mrp !== undefined && e.skuMaster.mrp !== 0) {
      const mrpValues = [...e.invoiceMrps, ...e.grnMrps];
      for (const mrp of mrpValues) {
        const diff = Math.abs(mrp - e.skuMaster.mrp) / e.skuMaster.mrp;
        if (diff > 0.01) {
          e.reasons.add('mrp_mismatch');
          break;
        }
      }
    }
  }

  // Document-level reasons
  const docReasons = [];
  if (duplicatePos.length) {
    docReasons.push({
      code: 'duplicate_po',
      message: `${duplicatePos.length} duplicate PO upload(s) found for ${poNumber}`,
    });
  }
  for (const g of duplicateGrns) {
    docReasons.push({ code: 'duplicate_document', message: `Duplicate GRN ${g.grnNumber}` });
  }
  for (const i of duplicateInvoices) {
    docReasons.push({ code: 'duplicate_document', message: `Duplicate Invoice ${i.invoiceNumber}` });
  }
  if (primaryPo.poDate) {
    for (const inv of nonDuplicateInvoices) {
      if (inv.invoiceDate && new Date(inv.invoiceDate) > new Date(primaryPo.poDate)) {
        docReasons.push({
          code: 'invoice_date_after_po_date',
          message: `Invoice ${inv.invoiceNumber} is dated after the PO date`,
        });
      }
    }
  }

  const items = [...itemMap.values()].map((e) => ({
    key: e.key,
    itemCodes: [...e.itemCodes],
    description: e.description,
    skuMaster: e.skuMaster,
    poQty: e.poQty,
    grnQty: e.grnQty,
    invoiceQty: e.invoiceQty,
    avgInvoiceRate: avg(e.invoiceRates),
    reasons: [...e.reasons],
  }));

  const anyItemHard = items.some((it) => it.reasons.some((r) => HARD_CODES.has(r)));
  const anyItemSoft = items.some((it) => it.reasons.some((r) => SOFT_CODES.has(r)));
  const anyDocHard = docReasons.some((r) => HARD_CODES.has(r.code));

  const fullyReconciled = items.every(
    (it) => it.poQty === it.grnQty && it.grnQty === it.invoiceQty && it.reasons.length === 0
  );

  let status;
  if (anyDocHard || anyItemHard) {
    status = 'mismatch';
  } else if (!fullyReconciled || anyItemSoft) {
    status = 'partially_matched';
  } else {
    status = 'matched';
  }

  return {
    poNumber,
    status,
    docCounts: { po: pos.length, grn: grns.length, invoice: invoices.length },
    reasons: docReasons,
    items,
    documents: {
      purchaseOrders: pos,
      grns,
      invoices,
    },
  };
}

module.exports = { computeMatch, HARD_CODES, SOFT_CODES, keyFor };
