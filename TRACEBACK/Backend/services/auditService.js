const AuditLog = require('../models/AuditLog');

async function recordAuditLog({
  userId = null,
  action,
  resourceType,
  resourceId = null,
  metadata = {},
  req = null,
}) {
  try {
    const enrichedMetadata = {
      ...metadata,
      ...(req
        ? {
            ipAddress: req.ip || req.headers['x-forwarded-for'] || 'unknown',
            userAgent: (req.headers['user-agent'] || '').slice(0, 200),
            method: req.method,
            path: req.originalUrl,
          }
        : {}),
    };

    await AuditLog.create({
      userId,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : null,
      timestamp: new Date(),
      metadata: enrichedMetadata,
    });
  } catch (error) {
    // Audit failures must be logged server-side without crashing request flow
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Failed to persist audit entry:', error.message);
    }
  }
}

module.exports = {
  recordAuditLog,
};
