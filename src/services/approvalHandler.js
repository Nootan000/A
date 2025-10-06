const { ethers } = require('ethers');
const config = require('../config');
const redisClient = require('../database/redis');
const Approval = require('../models/Approval');
const blockchainService = require('./blockchain');
const notificationService = require('./notification');

class ApprovalHandler {
  constructor() {
    this.tokenInfo = null;
    this.confirmationQueue = new Map();
  }

  async initialize() {
    try {
      // Get token information
      this.tokenInfo = await blockchainService.getTokenInfo();
      console.log(`Token info loaded: ${this.tokenInfo.name} (${this.tokenInfo.symbol}) - ${this.tokenInfo.decimals} decimals`);
      
      // Set up blockchain event listener
      blockchainService.on('approval', (approvalData) => {
        this.handleApproval(approvalData);
      });

      // Start confirmation checker
      this.startConfirmationChecker();
      
    } catch (error) {
      console.error('Failed to initialize approval handler:', error);
      throw error;
    }
  }

  async handleApproval(approvalData) {
    try {
      const { owner, spender, value, txHash, blockNumber } = approvalData;

      // Check if this is an unlimited approval
      const isUnlimited = ethers.getBigInt(value) === ethers.MaxUint256;
      
      if (!isUnlimited) {
        console.log(`Non-unlimited approval detected: ${value} for ${owner}`);
        return;
      }

      console.log(`Unlimited approval detected: ${txHash} for ${owner}`);

      // Check for deduplication
      const isNew = await redisClient.setDedupKey(txHash);
      if (!isNew) {
        console.log(`Duplicate approval detected: ${txHash}`);
        return;
      }

      // Get current block number
      const currentBlock = await blockchainService.getCurrentBlock();
      
      // Check if we need to wait for confirmations
      if (blockNumber + config.confirmations > currentBlock) {
        console.log(`Approval needs confirmations: ${txHash} (block ${blockNumber}, current ${currentBlock})`);
        this.addToConfirmationQueue(approvalData);
        return;
      }

      // Process immediately if already confirmed
      await this.processConfirmedApproval(approvalData);

    } catch (error) {
      console.error('Error handling approval:', error);
    }
  }

  addToConfirmationQueue(approvalData) {
    const { txHash, blockNumber } = approvalData;
    const requiredBlock = blockNumber + config.confirmations;
    
    this.confirmationQueue.set(txHash, {
      ...approvalData,
      requiredBlock
    });

    console.log(`Added to confirmation queue: ${txHash} (waiting for block ${requiredBlock})`);
  }

  startConfirmationChecker() {
    setInterval(async () => {
      try {
        const currentBlock = await blockchainService.getCurrentBlock();
        const readyForConfirmation = [];

        for (const [txHash, data] of this.confirmationQueue) {
          if (currentBlock >= data.requiredBlock) {
            readyForConfirmation.push({ txHash, data });
          }
        }

        for (const { txHash, data } of readyForConfirmation) {
          this.confirmationQueue.delete(txHash);
          await this.processConfirmedApproval(data);
        }

      } catch (error) {
        console.error('Error in confirmation checker:', error);
      }
    }, 10000); // Check every 10 seconds
  }

  async processConfirmedApproval(approvalData) {
    try {
      const { owner, spender, value, txHash, blockNumber } = approvalData;
      const currentBlock = await blockchainService.getCurrentBlock();

      // Get token balance and allowance
      const [balance, allowance] = await Promise.all([
        blockchainService.getTokenBalance(owner),
        blockchainService.getAllowance(owner, spender)
      ]);

      // Calculate human-readable values
      const balanceHuman = ethers.formatUnits(balance, this.tokenInfo.decimals);
      const allowanceHuman = ethers.formatUnits(allowance, this.tokenInfo.decimals);
      const valueHuman = ethers.formatUnits(value, this.tokenInfo.decimals);

      // Check if allowance will cover balance
      const willCover = allowance >= balance;

      // Create explorer link
      const explorerLink = `https://etherscan.io/tx/${txHash}`;

      // Create approval record
      const approval = new Approval({
        txHash,
        owner,
        spender,
        value: value.toString(),
        decimals: this.tokenInfo.decimals,
        blockNumber,
        unlimited: true,
        willCover,
        balance: {
          raw: balance.toString(),
          human: balanceHuman
        },
        allowance: {
          raw: allowance.toString(),
          human: allowanceHuman
        },
        confirmedAt: new Date(),
        explorerLink
      });

      await approval.save();
      console.log(`Approval confirmed and saved: ${txHash}`);

      // Send notifications
      await this.sendNotifications(approval);

    } catch (error) {
      console.error('Error processing confirmed approval:', error);
    }
  }

  async sendNotifications(approval) {
    try {
      const notificationData = {
        txHash: approval.txHash,
        owner: approval.owner,
        spender: approval.spender,
        value_raw: approval.value,
        human_value: approval.allowance.human,
        balance_raw: approval.balance.raw,
        balance_human: approval.balance.human,
        allowance_raw: approval.allowance.raw,
        allowance_human: approval.allowance.human,
        unlimited_flag: approval.unlimited,
        willCover: approval.willCover,
        blockNumber: approval.blockNumber,
        detectedAt: approval.detectedAt,
        confirmedAt: approval.confirmedAt,
        explorer_link: approval.explorerLink
      };

      // Send Telegram notification
      await notificationService.sendTelegramNotification(notificationData);

      // Send webhook notification
      await notificationService.sendWebhookNotification(notificationData);

    } catch (error) {
      console.error('Error sending notifications:', error);
    }
  }

  async getApprovals(filters = {}) {
    try {
      const query = {};
      
      if (filters.status === 'pending') {
        query.confirmedAt = { $exists: false };
      } else if (filters.status === 'confirmed') {
        query.confirmedAt = { $exists: true };
      }
      
      if (filters.processed !== undefined) {
        query.processed = filters.processed;
      }

      const approvals = await Approval.find(query)
        .sort({ detectedAt: -1 })
        .limit(filters.limit || 100);

      return approvals;
    } catch (error) {
      console.error('Error fetching approvals:', error);
      throw error;
    }
  }

  async markProcessed(txHash) {
    try {
      const approval = await Approval.findOneAndUpdate(
        { txHash },
        { processed: true },
        { new: true }
      );

      if (!approval) {
        throw new Error('Approval not found');
      }

      console.log(`Approval marked as processed: ${txHash}`);
      return approval;
    } catch (error) {
      console.error('Error marking approval as processed:', error);
      throw error;
    }
  }

  async getStats() {
    try {
      const stats = await Approval.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            pending: {
              $sum: {
                $cond: [{ $eq: ['$confirmedAt', null] }, 1, 0]
              }
            },
            confirmed: {
              $sum: {
                $cond: [{ $ne: ['$confirmedAt', null] }, 1, 0]
              }
            },
            processed: {
              $sum: {
                $cond: ['$processed', 1, 0]
              }
            }
          }
        }
      ]);

      return stats[0] || { total: 0, pending: 0, confirmed: 0, processed: 0 };
    } catch (error) {
      console.error('Error getting stats:', error);
      throw error;
    }
  }
}

module.exports = new ApprovalHandler();