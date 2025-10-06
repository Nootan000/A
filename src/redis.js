import Redis from 'ioredis';
import { config } from './config.js';

export function createRedisClient() {
  const client = new Redis(config.redisUrl, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: true,
    retryStrategy(times) {
      return Math.min(times * 200, 2000);
    },
  });
  client.on('error', (err) => {
    console.error('[redis] error', err.message);
  });
  client.on('connect', () => console.log('[redis] connected'));
  client.on('reconnecting', () => console.log('[redis] reconnecting...'));
  return client;
}

export async function setnxWithTtl(client, key, ttlSec) {
  const created = await client.setnx(key, '1');
  if (created) {
    await client.expire(key, ttlSec);
  }
  return created === 1;
}
