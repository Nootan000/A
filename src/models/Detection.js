import mongoose from 'mongoose';

const detectionSchema = new mongoose.Schema({
  txHash: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  owner: {
    type: String,
    required: true,
    index: true,
  },
  spender: {
    type: String,
    required: true,
  },
  token: {
    type: String,
    required: true,
  },
  value: {
    type: String, // Store as string to handle BigInt
    required: true,
  },
  decimals: {
    type: Number,
    required: true,
  },
  blockNumber: {
    type: Number,
    required: true,
    index: true,
  },
  detectedAt: {
    type: Date,
    required: true,
    default: Date.now,
  },
  confirmedAt: {
    type: Date,
    default: null,
  },
  isConfirmed: {
    type: Boolean,
    default: false,
    index: true,
  },
  processed: {
    type: Boolean,
    default: false,
    index: true,
  },
  processedAt: {
    type: Date,
    default: null,
  },
  processingTxHash: {
    type: String,
    default: null,
  },
  // Additional metadata
  balance: {
    type: String, // Owner's token balance at detection time
    default: null,
  },
  unlimited: {
    type: Boolean,
    default: false,
  },
  willCover: {
    type: Boolean, // true if allowance >= balance
    default: false,
  },
  notified: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Indexes for common queries
detectionSchema.index({ isConfirmed: 1, processed: 1 });
detectionSchema.index({ detectedAt: -1 });

export const Detection = mongoose.model('Detection', detectionSchema);
