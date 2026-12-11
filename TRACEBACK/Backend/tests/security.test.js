const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../app');
const { buildAllowedOrigins } = require('../app');

describe('CORS, HTTPS & Security Headers Tests', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevFrontend = process.env.FRONTEND_URL;

  afterEach(() => {
    process.env.NODE_ENV = prevEnv;
    process.env.FRONTEND_URL = prevFrontend;
  });

  it('includes Helmet security headers and allows configured Origin', async () => {
    process.env.NODE_ENV = 'test';
    process.env.FRONTEND_URL = 'https://traceback-app.vercel.app';
    const app = createApp();

    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://traceback-app.vercel.app')
      .expect(200);

    assert.equal(res.headers['access-control-allow-origin'], 'https://traceback-app.vercel.app');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['x-frame-options']);
  });

  it('blocks disallowed origins via CORS policy', async () => {
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL = 'https://traceback-app.vercel.app';
    const app = createApp();

    const allowed = buildAllowedOrigins();
    assert.equal(allowed.has('https://traceback-app.vercel.app'), true);
    assert.equal(allowed.has('http://localhost:5173'), false);

    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-site.example')
      .expect(403);

    assert.match(res.body.message, /CORS policy blocked origin/);
  });

  it('redirects insecure HTTP requests to HTTPS in production when x-forwarded-proto is http', async () => {
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL = 'https://traceback-app.vercel.app';
    const app = createApp();

    const res = await request(app)
      .get('/api/health')
      .set('Host', 'traceback-api.onrender.com')
      .set('x-forwarded-proto', 'http')
      .expect(301);

    assert.equal(res.headers.location, 'https://traceback-api.onrender.com/api/health');
  });
});
