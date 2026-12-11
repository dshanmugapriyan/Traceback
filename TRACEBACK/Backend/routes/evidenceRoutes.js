const express = require('express');
const {
  uploadEvidence,
  listEvidenceForInvestigation,
  getEvidenceByIdOrInvestigation,
  verifyEvidence,
  downloadEvidence,
} = require('../controllers/evidenceController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { uploadEvidenceMiddleware } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.post(
  '/upload',
  authorizeRoles('Administrator', 'Investigator', 'Analyst'),
  uploadEvidenceMiddleware.single('file'),
  uploadEvidence
);
router.get('/investigation/:investigationId', listEvidenceForInvestigation);
router.get('/:id/download', downloadEvidence);
router.post('/:id/verify', verifyEvidence);
router.get('/:id', getEvidenceByIdOrInvestigation);

module.exports = router;
