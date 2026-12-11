const mongoose = require('mongoose');

const CATEGORIES = [
  'System Failure',
  'Application Error',
  'Network Incident',
  'Security Alert',
  'Data Integrity Issue',
  'Unknown Incident',
];

const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'];
const STATUSES = ['Open', 'In Progress', 'Under Review', 'Resolved', 'Closed'];

const noteSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const statusHistorySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, enum: [...STATUSES, null], default: null },
    toStatus: { type: String, enum: STATUSES, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const investigationSchema = new mongoose.Schema(
  {
    caseNumber: {
      type: String,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Investigation title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      enum: CATEGORIES,
      default: 'Unknown Incident',
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      default: 'Medium',
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'Medium',
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'Open',
    },
    assignedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    notes: [noteSchema],
    statusHistory: [statusHistorySchema],
    closedAt: {
      type: Date,
      default: null,
    },
    tags: [
      {
        type: String,
        trim: true,
        maxlength: 40,
      },
    ],
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

investigationSchema.index({ status: 1, severity: 1 });
investigationSchema.index({ createdBy: 1, createdAt: -1 });
investigationSchema.index({ assignedUsers: 1 });

investigationSchema.pre('validate', function generateCaseNumber(next) {
  if (!this.caseNumber) {
    const stamp = Date.now().toString(36).toUpperCase().slice(-5);
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.caseNumber = `TB-${stamp}-${rand}`;
  }
  next();
});

const Investigation = mongoose.model('Investigation', investigationSchema);

module.exports = Investigation;
module.exports.CATEGORIES = CATEGORIES;
module.exports.SEVERITIES = SEVERITIES;
module.exports.PRIORITIES = PRIORITIES;
module.exports.STATUSES = STATUSES;
