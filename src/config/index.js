require('dotenv').config();

const config = {
  // Blockchain
  rpc: {
    ws: process.env.RPC_URL_WS,
    http: process.env.RPC_URL_HTTP
  },
  tokenAddress: process.env.TOKEN_ADDRESS,
  spenderAddress: process.env.SPENDER_ADDRESS,
  confirmations: parseInt(process.env.CONFIRMATIONS) || 3,
  
  // Database
  database: {
    mongodb: process.env.MONGODB_URI,
    postgres: process.env.DATABASE_URL
  },
  
  // Redis
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    dedupeTtl: parseInt(process.env.REDIS_DEDUPE_TTL) || 86400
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
    sessionSecret: process.env.SESSION_SECRET || 'default-secret-change-in-production',
    ipWhitelist: process.env.ADMIN_IP_WHITELIST?.split(',') || []
  },
  
  // Monitoring
  monitoring: {
    healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000,
    pollInterval: parseInt(process.env.POLL_INTERVAL) || 5000,
    maxPollChunkSize: parseInt(process.env.MAX_POLL_CHUNK_SIZE) || 1000,
    wssReconnectDelay: parseInt(process.env.WSS_RECONNECT_DELAY) || 5000,
    wssMaxReconnectAttempts: parseInt(process.env.WSS_MAX_RECONNECT_ATTEMPTS) || 10
  },
  
  // Server
  server: {
    port: parseInt(process.env.PORT) || 3000,
    env: process.env.NODE_ENV || 'development'
  }
};

module.exports = config;