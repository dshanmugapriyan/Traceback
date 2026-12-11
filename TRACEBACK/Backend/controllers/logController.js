const path = require('path');
const mongoose = require('mongoose');
const Log = require('../models/Log');
const Investigation = require('../models/Investigation');
const { hasInvestigationAccess } = require('../middleware/roleMiddleware');
const { sanitizeOriginalFilename } = require('../middleware/uploadMiddleware');
const { analyzeLogContent } = require('../services/logAnalysisService');
const { recordAuditLog } = require('../services/auditService');

async function uploadLogFile(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No log file provided.',
      });
    }

    const { investigationId } = req.body;
    if (!investigationId || !mongoose.Types.ObjectId.isValid(investigationId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid investigationId is required.',
      });
    }

    const investigation = await Investigation.findById(investigationId);
    if (!investigation) {
      return res.status(404).json({
        success: false,
        message: 'Target investigation not found.',
      });
    }

    if (!hasInvestigationAccess(req.user, investigation) || req.user.role === 'Viewer') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to upload logs to this investigation.',
      });
    }

    const sourceFilename = sanitizeOriginalFilename(req.file.originalname);
    const ext = path.extname(sourceFilename).toLowerCase().replace('.', '');
    const format = ['txt', 'log', 'csv', 'json'].includes(ext) ? ext : 'txt';
    const rawContent = req.file.buffer.toString('utf8');

    const analysis = analyzeLogContent(rawContent, format);

    const logDoc = await Log.create({
      investigationId: investigation._id,
      sourceFilename,
      format,
      fileSize: req.file.size,
      eventData: analysis.eventData,
      summary: analysis.summary,
      severity: analysis.overallSeverity,
      timestamp: analysis.summary.startTime || new Date(),
      analysisStatus: 'Analyzed',
      uploadedBy: req.user._id,
    });

    await logDoc.populate('uploadedBy', 'name email role');

    await recordAuditLog({
      userId: req.user._id,
      action: 'LOG_UPLOADED_AND_ANALYZED',
      resourceType: 'Log',
      resourceId: logDoc._id,
      metadata: {
        investigationId: investigation._id,
        sourceFilename,
        format,
        parsedEvents: analysis.summary.parsedEvents,
        anomalyCount: analysis.summary.anomalyCount,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: 'Log file uploaded and analyzed successfully.',
      log: logDoc,
    });
  } catch (error) {
    return next(error);
  }
}

async function getLogsByInvestigation(req, res, next) {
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
        message: 'Access denied to this investigation logs.',
      });
    }

    const logs = await Log.find({ investigationId })
      .populate('uploadedBy', 'name email role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (error) {
    return next(error);
  }
}

async function getLogById(req, res, next) {
  try {
    const logDoc = await Log.findById(req.params.id).populate('uploadedBy', 'name email role');
    if (!logDoc) {
      return res.status(404).json({
        success: false,
        message: 'Log record not found.',
      });
    }

    const investigation = await Investigation.findById(logDoc.investigationId);
    if (!hasInvestigationAccess(req.user, investigation)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this log record.',
      });
    }

    const { severity, search, anomaliesOnly } = req.query;
    let filteredEvents = logDoc.eventData || [];

    if (severity && severity !== 'ALL') {
      filteredEvents = filteredEvents.filter((e) => e.severity === severity.toUpperCase());
    }
    if (anomaliesOnly === 'true') {
      filteredEvents = filteredEvents.filter((e) => e.isAnomaly);
    }
    if (search) {
      const q = String(search).toLowerCase();
      filteredEvents = filteredEvents.filter(
        (e) =>
          (e.message && e.message.toLowerCase().includes(q)) ||
          (e.category && e.category.toLowerCase().includes(q)) ||
          (e.source && e.source.toLowerCase().includes(q))
      );
    }

    return res.status(200).json({
      success: true,
      log: {
        ...logDoc.toObject(),
        eventData: filteredEvents,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function analyzeExistingLog(req, res, next) {
  try {
    const logDoc = await Log.findById(req.params.id);
    if (!logDoc) {
      return res.status(404).json({
        success: false,
        message: 'Log record not found.',
      });
    }

    const investigation = await Investigation.findById(logDoc.investigationId);
    if (!hasInvestigationAccess(req.user, investigation) || req.user.role === 'Viewer') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to analyze this log.',
      });
    }

    // Reconstruct text representation from stored events for re-analysis
    const reconstructed = (logDoc.eventData || [])
      .map((e) => `${e.rawTimestamp ? `${e.rawTimestamp} ` : ''}${e.severity} [${e.source}] ${e.message}`)
      .join('\n');

    const analysis = analyzeLogContent(reconstructed, 'log');
    logDoc.eventData = analysis.eventData;
    logDoc.summary = analysis.summary;
    logDoc.severity = analysis.overallSeverity;
    logDoc.analysisStatus = 'Analyzed';
    await logDoc.save();

    await recordAuditLog({
      userId: req.user._id,
      action: 'LOG_REANALYZED',
      resourceType: 'Log',
      resourceId: logDoc._id,
      metadata: {
        investigationId: logDoc.investigationId,
        anomalyCount: analysis.summary.anomalyCount,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: 'Log analysis completed.',
      log: logDoc,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  uploadLogFile,
  getLogsByInvestigation,
  getLogById,
  analyzeExistingLog,
};
