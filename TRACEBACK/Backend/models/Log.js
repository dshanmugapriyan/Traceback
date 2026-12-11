const mongoose = require('mongoose');

const logEventSchema = new mongoose.Schema(
  {
    lineNumber: { type: Number },
    timestamp: { type: Date, default: null },
    rawTimestamp: { type: String, default: '' },
    severity: {
      type: String,
      enum: ['CRITICAL', 'ERROR', 'WARNING', 'INFO', 'DEBUG'],
      default: 'INFO',
    },
    category: {
      type: String,
      default: 'General',
    },
    source: {
      type: String,
      default: 'system',
    },
    message: {
      type: String,
      required: true,
    },
    isDuplicate: {
      type: Boolean,
      default: false,
    },
    duplicateCount: {
      type: Number,
      default: 1,
    },
    isAnomaly: {
      type: Boolean,
      default: false,
    },
    anomalyReason: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const logSchema = new mongoose.Schema(
  {
    investigationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Investigation',
      required: true,
      index: true,
    },
    sourceFilename: {
      type: String,
      required: true,
      trim: true,
    },
    format: {
      type: String,
      enum: ['txt', 'log', 'csv', 'json'],
      required: true,
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    eventData: {
      type: [logEventSchema],
      default: [],
    },
    summary: {
      totalLines: { type: Number, default: 0 },
      parsedEvents: { type: Number, default: 0 },
      criticalCount: { type: Number, default: 0 },
      errorCount: { type: Number, default: 0 },
      warningCount: { type: Number, default: 0 },
      infoCount: { type: Number, default: 0 },
      debugCount: { type: Number, default: 0 },
      duplicateCount: { type: Number, default: 0 },
      anomalyCount: { type: Number, default: 0 },
      categories: { type: Map, of: Number, default: {} },
      anomalies: [
        {
          type: { type: String },
          severity: { type: String },
          description: { type: String },
          affectedCount: { type: Number },
        },
      ],
      startTime: { type: Date, default: null },
      endTime: { type: Date, default: null },
    },
    severity: {
      type: String,
      enum: ['Critical', 'High', 'Medium', 'Low'],
      default: 'Low',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    analysisStatus: {
      type: String,
      enum: ['Pending', 'Analyzed', 'Failed'],
      default: 'Pending',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

logSchema.index({ investigationId: 1, timestamp: -1 });
logSchema.index({ severity: 1, analysisStatus: 1 });

const Log = mongoose.model('Log', logSchema);

module.exports = Log;
