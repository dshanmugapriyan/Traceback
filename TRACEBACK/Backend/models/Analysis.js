const mongoose = require('mongoose');

const analysisSchema = new mongoose.Schema(
  {
    investigationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Investigation',
      required: true,
      index: true,
    },
    analysisType: {
      type: String,
      enum: ['root-cause', 'summarize', 'recommendations'],
      default: 'root-cause',
    },
    findings: {
      rootCauseSummary: { type: String, default: '' },
      identifiedSymptoms: [{ type: String }],
      supportingEvidence: [{ type: String }],
      eventTimeline: [
        {
          timestamp: { type: String },
          event: { type: String },
          significance: { type: String },
        },
      ],
      contributingFactors: [{ type: String }],
    },
    suspectedRootCauses: [
      {
        cause: { type: String, required: true },
        plausibilityExplanation: { type: String, required: true },
        confidenceScore: { type: Number, min: 0, max: 100 },
        confidenceLabel: {
          type: String,
          enum: ['High', 'Moderate', 'Low', 'Insufficient Data'],
        },
        evidenceRefs: [{ type: String }],
      },
    ],
    confidence: {
      score: { type: Number, min: 0, max: 100, default: 0 },
      level: {
        type: String,
        enum: ['High', 'Moderate', 'Low', 'Insufficient Data'],
        default: 'Low',
      },
      uncertaintyNote: {
        type: String,
        default:
          'Automated suggestions require verification by an authorized human investigator.',
      },
    },
    recommendations: [
      {
        step: { type: String, required: true },
        priority: { type: String, enum: ['Immediate', 'Short-term', 'Long-term'], default: 'Short-term' },
        category: { type: String, default: 'Remediation' },
        verificationRequired: { type: Boolean, default: true },
      },
    ],
    aiPowered: {
      type: Boolean,
      default: false,
    },
    providerMetadata: {
      model: { type: String, default: 'local-heuristic-engine' },
      fallbackUsed: { type: Boolean, default: false },
      fallbackReason: { type: String, default: '' },
      humanVerificationRequired: { type: Boolean, default: true },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

analysisSchema.index({ investigationId: 1, createdAt: -1 });

const Analysis = mongoose.model('Analysis', analysisSchema);

module.exports = Analysis;
