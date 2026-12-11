const mongoose = require('mongoose');

const accessEntrySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ['UPLOAD', 'VIEW', 'VERIFY', 'DOWNLOAD'],
      required: true,
    },
    ipAddress: {
      type: String,
      default: 'unknown',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const evidenceSchema = new mongoose.Schema(
  {
    investigationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Investigation',
      required: true,
      index: true,
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },
    storedFilename: {
      type: String,
      required: true,
      unique: true,
    },
    storageLocation: {
      type: String,
      required: true,
    },
    storageProvider: {
      type: String,
      enum: ['local', 'object-storage'],
      default: 'local',
    },
    mimeType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 0,
    },
    sha256Hash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/i, 'Invalid SHA-256 hash'],
    },
    verificationStatus: {
      type: String,
      enum: ['Verified', 'Tampered', 'Missing', 'Pending'],
      default: 'Verified',
    },
    lastVerifiedAt: {
      type: Date,
      default: Date.now,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    accessHistory: [accessEntrySchema],
  },
  {
    timestamps: false,
  }
);

evidenceSchema.index({ investigationId: 1, uploadedAt: -1 });
evidenceSchema.index({ sha256Hash: 1 });

const Evidence = mongoose.model('Evidence', evidenceSchema);

module.exports = Evidence;
