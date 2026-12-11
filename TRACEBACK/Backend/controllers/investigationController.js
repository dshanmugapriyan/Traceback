const Investigation = require('../models/Investigation');
const { hasInvestigationAccess, canMutateInvestigation } = require('../middleware/roleMiddleware');
const { recordAuditLog } = require('../services/auditService');
const { buildInvestigationTimeline } = require('../services/reportService');

async function listInvestigations(req, res, next) {
  try {
    const { status, severity, category, search } = req.query;
    const query = {};

    if (req.user.role !== 'Administrator') {
      query.$or = [{ createdBy: req.user._id }, { assignedUsers: req.user._id }];
    }

    if (status && status !== 'All') query.status = status;
    if (severity && severity !== 'All') query.severity = severity;
    if (category && category !== 'All') query.category = category;
    if (search) {
      const regex = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchCond = [{ title: regex }, { description: regex }, { caseNumber: regex }];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchCond }];
        delete query.$or;
      } else {
        query.$or = searchCond;
      }
    }

    const investigations = await Investigation.find(query)
      .populate('createdBy', 'name email role')
      .populate('assignedUsers', 'name email role')
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: investigations.length,
      investigations,
    });
  } catch (error) {
    return next(error);
  }
}

async function createInvestigation(req, res, next) {
  try {
    const { title, description, category, severity, priority, assignedUsers, tags } =
      req.validatedBody;

    const assignedSet = new Set((assignedUsers || []).map(String));
    assignedSet.add(String(req.user._id));

    const investigation = await Investigation.create({
      title,
      description,
      category,
      severity,
      priority,
      assignedUsers: Array.from(assignedSet),
      createdBy: req.user._id,
      tags: tags || [],
      statusHistory: [
        {
          fromStatus: null,
          toStatus: 'Open',
          changedBy: req.user._id,
          reason: 'Investigation opened',
          changedAt: new Date(),
        },
      ],
    });

    await investigation.populate('createdBy', 'name email role');
    await investigation.populate('assignedUsers', 'name email role');

    await recordAuditLog({
      userId: req.user._id,
      action: 'INVESTIGATION_CREATED',
      resourceType: 'Investigation',
      resourceId: investigation._id,
      metadata: {
        caseNumber: investigation.caseNumber,
        severity: investigation.severity,
        category: investigation.category,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: 'Investigation created successfully.',
      investigation,
    });
  } catch (error) {
    return next(error);
  }
}

async function getInvestigationById(req, res, next) {
  try {
    const investigation = await Investigation.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('assignedUsers', 'name email role')
      .populate('notes.author', 'name email role')
      .populate('statusHistory.changedBy', 'name email role');

    if (!investigation) {
      return res.status(404).json({
        success: false,
        message: 'Investigation not found.',
      });
    }

    if (!hasInvestigationAccess(req.user, investigation)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this investigation.',
      });
    }

    return res.status(200).json({
      success: true,
      investigation,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateInvestigation(req, res, next) {
  try {
    const investigation = await Investigation.findById(req.params.id);
    if (!investigation) {
      return res.status(404).json({
        success: false,
        message: 'Investigation not found.',
      });
    }

    if (!canMutateInvestigation(req.user, investigation)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to modify this investigation.',
      });
    }

    const updates = req.validatedBody;
    const previousStatus = investigation.status;

    if (updates.title !== undefined) investigation.title = updates.title;
    if (updates.description !== undefined) investigation.description = updates.description;
    if (updates.category !== undefined) investigation.category = updates.category;
    if (updates.severity !== undefined) investigation.severity = updates.severity;
    if (updates.priority !== undefined) investigation.priority = updates.priority;
    if (updates.tags !== undefined) investigation.tags = updates.tags;

    if (updates.assignedUsers !== undefined) {
      const set = new Set(updates.assignedUsers.map(String));
      set.add(String(investigation.createdBy));
      investigation.assignedUsers = Array.from(set);
    }

    if (updates.status && updates.status !== previousStatus) {
      investigation.status = updates.status;
      investigation.statusHistory.push({
        fromStatus: previousStatus,
        toStatus: updates.status,
        changedBy: req.user._id,
        reason: updates.statusReason || '',
        changedAt: new Date(),
      });
      if (updates.status === 'Closed' || updates.status === 'Resolved') {
        investigation.closedAt = new Date();
      } else {
        investigation.closedAt = null;
      }
    }

    await investigation.save();
    await investigation.populate('createdBy', 'name email role');
    await investigation.populate('assignedUsers', 'name email role');
    await investigation.populate('notes.author', 'name email role');
    await investigation.populate('statusHistory.changedBy', 'name email role');

    await recordAuditLog({
      userId: req.user._id,
      action: 'INVESTIGATION_UPDATED',
      resourceType: 'Investigation',
      resourceId: investigation._id,
      metadata: {
        caseNumber: investigation.caseNumber,
        previousStatus,
        newStatus: investigation.status,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: 'Investigation updated successfully.',
      investigation,
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteInvestigation(req, res, next) {
  try {
    const investigation = await Investigation.findById(req.params.id);
    if (!investigation) {
      return res.status(404).json({
        success: false,
        message: 'Investigation not found.',
      });
    }

    const isOwner = String(investigation.createdBy) === String(req.user._id);
    if (req.user.role !== 'Administrator' && !(req.user.role === 'Investigator' && isOwner)) {
      return res.status(403).json({
        success: false,
        message: 'Only an Administrator or the creating Investigator can delete an investigation.',
      });
    }

    await Investigation.deleteOne({ _id: investigation._id });

    await recordAuditLog({
      userId: req.user._id,
      action: 'INVESTIGATION_DELETED',
      resourceType: 'Investigation',
      resourceId: investigation._id,
      metadata: { caseNumber: investigation.caseNumber, title: investigation.title },
      req,
    });

    return res.status(200).json({
      success: true,
      message: 'Investigation deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

async function addInvestigationNote(req, res, next) {
  try {
    const investigation = await Investigation.findById(req.params.id);
    if (!investigation) {
      return res.status(404).json({
        success: false,
        message: 'Investigation not found.',
      });
    }

    if (!hasInvestigationAccess(req.user, investigation) || req.user.role === 'Viewer') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to add notes to this investigation.',
      });
    }

    investigation.notes.push({
      content: req.validatedBody.content,
      author: req.user._id,
      createdAt: new Date(),
    });

    await investigation.save();
    await investigation.populate('notes.author', 'name email role');

    await recordAuditLog({
      userId: req.user._id,
      action: 'INVESTIGATION_NOTE_ADDED',
      resourceType: 'Investigation',
      resourceId: investigation._id,
      metadata: { caseNumber: investigation.caseNumber },
      req,
    });

    return res.status(201).json({
      success: true,
      message: 'Investigation note added.',
      notes: investigation.notes,
    });
  } catch (error) {
    return next(error);
  }
}

async function getInvestigationTimeline(req, res, next) {
  try {
    const bundle = await buildInvestigationTimeline(req.params.id);
    if (!bundle) {
      return res.status(404).json({
        success: false,
        message: 'Investigation not found.',
      });
    }

    if (!hasInvestigationAccess(req.user, bundle.investigation)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this investigation timeline.',
      });
    }

    return res.status(200).json({
      success: true,
      timeline: bundle.timeline,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listInvestigations,
  createInvestigation,
  getInvestigationById,
  updateInvestigation,
  deleteInvestigation,
  addInvestigationNote,
  getInvestigationTimeline,
};
