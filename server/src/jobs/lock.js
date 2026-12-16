const crypto = require('crypto');
const JobState = require('../models/JobState');

const OWNER = crypto.randomUUID();

// Mongo-backed lock so only one instance runs a given job at a time. Lock expires automatically (ttlMs).
async function withLock(name, ttlMs, fn) {
  const now = new Date();
  try {
    const doc = await JobState.findOneAndUpdate(
      { _id: name, $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }] },
      { $set: { lockedUntil: new Date(now.getTime() + ttlMs), lockOwner: OWNER } },
      { upsert: true, new: true }
    );
    if (!doc || doc.lockOwner !== OWNER) return { skipped: true };
  } catch (err) {
    if (err?.code === 11000) return { skipped: true }; // someone else holds it
    throw err;
  }
  try {
    return { skipped: false, result: await fn() };
  } finally {
    await JobState.updateOne({ _id: name, lockOwner: OWNER }, { $set: { lockedUntil: null, lockOwner: null } }).catch(() => {});
  }
}
module.exports = { withLock };
