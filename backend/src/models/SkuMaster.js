const mongoose = require('mongoose');

const SkuMasterSchema = new mongoose.Schema(
  {
    skuErpCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    eanCode: { type: String, trim: true, default: null },
    hsnCode: { type: String, trim: true, default: null },
    uom: { type: String, trim: true, default: null },
    agreedRate: { type: Number, default: null },
    mrp: { type: Number, default: null },
    // fraction e.g. 0.05 = 5%
    priceTolerance: { type: Number, default: 0.05 },
  },
  { timestamps: true }
);

// case-insensitive lookups are handled in the resolution service by
// normalising to lowercase before querying; we also index the normalised
// value implicitly via a collation-free approach for simplicity.
SkuMasterSchema.index({ skuErpCode: 1 });
SkuMasterSchema.index({ eanCode: 1 });

module.exports = mongoose.model('SkuMaster', SkuMasterSchema);
