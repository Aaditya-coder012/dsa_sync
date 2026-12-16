const SYNC_STATUS = Object.freeze({
  PENDING: 'pending',
  SYNCED: 'synced',
  ERROR: 'error',
  REAUTH_REQUIRED: 'reauth_required',
  DELETED: 'deleted',
  CANCELLED: 'cancelled', // contest cancelled; calendar event kept and marked cancelled
});
module.exports = { SYNC_STATUS };
