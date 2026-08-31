const mongoose = require('mongoose');

const InvoiceItemSchema = new mongoose.Schema(
  {
    itemCode: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    quantity: { type: Number, required: true },
    unitRate: { type: Number, default: null },
    mrp: { type: Number, default: null },
    skuMaster: { type: mongoose.Schema.Types.ObjectId, ref: 'SkuMaster', default: null },
    unmappedReason: { type: String, default: null },
  },
  { _id: false }
);

const InvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, trim: true },
    poNumber: { type: String, required: true, trim: true },
    invoiceDate: { type: Date, required: true },
    items: { type: [InvoiceItemSchema], default: [] },
    rawParsed: { type: mongoose.Schema.Types.Mixed, default: {} },
    sourceFile: { type: String, default: null },
    originalFileName: { type: String, default: null },
    mimeType: { type: String, default: null },
    isDuplicate: { type: Boolean, default: false },
  },
  { timestamps: true }
);

InvoiceSchema.index({ poNumber: 1 });
InvoiceSchema.index({ invoiceNumber: 1, poNumber: 1 });

module.exports = mongoose.model('Invoice', InvoiceSchema);
