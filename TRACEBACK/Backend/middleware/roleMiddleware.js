function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    return next();
  };
}

function hasInvestigationAccess(user, investigation) {
  if (!user || !investigation) return false;
  if (user.role === 'Administrator') return true;

  const userId = String(user._id);
  const creatorId = investigation.createdBy?._id
    ? String(investigation.createdBy._id)
    : String(investigation.createdBy);

  if (creatorId === userId) return true;

  const assigned = Array.isArray(investigation.assignedUsers) ? investigation.assignedUsers : [];
  return assigned.some((assignee) => {
    const id = assignee?._id ? String(assignee._id) : String(assignee);
    return id === userId;
  });
}

function canMutateInvestigation(user, investigation) {
  if (!user || !investigation) return false;
  if (user.role === 'Viewer') return false;
  if (user.role === 'Administrator') return true;
  if (user.role === 'Investigator') {
    return hasInvestigationAccess(user, investigation);
  }
  return false;
}

module.exports = {
  authorizeRoles,
  hasInvestigationAccess,
  canMutateInvestigation,
};
