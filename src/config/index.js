const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const config = {
  // Blockchain
  ethereum: {
    rpcWss: process.env.ETHEREUM_RPC_WSS,
    rpcHttp: process.env.ETHEREUM_RPC_HTTP,
    tokenAddress: process.env.TOKEN_ADDRESS,
    spenderAddress: process.env.SPENDER_ADDRESS,
    tokenDecimals: parseInt(process.env.TOKEN_DECIMALS || '18'),
    confirmations: parseInt(process.env.CONFIRMATIONS || '3'),
    pollIntervalMs: parseInt(process.env.POLL_INTERVAL_MS || '12000'),
    chunkSize: parseInt(process.env.CHUNK_SIZE || '1000')
  },

  // Database
  database: {
    type: process.env.DATABASE_TYPE || 'mongodb',
    mongodb: {
      uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/approval-monitor'
    },
    postgres: {
      uri: process.env.POSTGRES_URI || 'postgresql://localhost:5432/approval_monitor'
    }
  },

  // Redis
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    prefix: process.env.REDIS_PREFIX || 'approval_monitor',
    dedupTtlHours: parseInt(process.env.DEDUP_TTL_HOURS || '24')
  },

  // Telegram
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID,
    parseMode: process.env.TELEGRAM_PARSE_MODE || 'HTML'
  },

  // Webhook
  webhook: {
    url: process.env.WEBHOOK_URL,
    secret: process.env.WEBHOOK_SECRET,
    timeoutMs: parseInt(process.env.WEBHOOK_TIMEOUT_MS || '5000'),
    maxRetries: parseInt(process.env.WEBHOOK_MAX_RETRIES || '3')
  },

  // Admin
  admin: {
    password: process.env.ADMIN_PASSWORD,
    sessionSecret: process.env.SESSION_SECRET || 'default-session-secret',
    port: parseInt(process.env.PORT || '3000'),
    ipAllowlist: process.env.ADMIN_IP_ALLOWLIST?.split(',') || []
  },

  // Security
  security: {
    rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
    rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100')
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/app.log'
  },

  // Health
  health: {
    checkIntervalMs: parseInt(process.env.HEALTH_CHECK_INTERVAL_MS || '30000')
  }
};

// Validation
function validateConfig() {
  const required = [
    'ETHEREUM_RPC_WSS',
    'ETHEREUM_RPC_HTTP',
    'TOKEN_ADDRESS',
    'SPENDER_ADDRESS',
    'TELEGRAM_BOT_TOKEN',
    'TELEGRAM_CHAT_ID',
    'ADMIN_PASSWORD'
  ];

  const missing = required.filter(key => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Validate addresses
  if (!config.ethereum.tokenAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
    throw new Error('Invalid TOKEN_ADDRESS format');
  }
  if (!config.ethereum.spenderAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
    throw new Error('Invalid SPENDER_ADDRESS format');
  }
}

module.exports = { config, validateConfig };