'use strict';
// Run with: npm test   (Node 18+, no dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { Readable } = require('stream');

process.chdir(path.join(__dirname, '..'));
process.env.DASH_EDITOR_PASSWORD = 'editor-pass-123';
process.env.DASH_VIEWER_PASSWORD = 'viewer-pass-456';
process.env.DASH_SECRET = 'test-secret';
delete process.env.KV_REST_API_URL; delete process.env.UPSTASH_REDIS_REST_URL;

function load(env = {}) {
  Object.assign(process.env, env);
  delete require.cache[require.resolve('../api/server.js')];
  return require('../api/server.js');
}

async function call(handler, method, url, { cookie, body, headers = {} } = {}) {
  const req = Readable.from(body ? [Buffer.from(body)] : []);
  Object.assign(req, { method, url, headers: { ...headers, ...(cookie ? { cookie } : {}) }, socket: { remoteAddress: '127.0.0.1' } });
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b ? b.toString() : ''; } };
  await handler(req, res);
  return res;
}
const cookieOf = res => String(res.headers['set-cookie']).split(';')[0];

test('unauthenticated users are sent to the login page', async () => {
  const h = load();
  assert.equal((await call(h, 'GET', '/')).headers.location, '/login');
  assert.equal((await call(h, 'GET', '/data/index.json')).statusCode, 401);
});

test('login page offers the demo', async () => {
  const r = await call(load(), 'GET', '/login');
  assert.match(r.body, /Explore the demo/);
});

test('wrong password is rejected, right password signs in', async () => {
  const h = load();
  const bad = await call(h, 'POST', '/login', { body: 'password=nope', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(bad.statusCode, 401);
  const ok = await call(h, 'POST', '/login', { body: 'password=editor-pass-123' });
  assert.equal(ok.statusCode, 303);
  const me = JSON.parse((await call(h, 'GET', '/api/me', { cookie: cookieOf(ok) })).body);
  assert.equal(me.role, 'editor');
});

test('demo session is read-only and only sees fictional data', async () => {
  const h = load();
  const demo = await call(h, 'GET', '/demo');
  const cookie = cookieOf(demo);
  const me = JSON.parse((await call(h, 'GET', '/api/me', { cookie })).body);
  assert.deepEqual([me.role, me.demo], ['viewer', true]);

  const idx = JSON.parse((await call(h, 'GET', '/data/index.json', { cookie })).body);
  assert.ok(idx.projects.every(p => /fictional/.test(p.customer)));

  const save = await call(h, 'POST', '/api/save', { cookie, body: '{}', headers: { 'x-requested-with': 'ibpc' } });
  assert.equal(save.statusCode, 403);
  assert.equal((await call(h, 'GET', '/_blob/' + 'a'.repeat(32), { cookie })).statusCode, 403);
  // A real project's file is not reachable from the demo
  assert.equal((await call(h, 'GET', '/data/projects/pmvjd8u4k.json', { cookie })).statusCode, 404);
});

test('forged or tampered session cookies are rejected', async () => {
  const h = load();
  const fake = Buffer.from(JSON.stringify({ r: 'editor', e: 9999999999 })).toString('base64url') + '.deadbeef';
  assert.equal((await call(h, 'GET', '/api/me', { cookie: 'pc_session=' + fake })).statusCode, 401);
});

test('path traversal and unknown data paths are refused', async () => {
  const h = load();
  const cookie = cookieOf(await call(h, 'POST', '/login', { body: 'password=viewer-pass-456' }));
  assert.equal((await call(h, 'GET', '/data/%2e%2e%2fapi%2fserver.js', { cookie })).statusCode, 400);
  assert.equal((await call(h, 'GET', '/data/secrets.json', { cookie })).statusCode, 404);
});

test('viewers cannot save', async () => {
  const h = load();
  const cookie = cookieOf(await call(h, 'POST', '/login', { body: 'password=viewer-pass-456' }));
  const r = await call(h, 'POST', '/api/save', { cookie, body: '{}', headers: { 'x-requested-with': 'ibpc' } });
  assert.equal(r.statusCode, 403);
});

test('demo can be switched off', async () => {
  const h = load({ DASH_DEMO: 'off' });
  assert.doesNotMatch((await call(h, 'GET', '/login')).body, /Explore the demo/);
  assert.equal((await call(h, 'GET', '/demo')).headers.location, '/login');
  delete process.env.DASH_DEMO;
});

test('security headers are set', async () => {
  const r = await call(load(), 'GET', '/login');
  assert.equal(r.headers['x-frame-options'], 'DENY');
  assert.match(r.headers['content-security-policy'], /default-src 'self'/);
});
