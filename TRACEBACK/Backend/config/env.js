const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const PLACEHOLDER_VALUES = new Set([
  '',
  'your_mongodb_atlas_connection_string',
  'your_long_random_secret',
  'your_long_random_secret_minimum_32_characters',
  'your_ai_provider_api_key',
  'your_model_name',
  'your_ai_provider_base_url',
]);

function isPlaceholder(value) {
  return !value || PLACEHOLDER_VALUES.has(String(value).trim());
}

function validateEnv(options = {}) {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';
  const isTest = nodeEnv === 'test' || options.skipExit;

  const missing = [];
  const warnings = [];

  if (isPlaceholder(process.env.MONGODB_URI)) {
    missing.push('MONGODB_URI');
  }

  if (isPlaceholder(process.env.JWT_SECRET) || String(process.env.JWT_SECRET).length < 16) {
    missing.push('JWT_SECRET (must be at least 16 characters and non-placeholder)');
  }

  if (isProd && isPlaceholder(process.env.FRONTEND_URL)) {
    missing.push('FRONTEND_URL');
  }

  if (isPlaceholder(process.env.AI_API_KEY)) {
    warnings.push('AI_API_KEY is not configured; AI analysis will use the deterministic local fallback engine.');
  }

  if (missing.length > 0) {
    const message = `[TRACEBACK Config] Missing or invalid required environment variables: ${missing.join(', ')}`;
    if (isProd && !isTest) {
      throw new Error(message);
    }
    warnings.push(message);
  }

  const maxFileSize = Number.parseInt(process.env.MAX_FILE_SIZE, 10);

  return {
    port: Number.parseInt(process.env.PORT, 10) || 5000,
    nodeEnv,
    isProd,
    isTest,
    mongoUri: process.env.MONGODB_URI || '',
    jwtSecret: process.env.JWT_SECRET || '',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    aiApiKey: isPlaceholder(process.env.AI_API_KEY) ? '' : process.env.AI_API_KEY.trim(),
    aiModel: isPlaceholder(process.env.AI_MODEL) ? 'gpt-4o-mini' : process.env.AI_MODEL.trim(),
    aiBaseUrl: isPlaceholder(process.env.AI_BASE_URL)
      ? 'https://api.openai.com/v1'
      : process.env.AI_BASE_URL.trim().replace(/\/+$/, ''),
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
    backendUrl: process.env.BACKEND_URL || 'http://localhost:5000',
    maxFileSize: Number.isFinite(maxFileSize) && maxFileSize > 0 ? maxFileSize : 10485760,
    storageProvider: process.env.STORAGE_PROVIDER || 'local',
    warnings,
    isPlaceholder,
  };
}

module.exports = {
  validateEnv,
  isPlaceholder,
};
