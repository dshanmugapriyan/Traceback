const express = require('express');
const {
  listInvestigations,
  createInvestigation,
  getInvestigationById,
  updateInvestigation,
  deleteInvestigation,
  addInvestigationNote,
  getInvestigationTimeline,
} = require('../controllers/investigationController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const {
  createInvestigationSchema,
  updateInvestigationSchema,
  addNoteSchema,
  validateBody,
} = require('../utils/validators');

const router = express.Router();

router.use(protect);

router.get('/', listInvestigations);
router.post(
  '/',
  authorizeRoles('Administrator', 'Investigator'),
  validateBody(createInvestigationSchema),
  createInvestigation
);
router.get('/:id', getInvestigationById);
router.put(
  '/:id',
  authorizeRoles('Administrator', 'Investigator'),
  validateBody(updateInvestigationSchema),
  updateInvestigation
);
router.delete('/:id', authorizeRoles('Administrator', 'Investigator'), deleteInvestigation);
router.post(
  '/:id/notes',
  authorizeRoles('Administrator', 'Investigator', 'Analyst'),
  validateBody(addNoteSchema),
  addInvestigationNote
);
router.get('/:id/timeline', getInvestigationTimeline);

module.exports = router;
