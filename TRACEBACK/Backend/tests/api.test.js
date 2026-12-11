const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_traceback_suite_12345';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.AI_API_KEY = 'your_ai_provider_api_key';

const createApp = require('../app');
const { getDBStatus } = require('../config/db');
const { EVIDENCE_UPLOAD_DIR } = require('../middleware/uploadMiddleware');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { startTestDatabase } = require('./testDbHelper');

describe('TRACEBACK Full-Stack API & Database Integration Suite', () => {
  let dbHandle;
  let app;

  let investigatorToken;
  let investigator2Token;
  let viewerToken;
  let adminToken;

  let investigatorId;
  let viewerId;
  let createdInvestigationId;
  let uploadedEvidenceId;
  let uploadedEvidenceStoredName;
  let uploadedLogId;

  before(async () => {
    dbHandle = await startTestDatabase();
    app = createApp();
  });

  after(async () => {
    if (uploadedEvidenceStoredName) {
      const p = path.join(EVIDENCE_UPLOAD_DIR, uploadedEvidenceStoredName);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    if (dbHandle) {
      await dbHandle.stop();
    }
  });

  describe('Database Connection & Health', () => {
    it('reports connected database status and health endpoint OK', async () => {
      const dbStatus = getDBStatus();
      assert.equal(dbStatus.connected, true);
      assert.equal(dbStatus.state, 'connected');

      const res = await request(app).get('/api/health').expect(200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.database.connected, true);
    });
  });

  describe('Authentication & Role-Based Access Control', () => {
    it('registers Investigator, second Investigator, and Viewer accounts with hashed passwords', async () => {
      const res1 = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Lead Investigator',
          email: 'lead@traceback.dev',
          password: 'Password123!',
          role: 'Investigator',
        })
        .expect(201);

      assert.ok(res1.body.token);
      assert.equal(res1.body.user.role, 'Investigator');
      assert.equal(res1.body.user.passwordHash, undefined);
      investigatorToken = res1.body.token;
      investigatorId = res1.body.user._id;

      const res2 = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Other Investigator',
          email: 'other@traceback.dev',
          password: 'Password123!',
          role: 'Investigator',
        })
        .expect(201);
      investigator2Token = res2.body.token;

      const resViewer = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Audit Viewer',
          email: 'viewer@traceback.dev',
          password: 'Password123!',
          role: 'Viewer',
        })
        .expect(201);
      viewerToken = resViewer.body.token;
      viewerId = resViewer.body.user._id;

      // Seed an Administrator via direct model update (public registration cannot self-elevate)
      const adminRes = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'SOC Admin',
          email: 'admin@traceback.dev',
          password: 'Password123!',
        })
        .expect(201);
      await User.findByIdAndUpdate(adminRes.body.user._id, { role: 'Administrator' });
      const loginAdmin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@traceback.dev', password: 'Password123!' })
        .expect(200);
      adminToken = loginAdmin.body.token;
    });

    it('rejects duplicate email registration and invalid login credentials', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Dup',
          email: 'lead@traceback.dev',
          password: 'Password123!',
        })
        .expect(409);

      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'lead@traceback.dev',
          password: 'WrongPassword!',
        })
        .expect(401);
    });

    it('rejects unauthenticated requests and returns /api/auth/me for valid token', async () => {
      await request(app).get('/api/auth/me').expect(401);
      await request(app).get('/api/investigations').expect(401);

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${investigatorToken}`)
        .expect(200);
      assert.equal(meRes.body.user.email, 'lead@traceback.dev');
    });
  });

  describe('Investigation CRUD & Ownership Enforcement', () => {
    it('allows Investigator to create an investigation and assigns Viewer read access', async () => {
      const res = await request(app)
        .post('/api/investigations')
        .set('Authorization', `Bearer ${investigatorToken}`)
        .send({
          title: 'Gateway 502 Spike & Auth Anomaly',
          description: 'Multiple 502 Bad Gateway responses paired with failed login bursts.',
          category: 'Security Alert',
          severity: 'Critical',
          priority: 'Urgent',
          assignedUsers: [viewerId],
        })
        .expect(201);

      assert.ok(res.body.investigation._id);
      assert.ok(res.body.investigation.caseNumber.startsWith('TB-'));
      createdInvestigationId = res.body.investigation._id;
    });

    it('prevents Viewer from creating or modifying investigations, and blocks unassigned users', async () => {
      await request(app)
        .post('/api/investigations')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          title: 'Unauthorized Attempt',
          description: 'Viewer should not be able to create investigations.',
          category: 'Unknown Incident',
        })
        .expect(403);

      // Unassigned second investigator cannot access lead investigator's case
      await request(app)
        .get(`/api/investigations/${createdInvestigationId}`)
        .set('Authorization', `Bearer ${investigator2Token}`)
        .expect(403);

      // Assigned viewer can read, but cannot update
      await request(app)
        .get(`/api/investigations/${createdInvestigationId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);

      await request(app)
        .put(`/api/investigations/${createdInvestigationId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ status: 'Closed' })
        .expect(403);
    });

    it('updates status, records history, and adds investigator notes', async () => {
      const upd = await request(app)
        .put(`/api/investigations/${createdInvestigationId}`)
        .set('Authorization', `Bearer ${investigatorToken}`)
        .send({ status: 'In Progress', statusReason: 'Collecting edge logs' })
        .expect(200);
      assert.equal(upd.body.investigation.status, 'In Progress');
      assert.equal(upd.body.investigation.statusHistory.length, 2);

      const noteRes = await request(app)
        .post(`/api/investigations/${createdInvestigationId}/notes`)
        .set('Authorization', `Bearer ${investigatorToken}`)
        .send({ content: 'Confirmed spike began at 10:14 UTC.' })
        .expect(201);
      assert.equal(noteRes.body.notes.length, 1);
    });
  });

  describe('Digital Evidence Upload, Validation & SHA-256 Verification', () => {
    it('rejects executable/script file uploads (.exe / .js)', async () => {
      await request(app)
        .post('/api/evidence/upload')
        .set('Authorization', `Bearer ${investigatorToken}`)
        .field('investigationId', createdInvestigationId)
        .attach('file', Buffer.from('malicious-script'), 'payload.js')
        .expect(400);
    });

    it('uploads valid evidence, computes SHA-256, verifies integrity, and detects tampering', async () => {
      const content = Buffer.from('Forensic snapshot: connection pool exhausted at 10:15:00Z');
      const uploadRes = await request(app)
        .post('/api/evidence/upload')
        .set('Authorization', `Bearer ${investigatorToken}`)
        .field('investigationId', createdInvestigationId)
        .field('description', 'Snapshot export')
        .attach('file', content, 'snapshot.txt')
        .expect(201);

      const ev = uploadRes.body.evidence;
      uploadedEvidenceId = ev._id;
      uploadedEvidenceStoredName = ev.storedFilename;
      assert.match(ev.sha256Hash, /^[a-f0-9]{64}$/);
      assert.equal(ev.verificationStatus, 'Verified');

      const verifyOk = await request(app)
        .post(`/api/evidence/${uploadedEvidenceId}/verify`)
        .set('Authorization', `Bearer ${investigatorToken}`)
        .expect(200);
      assert.equal(verifyOk.body.verification.verified, true);
      assert.equal(verifyOk.body.verification.status, 'Verified');

      // Simulate external file modification on disk and re-verify
      const storedPath = path.join(EVIDENCE_UPLOAD_DIR, uploadedEvidenceStoredName);
      fs.appendFileSync(storedPath, '\nTAMPERED_LINE');

      const verifyTampered = await request(app)
        .post(`/api/evidence/${uploadedEvidenceId}/verify`)
        .set('Authorization', `Bearer ${investigatorToken}`)
        .expect(200);
      assert.equal(verifyTampered.body.verification.verified, false);
      assert.equal(verifyTampered.body.verification.status, 'Tampered');
    });
  });

  describe('Log Upload, Analysis, AI Fallback, Timeline & Reports', () => {
    it('uploads log file, parses events, detects anomalies, and populates AI fallback + PDF report', async () => {
      const sampleLog = [
        '2026-12-10T10:14:01Z INFO [auth-api] Service started',
        '2026-12-10T10:14:10Z WARNING [auth-api] Failed login attempt for user admin (401)',
        '2026-12-10T10:14:11Z WARNING [auth-api] Failed login attempt for user admin (401)',
        '2026-12-10T10:14:12Z WARNING [auth-api] Failed login attempt for user admin (401)',
        '2026-12-10T10:14:13Z ERROR [auth-api] Unauthorized brute force threshold exceeded (401)',
        '2026-12-10T10:14:20Z CRITICAL [db-pool] Database deadlock and connection refused',
      ].join('\n');

      const logRes = await request(app)
        .post('/api/logs/upload')
        .set('Authorization', `Bearer ${investigatorToken}`)
        .field('investigationId', createdInvestigationId)
        .attach('file', Buffer.from(sampleLog), 'auth-incident.log')
        .expect(201);

      uploadedLogId = logRes.body.log._id;
      assert.equal(logRes.body.log.summary.parsedEvents, 6);
      assert.ok(logRes.body.log.summary.anomalyCount > 0);

      // Run AI root cause analysis (uses fallback gracefully since AI_API_KEY is placeholder)
      const aiRes = await request(app)
        .post('/api/ai/root-cause-analysis')
        .set('Authorization', `Bearer ${investigatorToken}`)
        .send({ investigationId: createdInvestigationId })
        .expect(201);

      assert.equal(aiRes.body.analysis.aiPowered, false);
      assert.equal(aiRes.body.analysis.providerMetadata.fallbackUsed, true);
      assert.equal(aiRes.body.analysis.providerMetadata.humanVerificationRequired, true);
      assert.ok(aiRes.body.analysis.suspectedRootCauses.length > 0);

      // Timeline & Dashboard analytics
      const tlRes = await request(app)
        .get(`/api/investigations/${createdInvestigationId}/timeline`)
        .set('Authorization', `Bearer ${investigatorToken}`)
        .expect(200);
      assert.ok(tlRes.body.timeline.length >= 4);

      const dashRes = await request(app)
        .get('/api/analytics/dashboard')
        .set('Authorization', `Bearer ${investigatorToken}`)
        .expect(200);
      assert.equal(dashRes.body.metrics.totalInvestigations, 1);
      assert.equal(dashRes.body.metrics.evidenceFilesCollected, 1);

      // PDF Report download
      const pdfRes = await request(app)
        .get(`/api/reports/${createdInvestigationId}?format=pdf`)
        .set('Authorization', `Bearer ${investigatorToken}`)
        .expect(200);
      assert.match(pdfRes.headers['content-type'], /application\/pdf/);
      assert.ok(pdfRes.body.length > 500);
    });

    it('enforces append-only AuditLog semantics and Admin audit visibility', async () => {
      await assert.rejects(
        () => AuditLog.updateOne({}, { $set: { action: 'TAMPERED' } }),
        /append-only/i
      );

      await request(app)
        .get('/api/analytics/audit-logs')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(403);

      const adminAudit = await request(app)
        .get('/api/analytics/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      assert.ok(adminAudit.body.auditLogs.length > 0);
    });
  });
});
