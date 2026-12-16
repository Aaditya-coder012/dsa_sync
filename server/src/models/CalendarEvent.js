const mongoose = require('mongoose');
const { SYNC_STATUS } = require('../constants/syncStatus');

const calendarEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    contestId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contest', required: true },
    googleEventId: { type: String, required: true }, // deterministic, so retries can never create a 2nd event
    calendarId: { type: String, required: true, default: 'primary' },
    syncedAt: { type: Date, default: null },
    status: { type: String, enum: Object.values(SYNC_STATUS), default: SYNC_STATUS.PENDING },
    syncedHash: { type: String, default: null }, // contentHash:contestStatus that Google currently reflects
    lastError: { type: String, default: null },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

calendarEventSchema.index({ userId: 1, contestId: 1 }, { unique: true }); // duplicate prevention (FR-10)
calendarEventSchema.index({ contestId: 1, status: 1 });
calendarEventSchema.index({ status: 1, updatedAt: 1 });

module.exports = mongoose.model('CalendarEvent', calendarEventSchema);
