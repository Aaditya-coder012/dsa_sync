// API tests that do not need MongoDB: auth guard, CSRF, validation, sanitization, error shape.
process.env.NODE_ENV = 'test';
const request = require('supertest');
const { createApp } = require('../../src/app');

const app = createApp();
const csrf = { 'X-Requested-With': 'dsa-sync' };

describe('API (no database)', () => {
  test('health reports degraded when DB is down', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
  });
  test('GET /api/platforms is public', async () => {
    const res = await request(app).get('/api/platforms');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true });
    expect(res.body.data.platforms.map((p) => p.id)).toEqual(['codeforces', 'leetcode', 'codechef']);
  });
  test('GET /api/auth/me requires a session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } });
  });
  test.each([
    ['put', '/api/users/platforms'], ['post', '/api/calendar/sync/507f1f77bcf86cd799439011'], ['delete', '/api/calendar/event/507f1f77bcf86cd799439011'],
  ])('protected %s %s -> 401', async (m, url) => {
    expect((await request(app)[m](url).set(csrf).send({ platforms: ['codeforces'] })).status).toBe(401);
  });
  test('state-changing requests without CSRF header are rejected', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });
  test('foreign Origin is rejected', async () => {
    expect((await request(app).post('/api/auth/logout').set(csrf).set('Origin', 'https://evil.example')).status).toBe(403);
  });
  test('logout works with CSRF header even when logged out', async () => {
    expect((await request(app).post('/api/auth/logout').set(csrf)).body).toMatchObject({ success: true });
  });
  test.each([
    ['/api/contests?status=nope'], ['/api/contests?limit=1000'], ['/api/contests?platform=evilsite'], ['/api/contests?from=yesterday'],
    ['/api/contests?q[$ne]=x'], ['/api/contests/not-an-id'],
  ])('invalid input %s -> 400', async (url) => {
    const res = await request(app).get(url);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
  test('operator injection in body is rejected', async () => {
    expect((await request(app).post('/api/auth/logout').set(csrf).send({ a: { $gt: '' } })).status).toBe(400);
  });
  test('malformed JSON -> 400 without leaking internals', async () => {
    const res = await request(app).post('/api/auth/logout').set(csrf).set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js/);
  });
  test('unknown route -> 404 envelope', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
  test('Google sign-in without configuration is a clean 503 redirect-free error', async () => {
    const res = await request(app).get('/api/auth/google');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('GOOGLE_NOT_CONFIGURED');
  });
  test('security headers are present', async () => {
    const res = await request(app).get('/api/platforms');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
