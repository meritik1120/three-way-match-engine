const mongoose = require('mongoose');

const StepSchema = new mongoose.Schema(
  {
    step: { type: String, required: true }, // e.g. 'parse', 'resolve_master', 'persist', 'duplicate_check'
    status: { type: String, required: true }, // 'ok' | 'warning' | 'error'
    message: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const MatchAuditSchema = new mongoose.Schema(
  {
    poNumber: { type: String, required: true, trim: true },
    steps: { type: [StepSchema], default: [] },
  },
  { timestamps: true }
);

MatchAuditSchema.index({ poNumber: 1 });

module.exports = mongoose.model('MatchAudit', MatchAuditSchema);
