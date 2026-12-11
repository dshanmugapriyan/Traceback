const { z } = require('zod');
const { USER_ROLES } = require('../models/User');
const { CATEGORIES, SEVERITIES, PRIORITIES, STATUSES } = require('../models/Investigation');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  role: z.enum(['Investigator', 'Analyst', 'Viewer']).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const updateRoleSchema = z.object({
  role: z.enum(USER_ROLES),
  isActive: z.boolean().optional(),
});

const createInvestigationSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  category: z.enum(CATEGORIES).default('Unknown Incident'),
  severity: z.enum(SEVERITIES).default('Medium'),
  priority: z.enum(PRIORITIES).default('Medium'),
  assignedUsers: z.array(z.string().regex(/^[a-f\d]{24}$/i, 'Invalid user ID')).optional(),
  tags: z.array(z.string().trim().max(40)).max(15).optional(),
});

const updateInvestigationSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  category: z.enum(CATEGORIES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(STATUSES).optional(),
  statusReason: z.string().trim().max(500).optional(),
  assignedUsers: z.array(z.string().regex(/^[a-f\d]{24}$/i, 'Invalid user ID')).optional(),
  tags: z.array(z.string().trim().max(40)).max(15).optional(),
});

const addNoteSchema = z.object({
  content: z.string().trim().min(1, 'Note content is required').max(4000),
});

const aiAnalysisRequestSchema = z.object({
  investigationId: z.string().regex(/^[a-f\d]{24}$/i, 'Valid investigationId is required'),
  logIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).optional(),
  focusQuestion: z.string().trim().max(600).optional(),
});

const generateReportSchema = z.object({
  investigationId: z.string().regex(/^[a-f\d]{24}$/i, 'Valid investigationId is required'),
  investigatorComments: z.string().trim().max(3000).optional(),
  includeRawLogSample: z.boolean().optional(),
});

function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }
    req.validatedBody = result.data;
    return next();
  };
}

module.exports = {
  registerSchema,
  loginSchema,
  updateRoleSchema,
  createInvestigationSchema,
  updateInvestigationSchema,
  addNoteSchema,
  aiAnalysisRequestSchema,
  generateReportSchema,
  validateBody,
};
