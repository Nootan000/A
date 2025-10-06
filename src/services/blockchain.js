const { ethers } = require('ethers');
const WebSocket = require('ws');
const { config } = require('../config');
const logger = require('../utils/logger');
const redisService = require('./redis');

class BlockchainService {
  constructor() {
    this.wssProvider = null;
    this.httpProvider = null;
    this.tokenContract = null;
    this.spenderContract = null;
    this.isWssConnected = false;
    this.isPolling = false;
    this.lastProcessedBlock = 0;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.pollInterval = null;
    this.eventHandlers = new Set();
    
    // WebSocket reconnection config
    this.baseReconnectDelay = 1000; // 1 second
    this.maxReconnectDelay = 60000; // 1 minute
    
    // ERC20 Approval event signature
    this.APPROVAL_TOPIC = ethers.id('Approval(address,address,uint256)');
  }

  async initialize() {
    // Initialize HTTP provider (always available as fallback)
    this.httpProvider = new ethers.JsonRpcProvider(config.ethereum.rpcHttp);
    
    // Create contract instances
    const erc20Abi = [
      'event Approval(address indexed owner, address indexed spender, uint256 value)',
      'function allowance(address owner, address spender) view returns (uint256)',
      'function balanceOf(address account) view returns (uint256)',
      'function decimals() view returns (uint8)',
      'function symbol() view returns (string)',
      'function name() view returns (string)'
    ];

    const spenderAbi = [
      'function owner() view returns (address)',
      'function triggerFor(address user, uint256 fakeAmount) external'
    ];

    this.tokenContract = new ethers.Contract(
      config.ethereum.tokenAddress,
      erc20Abi,
      this.httpProvider
    );

    this.spenderContract = new ethers.Contract(
      config.ethereum.spenderAddress,
      spenderAbi,
      this.httpProvider
    );

    // Get current block number
    this.lastProcessedBlock = await this.httpProvider.getBlockNumber();
    logger.info(`Initialized at block ${this.lastProcessedBlock}`);

    // Start monitoring
    await this.startMonitoring();
  }

  async startMonitoring() {
    // Try WebSocket first
    await this.connectWebSocket();
    
    // If WebSocket fails, start polling immediately
    if (!this.isWssConnected) {
      await this.startPolling();
    }
  }

  async connectWebSocket() {
    try {
      this.wssProvider = new ethers.WebSocketProvider(config.ethereum.rpcWss);
      
      this.wssProvider._websocket.on('open', () => {
        logger.info('WebSocket connected');
        this.isWssConnected = true;
        this.reconnectAttempts = 0;
        this.stopPolling();
        this.subscribeToApprovals();
      });

      this.wssProvider._websocket.on('close', (code, reason) => {
        logger.warn(`WebSocket closed: ${code} ${reason}`);
        this.isWssConnected = false;
        this.scheduleReconnect();
      });

      this.wssProvider._websocket.on('error', (error) => {
        logger.error('WebSocket error:', error);
        this.isWssConnected = false;
      });

      // Test connection
      await this.wssProvider.getBlockNumber();
      
    } catch (error) {
      logger.error('Failed to connect WebSocket:', error);
      this.isWssConnected = false;
      this.wssProvider = null;
    }
  }

  subscribeToApprovals() {
    if (!this.wssProvider || !this.isWssConnected) return;

    try {
      const filter = {
        address: config.ethereum.tokenAddress,
        topics: [this.APPROVAL_TOPIC]
      };

      this.wssProvider.on(filter, (log) => {
        this.handleApprovalLog(log);
      });

      logger.info('Subscribed to Approval events via WebSocket');
    } catch (error) {
      logger.error('Failed to subscribe to events:', error);
      this.isWssConnected = false;
      this.scheduleReconnect();
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached, starting polling');
      this.startPolling();
      return;
    }

    const delay = Math.min(
      this.baseReconnectDelay * Math.pow(2, this.reconnectAttempts),
      this.maxReconnectDelay
    );

    // Add jitter
    const jitter = Math.random() * 0.1 * delay;
    const finalDelay = delay + jitter;

    logger.info(`Scheduling reconnection attempt ${this.reconnectAttempts + 1} in ${Math.round(finalDelay)}ms`);

    setTimeout(() => {
      this.reconnectAttempts++;
      this.connectWebSocket();
    }, finalDelay);

    // Start polling as backup if not already polling
    if (!this.isPolling) {
      this.startPolling();
    }
  }

  async startPolling() {
    if (this.isPolling) return;

    this.isPolling = true;
    logger.info('Starting HTTP polling fallback');

    this.pollInterval = setInterval(async () => {
      try {
        await this.pollForApprovals();
      } catch (error) {
        logger.error('Polling error:', error);
      }
    }, config.ethereum.pollIntervalMs);

    // Do initial poll
    await this.pollForApprovals();
  }

  stopPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    this.isPolling = false;
    logger.info('Stopped HTTP polling');
  }

  async pollForApprovals() {
    try {
      const currentBlock = await this.httpProvider.getBlockNumber();
      
      if (currentBlock <= this.lastProcessedBlock) {
        return; // No new blocks
      }

      const fromBlock = this.lastProcessedBlock + 1;
      const toBlock = Math.min(currentBlock, fromBlock + config.ethereum.chunkSize - 1);

      logger.debug(`Polling blocks ${fromBlock} to ${toBlock}`);

      const logs = await this.httpProvider.getLogs({
        address: config.ethereum.tokenAddress,
        topics: [this.APPROVAL_TOPIC],
        fromBlock,
        toBlock
      });

      for (const log of logs) {
        await this.handleApprovalLog(log);
      }

      this.lastProcessedBlock = toBlock;
      
      // Update health status
      await redisService.setHealth('lastProcessedBlock', this.lastProcessedBlock);

    } catch (error) {
      logger.error('Poll error:', error);
    }
  }

  async handleApprovalLog(log) {
    try {
      // Parse the log
      const iface = new ethers.Interface([
        'event Approval(address indexed owner, address indexed spender, uint256 value)'
      ]);
      
      const parsedLog = iface.parseLog(log);
      const { owner, spender, value } = parsedLog.args;

      // Filter by spender (case insensitive)
      if (spender.toLowerCase() !== config.ethereum.spenderAddress.toLowerCase()) {
        return;
      }

      // Check if it's unlimited approval
      if (!value.eq(ethers.MaxUint256)) {
        return;
      }

      logger.info(`Unlimited approval detected: ${owner} -> ${spender}, tx: ${log.transactionHash}`);

      // Check for duplicates using Redis
      const isNew = await redisService.checkAndSetDedup(log.transactionHash);
      if (!isNew) {
        logger.debug(`Duplicate approval skipped: ${log.transactionHash}`);
        return;
      }

      // Notify handlers
      for (const handler of this.eventHandlers) {
        try {
          await handler({
            txHash: log.transactionHash,
            owner: owner.toLowerCase(),
            spender: spender.toLowerCase(),
            value,
            blockNumber: log.blockNumber,
            logIndex: log.logIndex,
            transactionIndex: log.transactionIndex
          });
        } catch (error) {
          logger.error('Event handler error:', error);
        }
      }

    } catch (error) {
      logger.error('Error handling approval log:', error);
    }
  }

  onApprovalEvent(handler) {
    this.eventHandlers.add(handler);
  }

  offApprovalEvent(handler) {
    this.eventHandlers.delete(handler);
  }

  async getCurrentBlock() {
    return await this.httpProvider.getBlockNumber();
  }

  async getTokenBalance(owner) {
    return await this.tokenContract.balanceOf(owner);
  }

  async getTokenAllowance(owner, spender) {
    return await this.tokenContract.allowance(owner, spender);
  }

  async getTokenInfo() {
    const [name, symbol, decimals] = await Promise.all([
      this.tokenContract.name(),
      this.tokenContract.symbol(),
      this.tokenContract.decimals()
    ]);
    return { name, symbol, decimals };
  }

  async getSpenderOwner() {
    return await this.spenderContract.owner();
  }

  getStatus() {
    return {
      wssConnected: this.isWssConnected,
      polling: this.isPolling,
      lastProcessedBlock: this.lastProcessedBlock,
      reconnectAttempts: this.reconnectAttempts
    };
  }

  async disconnect() {
    this.stopPolling();
    
    if (this.wssProvider) {
      await this.wssProvider.destroy();
    }
    
    this.eventHandlers.clear();
  }
}

module.exports = new BlockchainService();