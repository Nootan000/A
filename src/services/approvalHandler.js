const { ethers } = require('ethers');
const { config } = require('../config');
const logger = require('../utils/logger');
const databaseService = require('./database');
const telegramService = require('./telegram');
const webhookService = require('./webhook');
const blockchainService = require('./blockchain');

class ApprovalHandler {
  constructor() {
    this.pendingConfirmations = new Map();
  }

  async initialize() {
    // Listen for approval events from blockchain service
    blockchainService.onApprovalEvent(this.handleApprovalEvent.bind(this));
    
    // Start confirmation checker
    setInterval(() => {
      this.checkPendingConfirmations();
    }, 30000); // Check every 30 seconds
  }

  async handleApprovalEvent(event) {
    try {
      const { txHash, owner, spender, value, blockNumber } = event;

      logger.info(`Processing unlimited approval: ${txHash}`);

      // Create initial approval record
      const approval = {
        txHash,
        owner,
        spender,
        valueRaw: value.toString(),
        valueHuman: ethers.formatUnits(value, config.ethereum.tokenDecimals),
        unlimitedFlag: true,
        blockNumber,
        detectedAt: new Date(),
        confirmedAt: null,
        processed: false
      };

      // Insert into database
      const insertedId = await databaseService.insertApproval(approval);
      if (!insertedId) {
        logger.warn(`Approval already exists in database: ${txHash}`);
        return;
      }

      // Add to pending confirmations
      this.pendingConfirmations.set(txHash, {
        ...approval,
        requiredBlock: blockNumber + config.ethereum.confirmations
      });

      logger.info(`Approval ${txHash} pending confirmation (${config.ethereum.confirmations} blocks)`);

    } catch (error) {
      logger.error('Error handling approval event:', error);
    }
  }

  async checkPendingConfirmations() {
    if (this.pendingConfirmations.size === 0) return;

    try {
      const currentBlock = await blockchainService.getCurrentBlock();

      for (const [txHash, approval] of this.pendingConfirmations) {
        if (currentBlock >= approval.requiredBlock) {
          await this.confirmApproval(txHash, approval);
          this.pendingConfirmations.delete(txHash);
        }
      }
    } catch (error) {
      logger.error('Error checking pending confirmations:', error);
    }
  }

  async confirmApproval(txHash, approval) {
    try {
      logger.info(`Confirming approval: ${txHash}`);

      // Get current balance and allowance
      const [balance, allowance] = await Promise.all([
        blockchainService.getTokenBalance(approval.owner),
        blockchainService.getTokenAllowance(approval.owner, approval.spender)
      ]);

      const balanceHuman = ethers.formatUnits(balance, config.ethereum.tokenDecimals);
      const allowanceHuman = ethers.formatUnits(allowance, config.ethereum.tokenDecimals);
      const willCover = balance.lte(allowance);

      const balanceData = {
        balanceRaw: balance.toString(),
        balanceHuman,
        allowanceRaw: allowance.toString(),
        allowanceHuman,
        willCover
      };

      // Update database with confirmation
      const confirmedAt = new Date();
      await databaseService.updateApprovalConfirmed(txHash, confirmedAt, balanceData);

      // Prepare notification data
      const notificationApproval = {
        ...approval,
        ...balanceData,
        confirmedAt
      };

      // Send notifications
      await Promise.allSettled([
        this.sendTelegramNotification(notificationApproval),
        this.sendWebhookNotification(notificationApproval)
      ]);

      logger.info(`Approval confirmed and notifications sent: ${txHash}`);

    } catch (error) {
      logger.error(`Error confirming approval ${txHash}:`, error);
    }
  }

  async sendTelegramNotification(approval) {
    try {
      await telegramService.sendApprovalNotification(approval);
    } catch (error) {
      logger.error('Failed to send Telegram notification:', error);
    }
  }

  async sendWebhookNotification(approval) {
    try {
      await webhookService.sendApprovalWebhook(approval);
    } catch (error) {
      logger.error('Failed to send webhook notification:', error);
    }
  }

  async reprocessApproval(txHash) {
    try {
      const approval = await databaseService.getApprovalByTxHash(txHash);
      if (!approval) {
        throw new Error(`Approval not found: ${txHash}`);
      }

      if (!approval.confirmedAt) {
        throw new Error(`Approval not yet confirmed: ${txHash}`);
      }

      // Re-send notifications
      await Promise.allSettled([
        this.sendTelegramNotification(approval),
        this.sendWebhookNotification(approval)
      ]);

      logger.info(`Approval reprocessed: ${txHash}`);
      return true;
    } catch (error) {
      logger.error(`Error reprocessing approval ${txHash}:`, error);
      throw error;
    }
  }

  async markProcessed(txHash) {
    try {
      await databaseService.markProcessed(txHash);
      logger.info(`Approval marked as processed: ${txHash}`);
      return true;
    } catch (error) {
      logger.error(`Error marking approval as processed ${txHash}:`, error);
      throw error;
    }
  }

  getPendingCount() {
    return this.pendingConfirmations.size;
  }

  getPendingApprovals() {
    return Array.from(this.pendingConfirmations.values());
  }
}

module.exports = new ApprovalHandler();