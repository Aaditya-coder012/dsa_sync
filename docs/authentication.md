# Authentication

Two separate Google flows
1. Sign-in: scopes `openid email profile`. State is random, stored in the session and compared in constant time. The ID token is verified (audience = your client id) and the email must be verified. The session id is regenerated on login. `returnTo` is restricted to same-site relative paths.
2. Calendar: scope `https://www.googleapis.com/auth/calendar.events` only, `access_type=offline`, `prompt=consent`. The refresh token is encrypted (AES-256-GCM, `TOKEN_ENCRYPTION_KEY`) and never sent to the browser. `invalid_grant`/401 sets `calendar.reauthRequired`, the UI then asks the user to reconnect.

Sessions: express-session + connect-mongo, cookie `dsasync.sid`, HttpOnly, SameSite=Lax, Secure in production, 7 days rolling. CSRF: custom header + Origin check.

## Google Cloud Console setup
1. Create a project; enable **Google Calendar API**.
2. OAuth consent screen: External, app name, support email; add scopes `openid`, `email`, `profile`, `.../auth/calendar.events`. While in *Testing*, add your Google accounts as **Test users** (refresh tokens expire after 7 days in Testing mode). For real users, publish the app; the calendar scope is sensitive and may need Google verification.
3. Credentials -> OAuth client ID -> Web application.
   - Authorized JavaScript origins: `http://localhost:5173` and your production client URL.
   - Authorized redirect URIs: `http://localhost:5173/api/auth/google/callback`, `http://localhost:5173/api/calendar/callback`, and the same two paths on your production client URL (e.g. `https://dsa-sync.vercel.app/api/auth/google/callback`).
4. Put the client id/secret in `server/.env`. Local configuration does not carry over to production: add the production URIs separately.
