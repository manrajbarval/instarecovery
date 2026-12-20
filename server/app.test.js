import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.ADMIN_EMAIL = 'admin-test@example.com';
process.env.ADMIN_PASSWORD = 'temporary-test-password';
process.env.SESSION_SECRET = 'test-session-secret-with-more-than-32-characters';

const { default: app } = await import('./app.js');
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('admin login issues an HttpOnly session cookie accepted by the session endpoint', async () => {
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD
    })
  });

  assert.equal(login.status, 200);
  const cookieHeader = login.headers.get('set-cookie');
  assert.match(cookieHeader, /HttpOnly/i);
  assert.match(cookieHeader, /SameSite=Strict/i);
  const cookie = cookieHeader.split(';')[0];

  const session = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: cookie }
  });
  assert.equal(session.status, 200);
  assert.deepEqual(await session.json(), { user: { email: process.env.ADMIN_EMAIL } });

  const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
  assert.equal(logout.status, 204);
});

test('public request endpoint rejects invalid data before database access', async () => {
  const response = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      platform: 'Instagram',
      username: 'demo_user',
      issue: 'not-an-issue',
      utr: 'must-not-be-saved'
    })
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /issue/i);
});

test('payment endpoint rejects invalid UTR values before database access', async () => {
  const response = await fetch(`${baseUrl}/api/requests/507f1f77bcf86cd799439011/payment`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ utr: 'bad' })
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /UTR/i);
});

test('submit-request endpoint rejects invalid UTR before database access', async () => {
  const response = await fetch(`${baseUrl}/api/submit-request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      platform: 'Instagram',
      username: 'demo_user',
      issue: 'Unable to Log In',
      fullName: 'Demo User',
      mobileNumber: '+919876543210',
      suspendedDate: '2025-03-10',
      followersRange: '1,001-10,000',
      verified: 'No',
      consent: true,
      utr: 'bad'
    })
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /UTR/i);
});
