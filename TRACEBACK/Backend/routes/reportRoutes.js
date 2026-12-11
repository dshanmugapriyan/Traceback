const express = require('express');
const {
  generateReport,
  getReportByInvestigation,
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { generateReportSchema, validateBody } = require('../utils/validators');

const router = express.Router();

router.use(protect);

router.post(
  '/generate',
  authorizeRoles('Administrator', 'Investigator', 'Analyst'),
  validateBody(generateReportSchema),
  generateReport
);
router.get('/:investigationId', getReportByInvestigation);

module.exports = router;
