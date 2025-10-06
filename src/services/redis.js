const Redis = require('ioredis');
const { config } = require('../config');
const logger = require('../utils/logger');

class RedisService {
  constructor() {
    this.client = new Redis(config.redis.url, {
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
      lazyConnect: true
    });

    this.client.on('connect', () => {
      logger.info('Redis connected');
    });

    this.client.on('error', (err) => {
      logger.error('Redis error:', err);
    });

    this.client.on('close', () => {
      logger.warn('Redis connection closed');
    });
  }

  async connect() {
    try {
      await this.client.connect();
      logger.info('Redis service initialized');
    } catch (error) {
      logger.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  async checkAndSetDedup(txHash) {
    const key = `${config.redis.prefix}:approval:${txHash}`;
    const ttlSeconds = config.redis.dedupTtlHours * 3600;
    
    try {
      // SETNX with expiration - returns 1 if set, 0 if already exists
      const result = await this.client.set(key, '1', 'EX', ttlSeconds, 'NX');
      return result === 'OK'; // true if new, false if duplicate
    } catch (error) {
      logger.error('Redis dedup check failed:', error);
      // If Redis fails, allow processing to continue
      return true;
    }
  }

  async setHealth(key, value) {
    const healthKey = `${config.redis.prefix}:health:${key}`;
    try {
      await this.client.set(healthKey, JSON.stringify(value), 'EX', 300); // 5 min TTL
    } catch (error) {
      logger.error('Failed to set health data:', error);
    }
  }

  async getHealth(key) {
    const healthKey = `${config.redis.prefix}:health:${key}`;
    try {
      const value = await this.client.get(healthKey);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Failed to get health data:', error);
      return null;
    }
  }

  async disconnect() {
    await this.client.disconnect();
  }
}

module.exports = new RedisService();