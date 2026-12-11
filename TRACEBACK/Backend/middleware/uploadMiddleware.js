const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const EVIDENCE_UPLOAD_DIR = path.resolve(__dirname, '..', 'uploads', 'evidence');

function ensureUploadDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

ensureUploadDir(EVIDENCE_UPLOAD_DIR);

const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.ps1', '.vbs', '.js', '.mjs', '.cjs',
  '.msi', '.dll', '.so', '.dylib', '.php', '.py', '.rb', '.pl', '.jar',
  '.com', '.scr', '.pif', '.hta',
]);

const ALLOWED_EVIDENCE_EXTENSIONS = new Set([
  '.txt', '.log', '.csv', '.json', '.xml', '.yaml', '.yml',
  '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif',
  '.pcap', '.pcapng', '.eml', '.msg', '.zip', '.gz', '.tar', '.md',
]);

const ALLOWED_LOG_EXTENSIONS = new Set(['.txt', '.log', '.csv', '.json']);

function getMaxFileSize() {
  const parsed = Number.parseInt(process.env.MAX_FILE_SIZE, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10 * 1024 * 1024;
}

function sanitizeOriginalFilename(filename) {
  const base = path.basename(filename || 'unnamed_file');
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
}

const evidenceStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadDir(EVIDENCE_UPLOAD_DIR);
    cb(null, EVIDENCE_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    // Always assign a unique UUID filename so original evidence is never overwritten
    const uniqueName = `${Date.now()}-${uuidv4()}${ext}`;
    cb(null, uniqueName);
  },
});

const evidenceFileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EVIDENCE_EXTENSIONS.has(ext)) {
    const err = new Error(
      `Unsupported or restricted evidence file format (${ext || 'unknown'}). Allowed: ${Array.from(ALLOWED_EVIDENCE_EXTENSIONS).join(', ')}`
    );
    err.statusCode = 400;
    return cb(err, false);
  }
  return cb(null, true);
};

const logFileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_LOG_EXTENSIONS.has(ext)) {
    const err = new Error(
      `Unsupported log file format (${ext || 'unknown'}). Allowed formats: .txt, .log, .csv, .json`
    );
    err.statusCode = 400;
    return cb(err, false);
  }
  return cb(null, true);
};

const uploadEvidenceMiddleware = multer({
  storage: evidenceStorage,
  fileFilter: evidenceFileFilter,
  limits: {
    fileSize: getMaxFileSize(),
    files: 1,
  },
});

const uploadLogMiddleware = multer({
  storage: multer.memoryStorage(),
  fileFilter: logFileFilter,
  limits: {
    fileSize: getMaxFileSize(),
    files: 1,
  },
});

module.exports = {
  uploadEvidenceMiddleware,
  uploadLogMiddleware,
  EVIDENCE_UPLOAD_DIR,
  ALLOWED_EVIDENCE_EXTENSIONS,
  ALLOWED_LOG_EXTENSIONS,
  sanitizeOriginalFilename,
  getMaxFileSize,
};
