const Redis = require('ioredis');
const config = require('../config');

class RedisService {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async initialize() {
    try {
      this.client = new Redis(config.redis.url, {
        retryDelayOnFailover: 100,
        enableReadyCheck: false,
        maxRetriesPerRequest: null,
        lazyConnect: true
      });

      this.client.on('connect', () => {
        console.log('Redis connected');
        this.isConnected = true;
      });

      this.client.on('error', (error) => {
        console.error('Redis error:', error);
        this.isConnected = false;
      });

      this.client.on('close', () => {
        console.log('Redis connection closed');
        this.isConnected = false;
      });

      await this.client.connect();
      return true;
    } catch (error) {
      console.error('Failed to initialize Redis:', error);
      return false;
    }
  }

  async isDuplicate(txHash) {
    try {
      const key = `approval:${txHash}`;
      const result = await this.client.setnx(key, '1');
      
      if (result === 1) {
        // Set TTL for the key
        await this.client.expire(key, config.redis.dedupeTtl);
        return false; // Not a duplicate
      }
      
      return true; // Is a duplicate
    } catch (error) {
      console.error('Error checking duplicate:', error);
      return false; // Assume not duplicate on error
    }
  }

  async setLastProcessedBlock(blockNumber) {
    try {
      await this.client.set('last_processed_block', blockNumber);
    } catch (error) {
      console.error('Error setting last processed block:', error);
    }
  }

  async getLastProcessedBlock() {
    try {
      const block = await this.client.get('last_processed_block');
      return block ? parseInt(block) : 0;
    } catch (error) {
      console.error('Error getting last processed block:', error);
      return 0;
    }
  }

  async setHealthStatus(status) {
    try {
      await this.client.setex('health_status', 60, JSON.stringify(status));
    } catch (error) {
      console.error('Error setting health status:', error);
    }
  }

  async getHealthStatus() {
    try {
      const status = await this.client.get('health_status');
      return status ? JSON.parse(status) : null;
    } catch (error) {
      console.error('Error getting health status:', error);
      return null;
    }
  }

  async incrementCounter(key) {
    try {
      return await this.client.incr(key);
    } catch (error) {
      console.error('Error incrementing counter:', error);
      return 0;
    }
  }

  async getCounter(key) {
    try {
      const value = await this.client.get(key);
      return value ? parseInt(value) : 0;
    } catch (error) {
      console.error('Error getting counter:', error);
      return 0;
    }
  }

  async destroy() {
    if (this.client) {
      await this.client.quit();
    }
  }
}

module.exports = RedisService;