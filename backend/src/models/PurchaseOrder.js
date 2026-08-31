const mongoose = require('mongoose');

const PoItemSchema = new mongoose.Schema(
  {
    itemCode: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    quantity: { type: Number, required: true },
    skuMaster: { type: mongoose.Schema.Types.ObjectId, ref: 'SkuMaster', default: null },
    unmappedReason: { type: String, default: null }, // e.g. 'unmapped_master_sku'
  },
  { _id: false }
);

const PurchaseOrderSchema = new mongoose.Schema(
  {
    // NOTE: intentionally NOT unique at the DB level. Per spec, a second PO
    // for the same poNumber must still be stored (flagged as duplicate_po),
    // never rejected or overwritten. Uniqueness/duplication is enforced in
    // the application layer (see services/duplication.js).
    poNumber: { type: String, required: true, trim: true },
    poDate: { type: Date, required: true },
    vendorName: { type: String, default: '' },
    items: { type: [PoItemSchema], default: [] },
    rawParsed: { type: mongoose.Schema.Types.Mixed, default: {} },
    sourceFile: { type: String, default: null }, // stored filename
    originalFileName: { type: String, default: null },
    mimeType: { type: String, default: null },
    isDuplicate: { type: Boolean, default: false },
  },
  { timestamps: true }
);

PurchaseOrderSchema.index({ poNumber: 1 });

module.exports = mongoose.model('PurchaseOrder', PurchaseOrderSchema);
