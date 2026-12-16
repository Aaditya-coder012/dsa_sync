const mongoose = require('mongoose');

// One document per job: distributed lock + last-run health (used by the UI stale warning and /health).
const jobStateSchema = new mongoose.Schema(
  {
    _id: { type: String },
    lockedUntil: { type: Date, default: null },
    lockOwner: { type: String, default: null },
    lastAttemptAt: { type: Date, default: null },
    lastSuccessAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    lastStats: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('JobState', jobStateSchema);
