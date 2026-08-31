const PurchaseOrder = require('../models/PurchaseOrder');
const Grn = require('../models/Grn');
const Invoice = require('../models/Invoice');

/**
 * Runs right after a document is persisted. Checks whether this exact
 * document (by its natural key) already existed BEFORE this insert, and
 * flags the newly-inserted doc as a duplicate if so. We never overwrite or
 * reject — the new doc is already stored; this only sets isDuplicate and
 * returns a reason code for the audit log / upload response.
 */
async function checkDuplicatePo(newDoc) {
  const priorCount = await PurchaseOrder.countDocuments({
    poNumber: newDoc.poNumber,
    _id: { $ne: newDoc._id },
  });
  if (priorCount > 0) {
    newDoc.isDuplicate = true;
    await newDoc.save();
    return 'duplicate_po';
  }
  return null;
}

async function checkDuplicateGrn(newDoc) {
  const priorCount = await Grn.countDocuments({
    poNumber: newDoc.poNumber,
    grnNumber: newDoc.grnNumber,
    _id: { $ne: newDoc._id },
  });
  if (priorCount > 0) {
    newDoc.isDuplicate = true;
    await newDoc.save();
    return 'duplicate_document';
  }
  return null;
}

async function checkDuplicateInvoice(newDoc) {
  const priorCount = await Invoice.countDocuments({
    poNumber: newDoc.poNumber,
    invoiceNumber: newDoc.invoiceNumber,
    _id: { $ne: newDoc._id },
  });
  if (priorCount > 0) {
    newDoc.isDuplicate = true;
    await newDoc.save();
    return 'duplicate_document';
  }
  return null;
}

module.exports = { checkDuplicatePo, checkDuplicateGrn, checkDuplicateInvoice };
