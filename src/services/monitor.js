import { ethers } from 'ethers';
import { Detection } from '../models/Detection.js';
import { blockchainService } from './blockchain.js';
import { redisService } from './redis.js';
import { telegramService } from './telegram.js';
import { webhookService } from './webhook.js';
import config from '../config/index.js';

class MonitorService {
  constructor() {
    this.isRunning = false;
    this.wssListener = null;
    this.pollerInterval = null;
    this.confirmationInterval = null;
    this.lastProcessedBlock = 0;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.stats = {
      detections: 0,
      confirmed: 0,
      processed: 0,
    };
  }

  async start() {
    if (this.isRunning) {
      console.log('⚠️  Monitor already running');
      return;
    }

    this.isRunning = true;
    console.log('🚀 Starting approval monitor...');

    // Set starting block
    if (config.startBlock) {
      this.lastProcessedBlock = config.startBlock;
    } else {
      this.lastProcessedBlock = await blockchainService.getCurrentBlock();
    }

    console.log(`📍 Starting from block ${this.lastProcessedBlock}`);

    // Start WebSocket listener
    await this.startWebSocketListener();

    // Start confirmation checker
    this.startConfirmationChecker();

    // If WSS fails, HTTP poller will be started automatically
    console.log('✅ Monitor started successfully');
  }

  /**
   * Start WebSocket listener for real-time events
   */
  async startWebSocketListener() {
    try {
      if (!blockchainService.isWssConnected) {
        console.log('⚠️  WebSocket not connected, starting HTTP poller instead');
        this.startHttpPoller();
        return;
      }

      const provider = blockchainService.wssProvider;
      const tokenAddress = config.tokenAddress;

      // Create filter for Approval events
      const filter = {
        address: tokenAddress,
        topics: [
          ethers.id('Approval(address,address,uint256)')
        ]
      };

      console.log('👂 Listening for Approval events via WebSocket...');

      // Listen to events
      provider.on(filter, async (log) => {
        await this.handleLog(log);
      });

      // Monitor WebSocket connection
      this.monitorWebSocketConnection();

      this.reconnectAttempts = 0; // Reset on successful connection
    } catch (error) {
      console.error('❌ Failed to start WebSocket listener:', error.message);
      this.startHttpPoller();
    }
  }

  /**
   * Monitor WebSocket connection and reconnect if needed
   */
  monitorWebSocketConnection() {
    const checkInterval = setInterval(async () => {
      if (!this.isRunning) {
        clearInterval(checkInterval);
        return;
      }

      if (!blockchainService.isWssConnected) {
        console.log('⚠️  WebSocket disconnected, attempting to reconnect...');
        clearInterval(checkInterval);
        await this.handleWebSocketDisconnection();
      }
    }, 5000);
  }

  /**
   * Handle WebSocket disconnection with exponential backoff
   */
  async handleWebSocketDisconnection() {
    this.reconnectAttempts++;

    if (this.reconnectAttempts > this.maxReconnectAttempts) {
      console.log('❌ Max reconnection attempts reached, switching to HTTP polling');
      this.startHttpPoller();
      await telegramService.sendErrorAlert('WebSocket connection lost, switched to HTTP polling');
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 60000);
    const jitter = Math.random() * 1000;
    const totalDelay = delay + jitter;

    console.log(`⏳ Reconnecting in ${Math.round(totalDelay / 1000)}s (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    await new Promise(resolve => setTimeout(resolve, totalDelay));

    const reconnected = await blockchainService.reconnectWSS();
    if (reconnected) {
      console.log('✅ WebSocket reconnected successfully');
      this.reconnectAttempts = 0;
      await this.startWebSocketListener();
    } else {
      await this.handleWebSocketDisconnection();
    }
  }

  /**
   * Start HTTP polling as fallback
   */
  startHttpPoller() {
    if (this.pollerInterval) {
      console.log('⚠️  HTTP poller already running');
      return;
    }

    console.log('🔄 Starting HTTP polling...');

    this.pollerInterval = setInterval(async () => {
      await this.pollLogs();
    }, config.pollInterval);

    // Run immediately
    this.pollLogs();
  }

  /**
   * Stop HTTP poller
   */
  stopHttpPoller() {
    if (this.pollerInterval) {
      clearInterval(this.pollerInterval);
      this.pollerInterval = null;
      console.log('⏹️  HTTP poller stopped');
    }
  }

  /**
   * Poll for logs using eth_getLogs
   */
  async pollLogs() {
    try {
      const currentBlock = await blockchainService.getCurrentBlock();
      
      if (this.lastProcessedBlock >= currentBlock) {
        return; // No new blocks
      }

      const fromBlock = this.lastProcessedBlock + 1;
      let toBlock = Math.min(fromBlock + config.pollChunkSize - 1, currentBlock);

      console.log(`🔍 Polling blocks ${fromBlock} to ${toBlock}...`);

      const logs = await blockchainService.getLogs(fromBlock, toBlock);

      console.log(`📦 Found ${logs.length} Approval events`);

      for (const log of logs) {
        await this.handleLog(log);
      }

      this.lastProcessedBlock = toBlock;
    } catch (error) {
      console.error('❌ Error polling logs:', error.message);
    }
  }

  /**
   * Unified log handler (for both WSS and HTTP polling)
   */
  async handleLog(log) {
    try {
      // Parse the log
      const parsed = blockchainService.parseApprovalLog(log);
      if (!parsed) {
        return;
      }

      const { owner, spender, value, txHash, blockNumber } = parsed;

      // Filter by spender address
      if (spender.toLowerCase() !== config.spenderAddress.toLowerCase()) {
        return;
      }

      // Check if unlimited approval
      const isUnlimited = blockchainService.isUnlimitedApproval(value);
      if (!isUnlimited) {
        return; // Only interested in unlimited approvals
      }

      console.log(`🎯 Unlimited approval detected! Tx: ${txHash}, Owner: ${owner}`);

      // Deduplicate using Redis
      const dedupeKey = `approval:${txHash}`;
      const isNew = await redisService.setNX(dedupeKey);

      if (!isNew) {
        console.log(`⏭️  Already processed: ${txHash}`);
        return;
      }

      // Get owner's balance
      const balance = await blockchainService.getBalance(owner);
      const willCover = value >= balance;

      // Store initial detection in DB
      const detection = new Detection({
        txHash,
        owner,
        spender,
        token: config.tokenAddress,
        value: value.toString(),
        decimals: config.tokenDecimals,
        blockNumber,
        detectedAt: new Date(),
        balance: balance.toString(),
        unlimited: true,
        willCover,
        isConfirmed: false,
        notified: false,
      });

      await detection.save();
      this.stats.detections++;

      console.log(`💾 Detection saved: ${txHash} (pending confirmation)`);
    } catch (error) {
      console.error('❌ Error handling log:', error.message);
    }
  }

  /**
   * Start confirmation checker
   */
  startConfirmationChecker() {
    console.log('⏰ Starting confirmation checker...');

    this.confirmationInterval = setInterval(async () => {
      await this.checkPendingConfirmations();
    }, 15000); // Check every 15 seconds

    // Run immediately
    this.checkPendingConfirmations();
  }

  /**
   * Check pending detections for confirmations
   */
  async checkPendingConfirmations() {
    try {
      // Get all unconfirmed detections
      const pendingDetections = await Detection.find({
        isConfirmed: false,
      }).limit(100);

      if (pendingDetections.length === 0) {
        return;
      }

      const currentBlock = await blockchainService.getCurrentBlock();

      for (const detection of pendingDetections) {
        const confirmedBlock = detection.blockNumber + config.confirmations;

        if (currentBlock >= confirmedBlock) {
          // Mark as confirmed
          detection.isConfirmed = true;
          detection.confirmedAt = new Date();
          await detection.save();

          console.log(`✅ Detection confirmed: ${detection.txHash} (block ${detection.blockNumber})`);

          // Send notifications
          await this.sendNotifications(detection);

          this.stats.confirmed++;
        }
      }
    } catch (error) {
      console.error('❌ Error checking confirmations:', error.message);
    }
  }

  /**
   * Send notifications for confirmed detection
   */
  async sendNotifications(detection) {
    try {
      // Send Telegram notification
      const telegramSent = await telegramService.sendDetectionNotification({
        txHash: detection.txHash,
        owner: detection.owner,
        spender: detection.spender,
        value: BigInt(detection.value),
        balance: detection.balance ? BigInt(detection.balance) : null,
        blockNumber: detection.blockNumber,
        detectedAt: detection.detectedAt,
        confirmedAt: detection.confirmedAt,
        unlimited: detection.unlimited,
        willCover: detection.willCover,
        decimals: detection.decimals,
      });

      // Send webhook notification
      const webhookSent = await webhookService.sendNotification({
        txHash: detection.txHash,
        owner: detection.owner,
        spender: detection.spender,
        token: detection.token,
        value: BigInt(detection.value),
        balance: detection.balance ? BigInt(detection.balance) : null,
        blockNumber: detection.blockNumber,
        detectedAt: detection.detectedAt,
        confirmedAt: detection.confirmedAt,
        unlimited: detection.unlimited,
        willCover: detection.willCover,
        decimals: detection.decimals,
      });

      // Mark as notified
      detection.notified = telegramSent || webhookSent;
      await detection.save();
    } catch (error) {
      console.error('❌ Error sending notifications:', error.message);
    }
  }

  /**
   * Get monitor stats
   */
  getStats() {
    return {
      ...this.stats,
      isRunning: this.isRunning,
      isWssConnected: blockchainService.isWssConnected,
      isPolling: this.pollerInterval !== null,
      lastProcessedBlock: this.lastProcessedBlock,
      currentBlock: blockchainService.currentBlock,
    };
  }

  async stop() {
    console.log('⏹️  Stopping monitor...');
    this.isRunning = false;

    if (this.pollerInterval) {
      clearInterval(this.pollerInterval);
      this.pollerInterval = null;
    }

    if (this.confirmationInterval) {
      clearInterval(this.confirmationInterval);
      this.confirmationInterval = null;
    }

    console.log('✅ Monitor stopped');
  }
}

export const monitorService = new MonitorService();
