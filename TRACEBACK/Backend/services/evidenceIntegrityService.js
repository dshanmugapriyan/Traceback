const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { EVIDENCE_UPLOAD_DIR } = require('../middleware/uploadMiddleware');

function resolveSafeEvidencePath(storedFilename) {
  const safeName = path.basename(String(storedFilename || ''));
  const resolved = path.resolve(EVIDENCE_UPLOAD_DIR, safeName);
  const rootWithSep = EVIDENCE_UPLOAD_DIR.endsWith(path.sep)
    ? EVIDENCE_UPLOAD_DIR
    : `${EVIDENCE_UPLOAD_DIR}${path.sep}`;

  if (!resolved.startsWith(rootWithSep)) {
    const err = new Error('Invalid storage path detected.');
    err.statusCode = 400;
    throw err;
  }
  return resolved;
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

async function verifyEvidenceIntegrity(evidenceDoc) {
  const filePath = resolveSafeEvidencePath(evidenceDoc.storedFilename);

  if (!fs.existsSync(filePath)) {
    return {
      verified: false,
      status: 'Missing',
      expectedHash: evidenceDoc.sha256Hash,
      actualHash: null,
      checkedAt: new Date(),
      message: 'Evidence file could not be located in storage.',
    };
  }

  const actualHash = await computeFileSha256(filePath);
  const matches = actualHash.toLowerCase() === String(evidenceDoc.sha256Hash).toLowerCase();

  return {
    verified: matches,
    status: matches ? 'Verified' : 'Tampered',
    expectedHash: evidenceDoc.sha256Hash,
    actualHash,
    checkedAt: new Date(),
    message: matches
      ? 'SHA-256 cryptographic digest matches the original preserved evidence.'
      : 'WARNING: SHA-256 digest mismatch! Evidence file may have been modified since upload.',
  };
}

module.exports = {
  resolveSafeEvidencePath,
  computeFileSha256,
  verifyEvidenceIntegrity,
};
