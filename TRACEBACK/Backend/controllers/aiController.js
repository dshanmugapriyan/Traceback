const Investigation = require('../models/Investigation');
const Evidence = require('../models/Evidence');
const Log = require('../models/Log');
const Analysis = require('../models/Analysis');
const { hasInvestigationAccess } = require('../middleware/roleMiddleware');
const { runRootCauseAnalysis } = require('../services/rootCauseService');
const { recordAuditLog } = require('../services/auditService');

async function executeAIAnalysis(analysisType, req, res, next) {
  try {
    const { investigationId, logIds, focusQuestion } = req.validatedBody;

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
        message: 'You are not authorized to run AI analysis on this investigation.',
      });
    }

    const logQuery = { investigationId: investigation._id };
    if (Array.isArray(logIds) && logIds.length > 0) {
      logQuery._id = { $in: logIds };
    }

    const [evidenceList, logs] = await Promise.all([
      Evidence.find({ investigationId: investigation._id }),
      Log.find(logQuery).sort({ createdAt: -1 }),
    ]);

    const result = await runRootCauseAnalysis({
      investigation,
      evidenceList,
      logs,
      analysisType,
      focusQuestion,
    });

    const saved = await Analysis.create({
      investigationId: investigation._id,
      analysisType,
      findings: result.findings,
      suspectedRootCauses: result.suspectedRootCauses,
      confidence: result.confidence,
      recommendations: result.recommendations,
      aiPowered: result.aiPowered,
      providerMetadata: result.providerMetadata,
      createdBy: req.user._id,
      createdAt: new Date(),
    });

    await saved.populate('createdBy', 'name email role');

    await recordAuditLog({
      userId: req.user._id,
      action: `AI_${analysisType.toUpperCase().replace(/-/g, '_')}`,
      resourceType: 'Analysis',
      resourceId: saved._id,
      metadata: {
        investigationId: investigation._id,
        aiPowered: saved.aiPowered,
        model: saved.providerMetadata?.model,
        fallbackUsed: saved.providerMetadata?.fallbackUsed,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: saved.aiPowered
        ? 'AI analysis completed.'
        : 'Analysis completed using local correlation fallback.',
      analysis: saved,
    });
  } catch (error) {
    return next(error);
  }
}

async function analyzeRootCause(req, res, next) {
  return executeAIAnalysis('root-cause', req, res, next);
}

async function summarizeInvestigation(req, res, next) {
  return executeAIAnalysis('summarize', req, res, next);
}

async function generateRecommendations(req, res, next) {
  return executeAIAnalysis('recommendations', req, res, next);
}

async function getAnalysesByInvestigation(req, res, next) {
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
        message: 'Access denied to this investigation analyses.',
      });
    }

    const analyses = await Analysis.find({ investigationId })
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: analyses.length,
      analyses,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  analyzeRootCause,
  summarizeInvestigation,
  generateRecommendations,
  getAnalysesByInvestigation,
};
