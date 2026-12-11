const express = require('express');
const {
  uploadLogFile,
  getLogsByInvestigation,
  getLogById,
  analyzeExistingLog,
} = require('../controllers/logController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { uploadLogMiddleware } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.post(
  '/upload',
  authorizeRoles('Administrator', 'Investigator', 'Analyst'),
  uploadLogMiddleware.single('file'),
  uploadLogFile
);
router.get('/detail/:id', getLogById);
router.get('/:investigationId', getLogsByInvestigation);
router.post('/:id/analyze', authorizeRoles('Administrator', 'Investigator', 'Analyst'), analyzeExistingLog);

module.exports = router;
