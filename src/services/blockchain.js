const { ethers } = require('ethers');
const config = require('../config');

class BlockchainService {
  constructor() {
    this.provider = null;
    this.wsProvider = null;
    this.tokenContract = null;
    this.spenderContract = null;
    this.isConnected = false;
    this.lastBlockNumber = 0;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = config.monitoring.wssMaxReconnectAttempts;
  }

  async initialize() {
    try {
      // Initialize HTTP provider
      this.provider = new ethers.JsonRpcProvider(config.rpc.http);
      
      // Initialize WebSocket provider
      if (config.rpc.ws) {
        this.wsProvider = new ethers.WebSocketProvider(config.rpc.ws);
        this.setupWebSocketHandlers();
      }

      // Initialize token contract (ERC-20)
      this.tokenContract = new ethers.Contract(
        config.tokenAddress,
        [
          'function decimals() view returns (uint8)',
          'function balanceOf(address) view returns (uint256)',
          'function allowance(address,address) view returns (uint256)',
          'event Approval(address indexed owner, address indexed spender, uint256 value)'
        ],
        this.provider
      );

      // Initialize spender contract
      this.spenderContract = new ethers.Contract(
        config.spenderAddress,
        [
          'function owner() view returns (address)',
          'function triggerFor(address,uint256) external'
        ],
        this.provider
      );

      // Get token decimals
      this.tokenDecimals = await this.tokenContract.decimals();
      
      this.isConnected = true;
      console.log('Blockchain service initialized successfully');
      
      return true;
    } catch (error) {
      console.error('Failed to initialize blockchain service:', error);
      return false;
    }
  }

  setupWebSocketHandlers() {
    if (!this.wsProvider) return;

    this.wsProvider.on('connect', () => {
      console.log('WebSocket connected');
      this.isConnected = true;
      this.reconnectAttempts = 0;
    });

    this.wsProvider.on('disconnect', () => {
      console.log('WebSocket disconnected');
      this.isConnected = false;
      this.handleReconnect();
    });

    this.wsProvider.on('error', (error) => {
      console.error('WebSocket error:', error);
      this.isConnected = false;
      this.handleReconnect();
    });
  }

  async handleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached, falling back to HTTP polling');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(
      config.monitoring.wssReconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      30000
    ) + Math.random() * 1000; // Add jitter

    console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`);
    
    setTimeout(async () => {
      try {
        await this.wsProvider.destroy();
        this.wsProvider = new ethers.WebSocketProvider(config.rpc.ws);
        this.setupWebSocketHandlers();
        await this.subscribeToApprovalEvents();
      } catch (error) {
        console.error('Reconnection failed:', error);
        this.handleReconnect();
      }
    }, delay);
  }

  async subscribeToApprovalEvents(callback) {
    if (!this.wsProvider) {
      console.log('WebSocket not available, using HTTP polling');
      return;
    }

    try {
      const filter = this.tokenContract.filters.Approval();
      
      this.wsProvider.on(filter, async (log) => {
        try {
          const parsedLog = this.tokenContract.interface.parseLog(log);
          const { owner, spender, value } = parsedLog.args;
          
          await callback({
            owner: owner.toLowerCase(),
            spender: spender.toLowerCase(),
            value: value.toString(),
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
            log
          });
        } catch (error) {
          console.error('Error processing WebSocket log:', error);
        }
      });

      console.log('Subscribed to approval events via WebSocket');
    } catch (error) {
      console.error('Failed to subscribe to approval events:', error);
    }
  }

  async pollApprovalEvents(callback, fromBlock, toBlock) {
    try {
      const filter = this.tokenContract.filters.Approval();
      const logs = await this.provider.getLogs({
        ...filter,
        fromBlock: fromBlock || 'latest',
        toBlock: toBlock || 'latest'
      });

      for (const log of logs) {
        try {
          const parsedLog = this.tokenContract.interface.parseLog(log);
          const { owner, spender, value } = parsedLog.args;
          
          await callback({
            owner: owner.toLowerCase(),
            spender: spender.toLowerCase(),
            value: value.toString(),
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
            log
          });
        } catch (error) {
          console.error('Error processing polled log:', error);
        }
      }

      return logs.length;
    } catch (error) {
      console.error('Error polling approval events:', error);
      return 0;
    }
  }

  async getCurrentBlockNumber() {
    try {
      const blockNumber = await this.provider.getBlockNumber();
      this.lastBlockNumber = blockNumber;
      return blockNumber;
    } catch (error) {
      console.error('Error getting current block number:', error);
      return this.lastBlockNumber;
    }
  }

  async getTokenBalance(address) {
    try {
      const balance = await this.tokenContract.balanceOf(address);
      return {
        raw: balance.toString(),
        human: ethers.formatUnits(balance, this.tokenDecimals)
      };
    } catch (error) {
      console.error('Error getting token balance:', error);
      return { raw: '0', human: '0' };
    }
  }

  async getTokenAllowance(owner, spender) {
    try {
      const allowance = await this.tokenContract.allowance(owner, spender);
      return {
        raw: allowance.toString(),
        human: ethers.formatUnits(allowance, this.tokenDecimals)
      };
    } catch (error) {
      console.error('Error getting token allowance:', error);
      return { raw: '0', human: '0' };
    }
  }

  async getSpenderOwner() {
    try {
      const owner = await this.spenderContract.owner();
      return owner.toLowerCase();
    } catch (error) {
      console.error('Error getting spender owner:', error);
      return null;
    }
  }

  isUnlimitedApproval(value) {
    try {
      const bigValue = BigInt(value);
      const maxUint256 = BigInt(ethers.MaxUint256.toString());
      return bigValue === maxUint256;
    } catch (error) {
      console.error('Error checking unlimited approval:', error);
      return false;
    }
  }

  async isConfirmed(blockNumber) {
    try {
      const currentBlock = await this.getCurrentBlockNumber();
      return currentBlock >= blockNumber + config.confirmations;
    } catch (error) {
      console.error('Error checking confirmation:', error);
      return false;
    }
  }

  async destroy() {
    if (this.wsProvider) {
      await this.wsProvider.destroy();
    }
    if (this.provider) {
      this.provider.destroy();
    }
  }
}

module.exports = BlockchainService;