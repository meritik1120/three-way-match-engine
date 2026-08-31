const { computeMatch } = require('./matchEngine');

/**
 * Builds the data for GET /summary/:poNumber — three stat cards (PO Amount,
 * Total Invoiced, Total Received) plus one row per GRN/Invoice document and
 * a final rolled-up "Current Status" row.
 *
 * PO Amount is derived from PO items' quantity * skuMaster.agreedRate where
 * resolvable (the PO document itself does not carry unit prices per the
 * assignment's minimum PO fields), falling back to invoice unit rates for
 * items that only appear on invoices with no agreed rate on file.
 */
async function buildSummary(poNumber) {
  const match = await computeMatch(poNumber);

  if (match.status === 'insufficient_documents') {
    return {
      poNumber,
      status: match.status,
      stats: { poAmount: 0, totalInvoiced: 0, totalReceived: 0 },
      rows: [],
    };
  }

  const { documents, items } = match;

  // PO Amount: sum over items of poQty * best-known unit rate
  let poAmount = 0;
  for (const it of items) {
    const rate = it.skuMaster && it.skuMaster.agreedRate ? it.skuMaster.agreedRate : it.avgInvoiceRate;
    if (rate) poAmount += it.poQty * rate;
  }

  let totalInvoiced = 0;
  let totalInvoicedQty = 0;
  for (const inv of documents.invoices) {
    if (inv.isDuplicate) continue;
    for (const item of inv.items) {
      totalInvoicedQty += Number(item.quantity) || 0;
      if (item.unitRate) totalInvoiced += (Number(item.quantity) || 0) * item.unitRate;
    }
  }

  let totalReceivedQty = 0;
  for (const grn of documents.grns) {
    if (grn.isDuplicate) continue;
    for (const item of grn.items) {
      totalReceivedQty += Number(item.receivedQuantity) || 0;
    }
  }

  const totalPoQty = items.reduce((sum, it) => sum + it.poQty, 0);

  const rows = [];
  for (const grn of documents.grns) {
    const qty = grn.items.reduce((s, i) => s + (Number(i.receivedQuantity) || 0), 0);
    rows.push({
      type: 'GRN',
      documentNumber: grn.grnNumber,
      date: grn.grnDate,
      quantity: qty,
      isDuplicate: grn.isDuplicate,
    });
  }
  for (const inv of documents.invoices) {
    const qty = inv.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
    const amount = inv.items.reduce((s, i) => s + (Number(i.quantity) || 0) * (i.unitRate || 0), 0);
    rows.push({
      type: 'Invoice',
      documentNumber: inv.invoiceNumber,
      date: inv.invoiceDate,
      quantity: qty,
      amount,
      isDuplicate: inv.isDuplicate,
    });
  }

  rows.sort((a, b) => new Date(a.date) - new Date(b.date));

  rows.push({
    type: 'Current Status',
    documentNumber: '-',
    date: null,
    cumulativeInvoicedQty: totalInvoicedQty,
    cumulativeReceivedQty: totalReceivedQty,
    pendingDelivery: Math.max(totalPoQty - totalReceivedQty, 0),
    status: match.status,
  });

  return {
    poNumber,
    status: match.status,
    stats: {
      poAmount: Math.round(poAmount * 100) / 100,
      totalInvoiced: Math.round(totalInvoiced * 100) / 100,
      totalReceived: totalReceivedQty,
    },
    rows,
  };
}

module.exports = { buildSummary };
