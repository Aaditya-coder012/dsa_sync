const { google } = require('googleapis');
const env = require('./env');
const { AppError } = require('../utils/errors');

const IDENTITY_SCOPES = ['openid', 'email', 'profile'];
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'; // least privilege: events only
const CALENDAR_SCOPES = [CALENDAR_SCOPE];

const isGoogleConfigured = () => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

function createOAuthClient(redirectUri) {
  if (!isGoogleConfigured()) {
    throw new AppError(503, 'GOOGLE_NOT_CONFIGURED', 'Google sign-in is not configured on the server.');
  }
  return new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, redirectUri);
}

const createCalendarApi = (auth) => google.calendar({ version: 'v3', auth });

module.exports = { IDENTITY_SCOPES, CALENDAR_SCOPE, CALENDAR_SCOPES, isGoogleConfigured, createOAuthClient, createCalendarApi };
