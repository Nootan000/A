const mongoose = require('mongoose');

const approvalSchema = new mongoose.Schema({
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
    required: true,
    default: Date.now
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
  // Additional metadata
  explorerLink: String,
  retryCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
approvalSchema.index({ owner: 1, processed: 1 });
approvalSchema.index({ confirmedAt: 1, processed: 1 });
approvalSchema.index({ blockNumber: 1, detectedAt: 1 });

module.exports = mongoose.model('Approval', approvalSchema);