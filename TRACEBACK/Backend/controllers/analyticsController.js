const Investigation = require('../models/Investigation');
const Evidence = require('../models/Evidence');
const Log = require('../models/Log');
const AuditLog = require('../models/AuditLog');

async function getDashboardAnalytics(req, res, next) {
  try {
    const isAdmin = req.user.role === 'Administrator';
    const invFilter = isAdmin
      ? {}
      : { $or: [{ createdBy: req.user._id }, { assignedUsers: req.user._id }] };

    const accessibleInvestigations = await Investigation.find(invFilter)
      .populate('createdBy', 'name email role')
      .populate('assignedUsers', 'name email role')
      .sort({ updatedAt: -1 });

    const invIds = accessibleInvestigations.map((i) => i._id);

    const [evidenceCount, logCount, recentAuditLogs] = await Promise.all([
      Evidence.countDocuments({ investigationId: { $in: invIds } }),
      Log.countDocuments({ investigationId: { $in: invIds } }),
      AuditLog.find(isAdmin ? {} : { userId: req.user._id })
        .populate('userId', 'name email role')
        .sort({ timestamp: -1 })
        .limit(12),
    ]);

    const totalInvestigations = accessibleInvestigations.length;
    const activeStatuses = new Set(['Open', 'In Progress', 'Under Review']);
    const completedStatuses = new Set(['Resolved', 'Closed']);

    const activeInvestigations = accessibleInvestigations.filter((i) =>
      activeStatuses.has(i.status)
    ).length;
    const completedInvestigations = accessibleInvestigations.filter((i) =>
      completedStatuses.has(i.status)
    ).length;
    const incidentsRequiringAttention = accessibleInvestigations.filter(
      (i) => activeStatuses.has(i.status) && (i.severity === 'Critical' || i.severity === 'High')
    ).length;

    const statusMap = { Open: 0, 'In Progress': 0, 'Under Review': 0, Resolved: 0, Closed: 0 };
    const severityMap = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    const categoryMap = {};

    accessibleInvestigations.forEach((inv) => {
      statusMap[inv.status] = (statusMap[inv.status] || 0) + 1;
      severityMap[inv.severity] = (severityMap[inv.severity] || 0) + 1;
      categoryMap[inv.category] = (categoryMap[inv.category] || 0) + 1;
    });

    return res.status(200).json({
      success: true,
      metrics: {
        totalInvestigations,
        activeInvestigations,
        completedInvestigations,
        evidenceFilesCollected: evidenceCount,
        logsAnalyzed: logCount,
        incidentsRequiringAttention,
      },
      charts: {
        statusDistribution: Object.entries(statusMap).map(([name, value]) => ({ name, value })),
        severityDistribution: Object.entries(severityMap).map(([name, value]) => ({ name, value })),
        categoryDistribution: Object.entries(categoryMap).map(([name, value]) => ({ name, value })),
      },
      recentInvestigations: accessibleInvestigations.slice(0, 6),
      recentAuditActivity: recentAuditLogs,
    });
  } catch (error) {
    return next(error);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    if (req.user.role === 'Viewer') {
      return res.status(403).json({
        success: false,
        message: 'Viewers do not have access to system audit trails.',
      });
    }

    const { action, resourceType, limit = 50 } = req.query;
    const query = req.user.role === 'Administrator' ? {} : { userId: req.user._id };

    if (action) query.action = action;
    if (resourceType) query.resourceType = resourceType;

    const parsedLimit = Math.min(200, Math.max(1, Number.parseInt(limit, 10) || 50));

    const auditLogs = await AuditLog.find(query)
      .populate('userId', 'name email role')
      .sort({ timestamp: -1 })
      .limit(parsedLimit);

    return res.status(200).json({
      success: true,
      count: auditLogs.length,
      auditLogs,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboardAnalytics,
  getAuditLogs,
};
