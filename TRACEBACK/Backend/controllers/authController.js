const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { recordAuditLog } = require('../services/auditService');

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.validatedBody;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Public registration never grants Administrator automatically
    const assignedRole = role || 'Investigator';

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: assignedRole,
    });

    const token = signToken(user);

    await recordAuditLog({
      userId: user._id,
      action: 'USER_REGISTERED',
      resourceType: 'User',
      resourceId: user._id,
      metadata: { email: user.email, role: user.role },
      req,
    });

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.validatedBody;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.isActive) {
      await recordAuditLog({
        userId: user ? user._id : null,
        action: 'USER_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: user ? user._id : null,
        metadata: { email },
        req,
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      await recordAuditLog({
        userId: user._id,
        action: 'USER_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: user._id,
        metadata: { email },
        req,
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);

    await recordAuditLog({
      userId: user._id,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user._id,
      metadata: { email: user.email, role: user.role },
      req,
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    await recordAuditLog({
      userId: req.user._id,
      action: 'USER_LOGOUT',
      resourceType: 'User',
      resourceId: req.user._id,
      metadata: { email: req.user.email },
      req,
    });

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeJSON(),
  });
}

async function listUsers(req, res, next) {
  try {
    const users = await User.find({})
      .select('name email role isActive lastLoginAt createdAt')
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      users,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role, isActive } = req.validatedBody;

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const previousRole = targetUser.role;
    targetUser.role = role;
    if (typeof isActive === 'boolean') {
      targetUser.isActive = isActive;
    }
    await targetUser.save();

    await recordAuditLog({
      userId: req.user._id,
      action: 'USER_ROLE_UPDATED',
      resourceType: 'User',
      resourceId: targetUser._id,
      metadata: { previousRole, newRole: role, isActive: targetUser.isActive },
      req,
    });

    return res.status(200).json({
      success: true,
      message: 'User permissions updated.',
      user: targetUser.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  listUsers,
  updateUserRole,
};
