const Redis = require('ioredis');
const config = require('../config');

class RedisClient {
  constructor() {
    this.client = new Redis(config.redis.url, {
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
      lazyConnect: true
    });

    this.client.on('error', (err) => {
      console.error('Redis Client Error:', err);
    });

    this.client.on('connect', () => {
      console.log('Redis connected successfully');
    });
  }

  async connect() {
    try {
      await this.client.connect();
    } catch (error) {
      console.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  async disconnect() {
    await this.client.disconnect();
  }

  async setDedupKey(txHash, ttl = config.redis.ttl) {
    const key = `approval:${txHash}`;
    const result = await this.client.setnx(key, '1');
    if (result === 1) {
      await this.client.expire(key, ttl);
    }
    return result === 1;
  }

  async get(key) {
    return await this.client.get(key);
  }

  async set(key, value, ttl = null) {
    if (ttl) {
      return await this.client.setex(key, ttl, value);
    }
    return await this.client.set(key, value);
  }

  async del(key) {
    return await this.client.del(key);
  }

  async exists(key) {
    return await this.client.exists(key);
  }
}

module.exports = new RedisClient();