import { ethers } from 'ethers';
import config from '../config/index.js';

const ERC20_ABI = [
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function symbol() view returns (string)',
  'function name() view returns (string)',
];

const SPENDER_ABI = [
  'function owner() view returns (address)',
  'function triggerFor(address token, address user, uint256 fakeAmount) external',
];

class BlockchainService {
  constructor() {
    this.wssProvider = null;
    this.httpProvider = null;
    this.tokenContract = null;
    this.spenderContract = null;
    this.isWssConnected = false;
    this.currentBlock = 0;
  }

  async initialize() {
    try {
      // Initialize HTTP provider (always available as fallback)
      this.httpProvider = new ethers.JsonRpcProvider(config.httpProviderUrl);
      await this.httpProvider.getNetwork();
      console.log('✅ HTTP provider initialized');

      // Initialize contracts with HTTP provider
      this.tokenContract = new ethers.Contract(
        config.tokenAddress,
        ERC20_ABI,
        this.httpProvider
      );

      this.spenderContract = new ethers.Contract(
        config.spenderAddress,
        SPENDER_ABI,
        this.httpProvider
      );

      // Get current block
      this.currentBlock = await this.httpProvider.getBlockNumber();
      console.log(`📦 Current block: ${this.currentBlock}`);

      // Try to initialize WSS provider
      await this.initializeWSS();

      return true;
    } catch (error) {
      console.error('❌ Failed to initialize blockchain service:', error.message);
      return false;
    }
  }

  async initializeWSS() {
    try {
      this.wssProvider = new ethers.WebSocketProvider(config.wssProviderUrl);
      
      // Set up event handlers
      this.wssProvider._websocket.on('open', () => {
        console.log('✅ WebSocket connected');
        this.isWssConnected = true;
      });

      this.wssProvider._websocket.on('close', () => {
        console.log('⚠️  WebSocket disconnected');
        this.isWssConnected = false;
      });

      this.wssProvider._websocket.on('error', (error) => {
        console.error('❌ WebSocket error:', error.message);
        this.isWssConnected = false;
      });

      // Test connection
      await this.wssProvider.getNetwork();
      this.isWssConnected = true;

      return true;
    } catch (error) {
      console.error('⚠️  Failed to initialize WSS provider:', error.message);
      this.isWssConnected = false;
      return false;
    }
  }

  async reconnectWSS() {
    console.log('🔄 Attempting to reconnect WebSocket...');
    if (this.wssProvider) {
      try {
        await this.wssProvider.destroy();
      } catch (e) {
        // Ignore
      }
      this.wssProvider = null;
    }
    
    return await this.initializeWSS();
  }

  getProvider() {
    return this.isWssConnected ? this.wssProvider : this.httpProvider;
  }

  /**
   * Get token information
   */
  async getTokenInfo() {
    try {
      const [name, symbol, decimals] = await Promise.all([
        this.tokenContract.name(),
        this.tokenContract.symbol(),
        this.tokenContract.decimals(),
      ]);
      return { name, symbol, decimals: Number(decimals) };
    } catch (error) {
      console.error('❌ Failed to get token info:', error.message);
      return null;
    }
  }

  /**
   * Get token balance for an address
   */
  async getBalance(address) {
    try {
      const balance = await this.tokenContract.balanceOf(address);
      return balance;
    } catch (error) {
      console.error(`❌ Failed to get balance for ${address}:`, error.message);
      return 0n;
    }
  }

  /**
   * Get allowance
   */
  async getAllowance(owner, spender) {
    try {
      const allowance = await this.tokenContract.allowance(owner, spender);
      return allowance;
    } catch (error) {
      console.error(`❌ Failed to get allowance:`, error.message);
      return 0n;
    }
  }

  /**
   * Get spender contract owner
   */
  async getSpenderOwner() {
    try {
      const owner = await this.spenderContract.owner();
      return owner;
    } catch (error) {
      console.error('❌ Failed to get spender owner:', error.message);
      return null;
    }
  }

  /**
   * Get current block number
   */
  async getCurrentBlock() {
    try {
      const provider = this.getProvider();
      this.currentBlock = await provider.getBlockNumber();
      return this.currentBlock;
    } catch (error) {
      console.error('❌ Failed to get current block:', error.message);
      return this.currentBlock;
    }
  }

  /**
   * Query historical logs using eth_getLogs
   */
  async getLogs(fromBlock, toBlock) {
    try {
      const filter = {
        address: config.tokenAddress,
        topics: [
          ethers.id('Approval(address,address,uint256)'),
        ],
        fromBlock,
        toBlock,
      };

      const logs = await this.httpProvider.getLogs(filter);
      return logs;
    } catch (error) {
      console.error(`❌ Failed to get logs from ${fromBlock} to ${toBlock}:`, error.message);
      return [];
    }
  }

  /**
   * Parse approval log
   */
  parseApprovalLog(log) {
    try {
      const iface = new ethers.Interface(ERC20_ABI);
      const parsed = iface.parseLog({
        topics: log.topics,
        data: log.data,
      });

      return {
        owner: parsed.args.owner,
        spender: parsed.args.spender,
        value: parsed.args.value,
        txHash: log.transactionHash,
        blockNumber: log.blockNumber,
      };
    } catch (error) {
      console.error('❌ Failed to parse approval log:', error.message);
      return null;
    }
  }

  /**
   * Check if value is MaxUint256 (unlimited approval)
   */
  isUnlimitedApproval(value) {
    return value === ethers.MaxUint256;
  }

  /**
   * Format units with token decimals
   */
  formatUnits(value, decimals = config.tokenDecimals) {
    try {
      return ethers.formatUnits(value, decimals);
    } catch (error) {
      return '0';
    }
  }

  /**
   * Parse units to BigInt
   */
  parseUnits(value, decimals = config.tokenDecimals) {
    try {
      return ethers.parseUnits(value, decimals);
    } catch (error) {
      return 0n;
    }
  }

  async cleanup() {
    if (this.wssProvider) {
      await this.wssProvider.destroy();
      this.wssProvider = null;
    }
    if (this.httpProvider) {
      this.httpProvider.destroy();
      this.httpProvider = null;
    }
    console.log('🔌 Blockchain service cleaned up');
  }
}

export const blockchainService = new BlockchainService();
