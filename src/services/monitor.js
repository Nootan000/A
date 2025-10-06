const ApprovalDetection = require('../models/ApprovalDetection');
const BlockchainService = require('./blockchain');
const RedisService = require('./redis');
const NotificationService = require('./notification');
const config = require('../config');

class MonitorService {
  constructor() {
    this.blockchain = new BlockchainService();
    this.redis = new RedisService();
    this.notification = new NotificationService();
    this.isRunning = false;
    this.pollingInterval = null;
    this.healthCheckInterval = null;
  }

  async initialize() {
    try {
      // Initialize services
      const blockchainInit = await this.blockchain.initialize();
      const redisInit = await this.redis.initialize();

      if (!blockchainInit || !redisInit) {
        throw new Error('Failed to initialize required services');
      }

      // Start monitoring
      await this.startMonitoring();
      
      // Start health checks
      this.startHealthChecks();

      console.log('Monitor service initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize monitor service:', error);
      return false;
    }
  }

  async startMonitoring() {
    if (this.isRunning) {
      console.log('Monitoring already running');
      return;
    }

    this.isRunning = true;
    console.log('Starting approval monitoring...');

    // Subscribe to WebSocket events
    await this.blockchain.subscribeToApprovalEvents((event) => {
      this.handleApprovalEvent(event);
    });

    // Start HTTP polling as fallback
    this.startPolling();
  }

  startPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
    }

    this.pollingInterval = setInterval(async () => {
      try {
        await this.pollForEvents();
      } catch (error) {
        console.error('Error during polling:', error);
      }
    }, config.monitoring.pollInterval);
  }

  async pollForEvents() {
    try {
      const lastProcessedBlock = await this.redis.getLastProcessedBlock();
      const currentBlock = await this.blockchain.getCurrentBlockNumber();
      
      if (currentBlock <= lastProcessedBlock) {
        return;
      }

      const fromBlock = lastProcessedBlock + 1;
      const toBlock = Math.min(fromBlock + config.monitoring.maxPollChunkSize - 1, currentBlock);

      console.log(`Polling blocks ${fromBlock} to ${toBlock}`);

      const eventCount = await this.blockchain.pollApprovalEvents((event) => {
        this.handleApprovalEvent(event);
      }, fromBlock, toBlock);

      if (eventCount > 0) {
        console.log(`Processed ${eventCount} events from blocks ${fromBlock}-${toBlock}`);
      }

      await this.redis.setLastProcessedBlock(toBlock);
    } catch (error) {
      console.error('Error polling for events:', error);
    }
  }

  async handleApprovalEvent(event) {
    try {
      const { owner, spender, value, txHash, blockNumber } = event;

      // Filter by spender address
      if (spender !== config.spenderAddress.toLowerCase()) {
        return;
      }

      // Check if unlimited approval
      const isUnlimited = this.blockchain.isUnlimitedApproval(value);
      if (!isUnlimited) {
        return;
      }

      // Check for duplicates
      const isDuplicate = await this.redis.isDuplicate(txHash);
      if (isDuplicate) {
        console.log(`Duplicate approval detected: ${txHash}`);
        return;
      }

      console.log(`Unlimited approval detected: ${txHash}`);

      // Get additional data
      const [balance, allowance, tokenDecimals] = await Promise.all([
        this.blockchain.getTokenBalance(owner),
        this.blockchain.getTokenAllowance(owner, spender),
        Promise.resolve(this.blockchain.tokenDecimals)
      ]);

      const willCover = BigInt(allowance.raw) >= BigInt(balance.raw);

      // Create detection record
      const detection = new ApprovalDetection({
        txHash,
        owner,
        spender,
        value,
        decimals: tokenDecimals,
        blockNumber,
        unlimited: true,
        willCover,
        balance,
        allowance
      });

      await detection.save();

      // Increment counters
      await this.redis.incrementCounter('detections_total');
      await this.redis.incrementCounter('detections_pending');

      // Check if confirmed
      const isConfirmed = await this.blockchain.isConfirmed(blockNumber);
      if (isConfirmed) {
        await this.handleConfirmedDetection(detection);
      } else {
        console.log(`Approval pending confirmation: ${txHash}`);
        // Schedule re-check
        setTimeout(() => this.checkConfirmation(detection), 30000);
      }

    } catch (error) {
      console.error('Error handling approval event:', error);
    }
  }

  async checkConfirmation(detection) {
    try {
      const isConfirmed = await this.blockchain.isConfirmed(detection.blockNumber);
      if (isConfirmed && !detection.confirmedAt) {
        await this.handleConfirmedDetection(detection);
      } else if (!isConfirmed) {
        // Schedule another check
        setTimeout(() => this.checkConfirmation(detection), 30000);
      }
    } catch (error) {
      console.error('Error checking confirmation:', error);
    }
  }

  async handleConfirmedDetection(detection) {
    try {
      detection.confirmedAt = new Date();
      await detection.save();

      // Update counters
      await this.redis.incrementCounter('detections_confirmed');
      await this.redis.incrementCounter('detections_pending', -1);

      console.log(`Approval confirmed: ${detection.txHash}`);

      // Send notifications
      const notificationResults = await this.notification.sendNotification(detection);
      
      // Update notification status
      detection.telegramSent = notificationResults.telegram;
      detection.webhookSent = notificationResults.webhook;
      await detection.save();

    } catch (error) {
      console.error('Error handling confirmed detection:', error);
    }
  }

  startHealthChecks() {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    this.healthCheckInterval = setInterval(async () => {
      try {
        await this.updateHealthStatus();
      } catch (error) {
        console.error('Error updating health status:', error);
      }
    }, config.monitoring.healthCheckInterval);
  }

  async updateHealthStatus() {
    try {
      const currentBlock = await this.blockchain.getCurrentBlockNumber();
      const lastProcessedBlock = await this.redis.getLastProcessedBlock();
      
      const pendingCount = await ApprovalDetection.countDocuments({
        confirmedAt: { $exists: false },
        processed: false
      });

      const confirmedCount = await ApprovalDetection.countDocuments({
        confirmedAt: { $exists: true },
        processed: false
      });

      const processedCount = await ApprovalDetection.countDocuments({
        processed: true
      });

      const healthStatus = {
        timestamp: new Date().toISOString(),
        blockchain: {
          connected: this.blockchain.isConnected,
          currentBlock,
          lastProcessedBlock,
          wsConnected: this.blockchain.wsProvider ? this.blockchain.isConnected : false
        },
        redis: {
          connected: this.redis.isConnected
        },
        detections: {
          pending: pendingCount,
          confirmed: confirmedCount,
          processed: processedCount,
          total: pendingCount + confirmedCount + processedCount
        }
      };

      await this.redis.setHealthStatus(healthStatus);
    } catch (error) {
      console.error('Error updating health status:', error);
    }
  }

  async getHealthStatus() {
    try {
      const status = await this.redis.getHealthStatus();
      if (status) {
        return status;
      }

      // Fallback if no cached status
      return {
        timestamp: new Date().toISOString(),
        blockchain: {
          connected: this.blockchain.isConnected,
          currentBlock: this.blockchain.lastBlockNumber,
          lastProcessedBlock: await this.redis.getLastProcessedBlock(),
          wsConnected: false
        },
        redis: {
          connected: this.redis.isConnected
        },
        detections: {
          pending: 0,
          confirmed: 0,
          processed: 0,
          total: 0
        }
      };
    } catch (error) {
      console.error('Error getting health status:', error);
      return {
        timestamp: new Date().toISOString(),
        error: error.message
      };
    }
  }

  async stop() {
    this.isRunning = false;
    
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }

    await this.blockchain.destroy();
    await this.redis.destroy();
  }
}

module.exports = MonitorService;