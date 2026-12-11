const fs = require('fs');
const mongoose = require('mongoose');
const Evidence = require('../models/Evidence');
const Investigation = require('../models/Investigation');
const { hasInvestigationAccess } = require('../middleware/roleMiddleware');
const { sanitizeOriginalFilename } = require('../middleware/uploadMiddleware');
const {
  computeFileSha256,
  verifyEvidenceIntegrity,
  resolveSafeEvidencePath,
} = require('../services/evidenceIntegrityService');
const { recordAuditLog } = require('../services/auditService');

function cleanupTempFile(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlink(filePath, () => {});
  }
}

async function uploadEvidence(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No evidence file provided.',
      });
    }

    const { investigationId, description } = req.body;
    if (!investigationId || !mongoose.Types.ObjectId.isValid(investigationId)) {
      cleanupTempFile(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'A valid investigationId is required.',
      });
    }

    const investigation = await Investigation.findById(investigationId);
    if (!investigation) {
      cleanupTempFile(req.file.path);
      return res.status(404).json({
        success: false,
        message: 'Target investigation not found.',
      });
    }

    if (!hasInvestigationAccess(req.user, investigation) || req.user.role === 'Viewer') {
      cleanupTempFile(req.file.path);
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to upload evidence to this investigation.',
      });
    }

    const sha256Hash = await computeFileSha256(req.file.path);
    const originalFilename = sanitizeOriginalFilename(req.file.originalname);

    const evidence = await Evidence.create({
      investigationId: investigation._id,
      originalFilename,
      storedFilename: req.file.filename,
      storageLocation: `uploads/evidence/${req.file.filename}`,
      storageProvider: process.env.STORAGE_PROVIDER === 'object-storage' ? 'object-storage' : 'local',
      mimeType: req.file.mimetype || 'application/octet-stream',
      fileSize: req.file.size,
      sha256Hash,
      verificationStatus: 'Verified',
      lastVerifiedAt: new Date(),
      description: String(description || '').trim().slice(0, 1000),
      uploadedBy: req.user._id,
      uploadedAt: new Date(),
      accessHistory: [
        {
          userId: req.user._id,
          action: 'UPLOAD',
          ipAddress: req.ip || 'unknown',
          timestamp: new Date(),
        },
      ],
    });

    await evidence.populate('uploadedBy', 'name email role');

    await recordAuditLog({
      userId: req.user._id,
      action: 'EVIDENCE_UPLOADED',
      resourceType: 'Evidence',
      resourceId: evidence._id,
      metadata: {
        investigationId: investigation._id,
        originalFilename,
        sha256Hash,
        fileSize: req.file.size,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: 'Digital evidence preserved and hashed successfully.',
      evidence,
    });
  } catch (error) {
    if (req.file?.path) cleanupTempFile(req.file.path);
    return next(error);
  }
}

async function listEvidenceForInvestigation(req, res, next) {
  try {
    const investigationId = req.params.investigationId || req.params.id;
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
        message: 'Access denied to this investigation evidence.',
      });
    }

    const evidenceList = await Evidence.find({ investigationId })
      .populate('uploadedBy', 'name email role')
      .populate('accessHistory.userId', 'name email role')
      .sort({ uploadedAt: -1 });

    return res.status(200).json({
      success: true,
      count: evidenceList.length,
      evidence: evidenceList,
    });
  } catch (error) {
    return next(error);
  }
}

async function getEvidenceByIdOrInvestigation(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid identifier format.',
      });
    }

    const evidence = await Evidence.findById(id)
      .populate('uploadedBy', 'name email role')
      .populate('accessHistory.userId', 'name email role');

    if (evidence) {
      const investigation = await Investigation.findById(evidence.investigationId);
      if (!hasInvestigationAccess(req.user, investigation)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied to this evidence record.',
        });
      }

      evidence.accessHistory.push({
        userId: req.user._id,
        action: 'VIEW',
        ipAddress: req.ip || 'unknown',
        timestamp: new Date(),
      });
      await evidence.save();

      await recordAuditLog({
        userId: req.user._id,
        action: 'EVIDENCE_ACCESSED',
        resourceType: 'Evidence',
        resourceId: evidence._id,
        metadata: { originalFilename: evidence.originalFilename },
        req,
      });

      return res.status(200).json({
        success: true,
        evidence,
      });
    }

    // Fallback to investigation evidence list when :id matches an Investigation ID
    return listEvidenceForInvestigation(req, res, next);
  } catch (error) {
    return next(error);
  }
}

async function verifyEvidence(req, res, next) {
  try {
    const evidence = await Evidence.findById(req.params.id);
    if (!evidence) {
      return res.status(404).json({
        success: false,
        message: 'Evidence record not found.',
      });
    }

    const investigation = await Investigation.findById(evidence.investigationId);
    if (!hasInvestigationAccess(req.user, investigation)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to verify this evidence.',
      });
    }

    const verification = await verifyEvidenceIntegrity(evidence);

    evidence.verificationStatus = verification.status;
    evidence.lastVerifiedAt = verification.checkedAt;
    evidence.accessHistory.push({
      userId: req.user._id,
      action: 'VERIFY',
      ipAddress: req.ip || 'unknown',
      timestamp: new Date(),
    });
    await evidence.save();

    await recordAuditLog({
      userId: req.user._id,
      action: 'EVIDENCE_VERIFIED',
      resourceType: 'Evidence',
      resourceId: evidence._id,
      metadata: {
        status: verification.status,
        verified: verification.verified,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      verification,
      evidence,
    });
  } catch (error) {
    return next(error);
  }
}

async function downloadEvidence(req, res, next) {
  try {
    const evidence = await Evidence.findById(req.params.id);
    if (!evidence) {
      return res.status(404).json({
        success: false,
        message: 'Evidence record not found.',
      });
    }

    const investigation = await Investigation.findById(evidence.investigationId);
    if (!hasInvestigationAccess(req.user, investigation)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to download this evidence.',
      });
    }

    const filePath = resolveSafeEvidencePath(evidence.storedFilename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Evidence file is missing from storage.',
      });
    }

    evidence.accessHistory.push({
      userId: req.user._id,
      action: 'DOWNLOAD',
      ipAddress: req.ip || 'unknown',
      timestamp: new Date(),
    });
    await evidence.save();

    await recordAuditLog({
      userId: req.user._id,
      action: 'EVIDENCE_DOWNLOADED',
      resourceType: 'Evidence',
      resourceId: evidence._id,
      metadata: { originalFilename: evidence.originalFilename },
      req,
    });

    return res.download(filePath, evidence.originalFilename);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  uploadEvidence,
  listEvidenceForInvestigation,
  getEvidenceByIdOrInvestigation,
  verifyEvidence,
  downloadEvidence,
};
