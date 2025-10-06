import dotenv from 'dotenv';
dotenv.config();

export const config = {
  // Blockchain
  chainId: parseInt(process.env.CHAIN_ID || '1'),
  wssProviderUrl: process.env.WSS_PROVIDER_URL,
  httpProviderUrl: process.env.HTTP_PROVIDER_URL,
  tokenAddress: process.env.TOKEN_ADDRESS,
  spenderAddress: process.env.SPENDER_ADDRESS,
  tokenDecimals: parseInt(process.env.TOKEN_DECIMALS || '18'),
  confirmations: parseInt(process.env.CONFIRMATIONS || '3'),
  
  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
    ttl: parseInt(process.env.REDIS_TTL || '86400'),
  },
  
  // MongoDB
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/approval-monitor',
  
  // Telegram
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID,
  },
  
  // Webhook
  webhookUrl: process.env.WEBHOOK_URL,
  webhookMaxRetries: parseInt(process.env.WEBHOOK_MAX_RETRIES || '3'),
  webhookRetryDelay: parseInt(process.env.WEBHOOK_RETRY_DELAY || '1000'),
  
  // Server
  port: parseInt(process.env.PORT || '3000'),
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  sessionSecret: process.env.SESSION_SECRET || 'change-me-in-production',
  
  // Explorer
  explorerUrl: process.env.EXPLORER_URL || 'https://etherscan.io',
  
  // Polling
  pollInterval: parseInt(process.env.POLL_INTERVAL || '15000'),
  pollChunkSize: parseInt(process.env.POLL_CHUNK_SIZE || '1000'),
  startBlock: process.env.START_BLOCK ? parseInt(process.env.START_BLOCK) : null,
};

// Validation
const requiredVars = [
  'WSS_PROVIDER_URL',
  'HTTP_PROVIDER_URL',
  'TOKEN_ADDRESS',
  'SPENDER_ADDRESS',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_CHAT_ID',
];

for (const varName of requiredVars) {
  if (!process.env[varName]) {
    console.warn(`⚠️  Warning: ${varName} is not set in environment variables`);
  }
}

export default config;
