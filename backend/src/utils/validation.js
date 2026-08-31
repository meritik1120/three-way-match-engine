/**
 * Coerces / defends against Gemini returning strings where numbers or
 * dates are expected. Treats Gemini output as untrusted input.
 */
function toNumberOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(String(val).replace(/,/g, ''));
  return Number.isNaN(n) ? null : n;
}

function toDateOrNull(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function normalisePoPayload(parsed) {
  return {
    poNumber: String(parsed.poNumber || '').trim(),
    poDate: toDateOrNull(parsed.poDate),
    vendorName: parsed.vendorName ? String(parsed.vendorName).trim() : '',
    items: (parsed.items || []).map((it) => ({
      itemCode: String(it.itemCode || '').trim(),
      description: it.description ? String(it.description).trim() : '',
      quantity: toNumberOrNull(it.quantity) || 0,
    })),
  };
}

function normaliseGrnPayload(parsed) {
  return {
    grnNumber: String(parsed.grnNumber || '').trim(),
    poNumber: String(parsed.poNumber || '').trim(),
    grnDate: toDateOrNull(parsed.grnDate),
    items: (parsed.items || []).map((it) => ({
      itemCode: String(it.itemCode || '').trim(),
      description: it.description ? String(it.description).trim() : '',
      receivedQuantity: toNumberOrNull(it.receivedQuantity) || 0,
      mrp: toNumberOrNull(it.mrp),
    })),
  };
}

function normaliseInvoicePayload(parsed) {
  return {
    invoiceNumber: String(parsed.invoiceNumber || '').trim(),
    poNumber: String(parsed.poNumber || '').trim(),
    invoiceDate: toDateOrNull(parsed.invoiceDate),
    items: (parsed.items || []).map((it) => ({
      itemCode: String(it.itemCode || '').trim(),
      description: it.description ? String(it.description).trim() : '',
      quantity: toNumberOrNull(it.quantity) || 0,
      unitRate: toNumberOrNull(it.unitRate),
      mrp: toNumberOrNull(it.mrp),
    })),
  };
}

/**
 * Post-normalisation sanity check. Returns an error string or null.
 * This runs AFTER coercion so we catch cases where required fields are
 * genuinely absent, as opposed to just needing type coercion.
 */
function assertRequired(documentType, payload) {
  const keyField = { po: 'poNumber', grn: 'grnNumber', invoice: 'invoiceNumber' }[documentType];
  const dateField = { po: 'poDate', grn: 'grnDate', invoice: 'invoiceDate' }[documentType];

  if (!payload[keyField]) return `${keyField} could not be extracted from the document`;
  if (!payload.poNumber) return 'poNumber could not be extracted from the document';
  if (!payload[dateField]) return `${dateField} could not be extracted / parsed from the document`;
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return 'No line items could be extracted from the document';
  }
  for (const it of payload.items) {
    if (!it.itemCode) return 'One or more line items is missing an itemCode';
  }
  return null;
}

module.exports = {
  toNumberOrNull,
  toDateOrNull,
  normalisePoPayload,
  normaliseGrnPayload,
  normaliseInvoicePayload,
  assertRequired,
};
