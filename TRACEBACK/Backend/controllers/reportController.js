const Investigation = require('../models/Investigation');
const { hasInvestigationAccess } = require('../middleware/roleMiddleware');
const { buildReportData, generateReportPdfBuffer } = require('../services/reportService');
const { recordAuditLog } = require('../services/auditService');

async function generateReport(req, res, next) {
  try {
    const { investigationId, investigatorComments } = req.validatedBody;
    const investigation = await Investigation.findById(investigationId);
    if (!investigation) {
      return res.status(404).json({
        success: false,
        message: 'Investigation not found.',
      });
    }

    if (!hasInvestigationAccess(req.user, investigation) || req.user.role === 'Viewer') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to generate reports for this investigation.',
      });
    }

    const report = await buildReportData(investigationId, investigatorComments);

    await recordAuditLog({
      userId: req.user._id,
      action: 'REPORT_GENERATED',
      resourceType: 'Report',
      resourceId: investigation._id,
      metadata: { caseNumber: investigation.caseNumber },
      req,
    });

    if (req.query.format === 'pdf') {
      const pdfBuffer = await generateReportPdfBuffer(report);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="TRACEBACK-Report-${investigation.caseNumber}.pdf"`
      );
      return res.send(pdfBuffer);
    }

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    return next(error);
  }
}

async function getReportByInvestigation(req, res, next) {
  try {
    const { investigationId } = req.params;
    const investigation = await Investigation.findById(investigationId);
    if (!investigation) {
      return res.status(404).json({
        success: false,
        message: 'Investigation not found.',
      });
    }

    if (!hasInvestigationAccess(req.user, investigation)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this investigation report.',
      });
    }

    const report = await buildReportData(investigationId, req.query.comments || '');

    await recordAuditLog({
      userId: req.user._id,
      action: 'REPORT_ACCESSED',
      resourceType: 'Report',
      resourceId: investigation._id,
      metadata: { caseNumber: investigation.caseNumber, format: req.query.format || 'json' },
      req,
    });

    if (req.query.format === 'pdf') {
      const pdfBuffer = await generateReportPdfBuffer(report);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="TRACEBACK-Report-${investigation.caseNumber}.pdf"`
      );
      return res.send(pdfBuffer);
    }

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  generateReport,
  getReportByInvestigation,
};
