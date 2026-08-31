const mongoose = require('mongoose');

const GrnItemSchema = new mongoose.Schema(
  {
    itemCode: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    receivedQuantity: { type: Number, required: true },
    mrp: { type: Number, default: null },
    skuMaster: { type: mongoose.Schema.Types.ObjectId, ref: 'SkuMaster', default: null },
    unmappedReason: { type: String, default: null },
  },
  { _id: false }
);

const GrnSchema = new mongoose.Schema(
  {
    grnNumber: { type: String, required: true, trim: true },
    poNumber: { type: String, required: true, trim: true }, // link key, PO need not exist yet
    grnDate: { type: Date, required: true },
    items: { type: [GrnItemSchema], default: [] },
    rawParsed: { type: mongoose.Schema.Types.Mixed, default: {} },
    sourceFile: { type: String, default: null },
    originalFileName: { type: String, default: null },
    mimeType: { type: String, default: null },
    isDuplicate: { type: Boolean, default: false },
  },
  { timestamps: true }
);

GrnSchema.index({ poNumber: 1 });
GrnSchema.index({ grnNumber: 1, poNumber: 1 });

module.exports = mongoose.model('Grn', GrnSchema);
