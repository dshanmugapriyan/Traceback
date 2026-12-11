const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    resourceType: {
      type: String,
      required: true,
      enum: ['User', 'Investigation', 'Evidence', 'Log', 'Analysis', 'Report', 'System'],
    },
    resourceId: {
      type: String,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: false,
  }
);

// Enforce append-only semantics at the schema level
function blockModification(next) {
  next(new Error('AuditLog records are append-only and cannot be modified or deleted.'));
}

auditLogSchema.pre('updateOne', blockModification);
auditLogSchema.pre('updateMany', blockModification);
auditLogSchema.pre('findOneAndUpdate', blockModification);
auditLogSchema.pre('findOneAndDelete', blockModification);
auditLogSchema.pre('deleteOne', blockModification);
auditLogSchema.pre('deleteMany', blockModification);

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

module.exports = AuditLog;
