# Deployment

## Services
MongoDB Atlas (free M0) + Render or Railway (API) + Vercel (client).

## Server (Render/Railway)
- Root directory `server`, build `npm install`, start `node src/server.js`.
- Variables: see `server/.env.example`. Production specifics: `NODE_ENV=production`, `TRUST_PROXY=1`, `CLIENT_URL=https://<your-vercel-domain>`, strong `SESSION_SECRET`, 64-hex `TOKEN_ENCRYPTION_KEY`, Google and clist credentials, Atlas `MONGODB_URI` (allow the host in Atlas network access).
- Run a single instance (jobs run in-process; a Mongo lock protects against overlap). Use an always-on plan: a sleeping free instance stops the 30-minute refresh.
- Health check path: `/health`.

## Client (Vercel)
- Root directory `client`, build `npm run build`, output `dist`.
- Edit `client/vercel.json`: replace `YOUR-BACKEND-HOST` with your API host. The rewrite keeps `/api` same-origin so cookies and OAuth redirects work.
- Add the production redirect URIs in Google Cloud Console (docs/authentication.md).

## Generating secrets (PowerShell)
```powershell
-join ((1..32 | % { '{0:x2}' -f (Get-Random -Max 256) }))   # TOKEN_ENCRYPTION_KEY
[Convert]::ToBase64String((1..48 | % { Get-Random -Max 256 }) -as [byte[]])   # SESSION_SECRET
```
