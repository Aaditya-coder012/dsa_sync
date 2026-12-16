const mongoose = require('mongoose');
const { PLATFORM_IDS } = require('../constants/platforms');

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 320 },
    avatar: { type: String, default: '' },
    followedPlatforms: { type: [{ type: String, enum: PLATFORM_IDS }], default: () => [...PLATFORM_IDS] },
    autoSync: { type: Boolean, default: false },
    // Google Calendar authorization is separate from sign-in. Tokens never leave the server.
    calendar: {
      connected: { type: Boolean, default: false },
      encryptedRefreshToken: { type: String, default: null, select: false },
      scopes: { type: [String], default: [] },
      calendarId: { type: String, default: 'primary' },
      reauthRequired: { type: Boolean, default: false },
      connectedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

userSchema.index({ autoSync: 1, 'calendar.connected': 1, followedPlatforms: 1 });

module.exports = mongoose.model('User', userSchema);
