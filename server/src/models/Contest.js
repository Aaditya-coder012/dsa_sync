const mongoose = require('mongoose');
const { PLATFORM_IDS } = require('../constants/platforms');
const { STORED_STATUS } = require('../constants/contestStatus');

const contestSchema = new mongoose.Schema(
  {
    externalId: { type: String, required: true, trim: true }, // clist contest id
    platform: { type: String, required: true, enum: PLATFORM_IDS },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    url: { type: String, required: true, maxlength: 2000 },
    startTime: { type: Date, required: true }, // UTC instant
    endTime: { type: Date, required: true }, // UTC instant
    duration: { type: Number, required: true, min: 1 }, // seconds
    status: { type: String, enum: Object.values(STORED_STATUS), default: STORED_STATUS.SCHEDULED },
    lastUpdated: { type: Date, default: Date.now }, // last time contest CONTENT changed
    // --- reconciliation / change detection ---
    contentHash: { type: String, required: true },
    lastSeenAt: { type: Date, default: Date.now },
    missedRefreshCount: { type: Number, default: 0 },
    stale: { type: Boolean, default: false },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

contestSchema.index({ platform: 1, externalId: 1 }, { unique: true });
contestSchema.index({ startTime: 1 });
contestSchema.index({ platform: 1, startTime: 1 });
contestSchema.index({ status: 1, startTime: 1 });
contestSchema.index({ endTime: 1 });

module.exports = mongoose.model('Contest', contestSchema);
