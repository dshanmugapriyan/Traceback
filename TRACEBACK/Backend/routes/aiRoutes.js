const express = require('express');
const {
  analyzeRootCause,
  summarizeInvestigation,
  generateRecommendations,
  getAnalysesByInvestigation,
} = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { aiLimiter } = require('../middleware/rateLimiter');
const { aiAnalysisRequestSchema, validateBody } = require('../utils/validators');

const router = express.Router();

router.use(protect);

router.get('/:investigationId', getAnalysesByInvestigation);
router.post(
  '/root-cause-analysis',
  aiLimiter,
  authorizeRoles('Administrator', 'Investigator', 'Analyst'),
  validateBody(aiAnalysisRequestSchema),
  analyzeRootCause
);
router.post(
  '/summarize',
  aiLimiter,
  authorizeRoles('Administrator', 'Investigator', 'Analyst'),
  validateBody(aiAnalysisRequestSchema),
  summarizeInvestigation
);
router.post(
  '/recommendations',
  aiLimiter,
  authorizeRoles('Administrator', 'Investigator', 'Analyst'),
  validateBody(aiAnalysisRequestSchema),
  generateRecommendations
);

module.exports = router;
