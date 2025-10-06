const mongoose = require('mongoose');

const approvalDetectionSchema = new mongoose.Schema({
  txHash: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  owner: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },
  spender: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },
  value: {
    type: String,
    required: true
  },
  decimals: {
    type: Number,
    required: true
  },
  blockNumber: {
    type: Number,
    required: true,
    index: true
  },
  detectedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  confirmedAt: {
    type: Date,
    index: true
  },
  processed: {
    type: Boolean,
    default: false,
    index: true
  },
  // Computed fields
  unlimited: {
    type: Boolean,
    required: true
  },
  willCover: {
    type: Boolean,
    default: false
  },
  balance: {
    raw: String,
    human: String
  },
  allowance: {
    raw: String,
    human: String
  },
  // Notification tracking
  telegramSent: {
    type: Boolean,
    default: false
  },
  webhookSent: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes for performance
approvalDetectionSchema.index({ owner: 1, processed: 1 });
approvalDetectionSchema.index({ confirmedAt: 1, processed: 1 });
approvalDetectionSchema.index({ unlimited: 1, processed: 1 });

module.exports = mongoose.model('ApprovalDetection', approvalDetectionSchema);