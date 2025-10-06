import Redis from 'ioredis';
import config from '../config/index.js';

class RedisService {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      this.client = new Redis({
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        retryStrategy(times) {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
        maxRetriesPerRequest: 3,
      });

      this.client.on('connect', () => {
        console.log('✅ Redis connected');
        this.isConnected = true;
      });

      this.client.on('error', (err) => {
        console.error('❌ Redis error:', err.message);
        this.isConnected = false;
      });

      this.client.on('close', () => {
        console.log('⚠️  Redis connection closed');
        this.isConnected = false;
      });

      // Test connection
      await this.client.ping();
      return true;
    } catch (error) {
      console.error('❌ Failed to connect to Redis:', error.message);
      return false;
    }
  }

  /**
   * Try to set a key with NX (only if not exists)
   * @param {string} key 
   * @param {number} ttl - TTL in seconds
   * @returns {Promise<boolean>} true if key was set (first time), false if already exists
   */
  async setNX(key, ttl = config.redis.ttl) {
    try {
      if (!this.isConnected) {
        console.warn('⚠️  Redis not connected, skipping deduplication');
        return true; // Allow processing if Redis is down
      }

      const result = await this.client.set(key, '1', 'EX', ttl, 'NX');
      return result === 'OK';
    } catch (error) {
      console.error('❌ Redis SETNX error:', error.message);
      return true; // Allow processing on error
    }
  }

  /**
   * Check if key exists
   * @param {string} key 
   * @returns {Promise<boolean>}
   */
  async exists(key) {
    try {
      if (!this.isConnected) return false;
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      console.error('❌ Redis EXISTS error:', error.message);
      return false;
    }
  }

  /**
   * Get value by key
   * @param {string} key 
   * @returns {Promise<string|null>}
   */
  async get(key) {
    try {
      if (!this.isConnected) return null;
      return await this.client.get(key);
    } catch (error) {
      console.error('❌ Redis GET error:', error.message);
      return null;
    }
  }

  /**
   * Set key-value with optional TTL
   * @param {string} key 
   * @param {string} value 
   * @param {number} ttl - TTL in seconds (optional)
   */
  async set(key, value, ttl = null) {
    try {
      if (!this.isConnected) return false;
      if (ttl) {
        await this.client.set(key, value, 'EX', ttl);
      } else {
        await this.client.set(key, value);
      }
      return true;
    } catch (error) {
      console.error('❌ Redis SET error:', error.message);
      return false;
    }
  }

  async disconnect() {
    if (this.client) {
      await this.client.quit();
      this.isConnected = false;
      console.log('🔌 Redis disconnected');
    }
  }
}

export const redisService = new RedisService();
