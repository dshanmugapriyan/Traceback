const express = require('express');
const {
  register,
  login,
  logout,
  getMe,
  listUsers,
  updateUserRole,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');
const {
  registerSchema,
  loginSchema,
  updateRoleSchema,
  validateBody,
} = require('../utils/validators');

const router = express.Router();

router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.get('/users', protect, authorizeRoles('Administrator', 'Investigator'), listUsers);
router.put(
  '/users/:id/role',
  protect,
  authorizeRoles('Administrator'),
  validateBody(updateRoleSchema),
  updateUserRole
);

module.exports = router;
