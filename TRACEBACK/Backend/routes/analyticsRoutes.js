const express = require('express');
const {
  getDashboardAnalytics,
  getAuditLogs,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/dashboard', getDashboardAnalytics);
router.get('/audit-logs', getAuditLogs);

module.exports = router;
