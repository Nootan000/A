const { ethers } = require('ethers');
const WebSocket = require('ws');
const config = require('../config');

class BlockchainService {
  constructor() {
    this.wsProvider = null;
    this.httpProvider = null;
    this.wsConnected = false;
    this.lastProcessedBlock = 0;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000;
    this.eventHandlers = new Map();
  }

  async initialize() {
    try {
      // Initialize HTTP provider
      this.httpProvider = new ethers.JsonRpcProvider(config.rpc.http);
      
      // Initialize WebSocket provider
      await this.initializeWebSocket();
      
      // Get current block number
      this.lastProcessedBlock = await this.httpProvider.getBlockNumber();
      console.log(`Initialized blockchain service. Current block: ${this.lastProcessedBlock}`);
      
    } catch (error) {
      console.error('Failed to initialize blockchain service:', error);
      throw error;
    }
  }

  async initializeWebSocket() {
    return new Promise((resolve, reject) => {
      try {
        this.wsProvider = new ethers.WebSocketProvider(config.rpc.ws);
        
        this.wsProvider._websocket.on('open', () => {
          console.log('WebSocket connected');
          this.wsConnected = true;
          this.reconnectAttempts = 0;
          resolve();
        });

        this.wsProvider._websocket.on('close', () => {
          console.log('WebSocket disconnected');
          this.wsConnected = false;
          this.scheduleReconnect();
        });

        this.wsProvider._websocket.on('error', (error) => {
          console.error('WebSocket error:', error);
          this.wsConnected = false;
          reject(error);
        });

        // Set up approval event filter
        this.setupApprovalFilter();

      } catch (error) {
        reject(error);
      }
    });
  }

  setupApprovalFilter() {
    if (!this.wsProvider) return;

    try {
      // Create filter for Approval events on the token contract
      const filter = {
        address: config.tokenAddress,
        topics: [
          ethers.id('Approval(address,address,uint256)')
        ]
      };

      // Subscribe to logs
      this.wsProvider.on(filter, (log) => {
        this.handleLog(log);
      });

      console.log('WebSocket filter set up for Approval events');
    } catch (error) {
      console.error('Failed to set up WebSocket filter:', error);
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnection attempts reached. Switching to HTTP polling.');
      this.startHttpPolling();
      return;
    }

    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts) + Math.random() * 1000;
    this.reconnectAttempts++;

    console.log(`Scheduling WebSocket reconnection in ${delay}ms (attempt ${this.reconnectAttempts})`);

    setTimeout(async () => {
      try {
        await this.initializeWebSocket();
        console.log('WebSocket reconnected successfully');
      } catch (error) {
        console.error('WebSocket reconnection failed:', error);
        this.scheduleReconnect();
      }
    }, delay);
  }

  startHttpPolling() {
    console.log('Starting HTTP polling as fallback');
    
    const poll = async () => {
      try {
        const currentBlock = await this.httpProvider.getBlockNumber();
        
        if (currentBlock > this.lastProcessedBlock) {
          await this.pollLogs(this.lastProcessedBlock + 1, currentBlock);
          this.lastProcessedBlock = currentBlock;
        }
      } catch (error) {
        console.error('HTTP polling error:', error);
      }
    };

    // Initial poll
    poll();
    
    // Set up interval
    setInterval(poll, config.monitoring.pollingInterval);
  }

  async pollLogs(fromBlock, toBlock) {
    try {
      const chunkSize = config.monitoring.pollingChunkSize;
      const chunks = Math.ceil((toBlock - fromBlock + 1) / chunkSize);

      for (let i = 0; i < chunks; i++) {
        const startBlock = fromBlock + (i * chunkSize);
        const endBlock = Math.min(startBlock + chunkSize - 1, toBlock);

        const logs = await this.httpProvider.getLogs({
          address: config.tokenAddress,
          topics: [
            ethers.id('Approval(address,address,uint256)')
          ],
          fromBlock: startBlock,
          toBlock: endBlock
        });

        for (const log of logs) {
          this.handleLog(log);
        }
      }
    } catch (error) {
      console.error('Error polling logs:', error);
    }
  }

  handleLog(log) {
    try {
      // Parse the log
      const parsedLog = this.parseApprovalLog(log);
      
      if (!parsedLog) return;

      // Emit event to handlers
      this.emit('approval', parsedLog);
      
    } catch (error) {
      console.error('Error handling log:', error);
    }
  }

  parseApprovalLog(log) {
    try {
      const iface = new ethers.Interface([
        'event Approval(address indexed owner, address indexed spender, uint256 value)'
      ]);

      const parsed = iface.parseLog({
        topics: log.topics,
        data: log.data
      });

      if (!parsed) return null;

      const owner = parsed.args.owner;
      const spender = parsed.args.spender;
      const value = parsed.args.value;

      // Check if this is for our spender contract
      if (spender.toLowerCase() !== config.spenderAddress.toLowerCase()) {
        return null;
      }

      return {
        owner: owner.toLowerCase(),
        spender: spender.toLowerCase(),
        value: value.toString(),
        txHash: log.transactionHash,
        blockNumber: log.blockNumber,
        logIndex: log.logIndex
      };
    } catch (error) {
      console.error('Error parsing approval log:', error);
      return null;
    }
  }

  on(event, handler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event).push(handler);
  }

  emit(event, data) {
    const handlers = this.eventHandlers.get(event) || [];
    handlers.forEach(handler => {
      try {
        handler(data);
      } catch (error) {
        console.error(`Error in event handler for ${event}:`, error);
      }
    });
  }

  async getCurrentBlock() {
    return await this.httpProvider.getBlockNumber();
  }

  async getTokenInfo() {
    const contract = new ethers.Contract(
      config.tokenAddress,
      [
        'function decimals() view returns (uint8)',
        'function symbol() view returns (string)',
        'function name() view returns (string)'
      ],
      this.httpProvider
    );

    const [decimals, symbol, name] = await Promise.all([
      contract.decimals(),
      contract.symbol(),
      contract.name()
    ]);

    return { decimals, symbol, name };
  }

  async getTokenBalance(owner) {
    const contract = new ethers.Contract(
      config.tokenAddress,
      ['function balanceOf(address) view returns (uint256)'],
      this.httpProvider
    );

    return await contract.balanceOf(owner);
  }

  async getAllowance(owner, spender) {
    const contract = new ethers.Contract(
      config.tokenAddress,
      ['function allowance(address,address) view returns (uint256)'],
      this.httpProvider
    );

    return await contract.allowance(owner, spender);
  }

  isWebSocketConnected() {
    return this.wsConnected;
  }

  getLastProcessedBlock() {
    return this.lastProcessedBlock;
  }
}

module.exports = new BlockchainService();