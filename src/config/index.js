require('dotenv').config();

const config = {
  // Blockchain
  rpc: {
    ws: process.env.RPC_URL_WS,
    http: process.env.RPC_URL_HTTP
  },
  tokenAddress: process.env.TOKEN_ADDRESS,
  spenderAddress: process.env.SPENDER_ADDRESS,
  confirmations: parseInt(process.env.CONFIRMATIONS) || 12,
  
  // Database
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/approval_monitor'
  },
  postgres: {
    url: process.env.DATABASE_URL
  },
  
  // Redis
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    ttl: parseInt(process.env.REDIS_TTL) || 86400
  },
  
  // Notifications
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID
  },
  webhook: {
    url: process.env.WEBHOOK_URL
  },
  
  // Admin
  admin: {
    password: process.env.ADMIN_PASSWORD,
    sessionSecret: process.env.SESSION_SECRET || 'your-secret-key',
    ipWhitelist: process.env.ADMIN_IP_WHITELIST?.split(',') || []
  },
  
  // Monitoring
  monitoring: {
    healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000,
    pollingInterval: parseInt(process.env.POLLING_INTERVAL) || 5000,
    pollingChunkSize: parseInt(process.env.POLLING_CHUNK_SIZE) || 1000,
    maxRetryAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS) || 3,
    retryDelay: parseInt(process.env.RETRY_DELAY) || 5000
  },
  
  // Server
  server: {
    port: parseInt(process.env.PORT) || 3000,
    env: process.env.NODE_ENV || 'development'
  }
};

module.exports = config;