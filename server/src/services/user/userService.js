const User = require('../../models/User');
const { notFound } = require('../../utils/errors');
const { encrypt } = require('../../utils/crypto');

const toPublicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  avatar: u.avatar || '',
  followedPlatforms: u.followedPlatforms,
  autoSync: u.autoSync,
  calendar: { connected: Boolean(u.calendar?.connected), reauthRequired: Boolean(u.calendar?.reauthRequired) },
});

async function getById(id) {
  const user = await User.findById(id);
  if (!user) throw notFound('User not found');
  return user;
}
const getByIdWithCalendarToken = (id) => User.findById(id).select('+calendar.encryptedRefreshToken');

async function updatePreferences(userId, { platforms, autoSync }) {
  const $set = {};
  if (platforms !== undefined) $set.followedPlatforms = platforms;
  if (autoSync !== undefined) $set.autoSync = autoSync;
  const user = await User.findByIdAndUpdate(userId, { $set }, { new: true, runValidators: true });
  if (!user) throw notFound('User not found');
  return user;
}

async function saveCalendarConnection(userId, { refreshToken, scopes }) {
  const $set = { 'calendar.connected': true, 'calendar.reauthRequired': false, 'calendar.connectedAt': new Date(), 'calendar.scopes': scopes };
  if (refreshToken) $set['calendar.encryptedRefreshToken'] = encrypt(refreshToken);
  return User.findByIdAndUpdate(userId, { $set }, { new: true });
}

module.exports = { toPublicUser, getById, getByIdWithCalendarToken, updatePreferences, saveCalendarConnection };
