import dotenv from 'dotenv';
dotenv.config();

function getEnv(name, fallback = undefined, { required = false } = {}) {
  const value = process.env[name];
  if ((value === undefined || value === '') && required) {
    throw new Error(`Missing required env ${name}`);
  }
  return value ?? fallback;
}

export const config = {
  rpcWssUrl: getEnv('RPC_WSS_URL'),
  rpcHttpUrl: getEnv('RPC_HTTP_URL', undefined, { required: true }),
  chainId: Number(getEnv('CHAIN_ID', '1')),
  tokenAddress: getEnv('TOKEN_ADDRESS', undefined, { required: true }).toLowerCase(),
  spenderAddress: getEnv('SPENDER_ADDRESS', undefined, { required: true }).toLowerCase(),
  tokenDecimals: Number(getEnv('TOKEN_DECIMALS', '18')),
  confirmations: Number(getEnv('CONFIRMATIONS', '3')),

  redisUrl: getEnv('REDIS_URL', 'redis://localhost:6379'),
  redisDedupeTtlSec: Number(getEnv('REDIS_DEDUPE_TTL_SEC', '86400')),

  mongoUri: getEnv('MONGO_URI'),
  mongoDb: getEnv('MONGO_DB', 'approvals'),

  telegramBotToken: getEnv('TELEGRAM_BOT_TOKEN'),
  telegramChatId: getEnv('TELEGRAM_CHAT_ID'),

  webhookUrl: getEnv('WEBHOOK_URL'),
  webhookAuthHeader: getEnv('WEBHOOK_AUTH_HEADER'),

  adminPort: Number(getEnv('ADMIN_PORT', '3000')),
  adminUsername: getEnv('ADMIN_USERNAME', 'admin'),
  adminPassword: getEnv('ADMIN_PASSWORD', 'change-me'),
  adminBaseUrl: getEnv('ADMIN_BASE_URL', 'http://localhost:3000'),

  httpPollBlockSpan: Number(getEnv('HTTP_POLL_BLOCK_SPAN', '100')),
  wsBackoffMinMs: Number(getEnv('WS_BACKOFF_MIN_MS', '1000')),
  wsBackoffMaxMs: Number(getEnv('WS_BACKOFF_MAX_MS', '30000')),
  wsBackoffFactor: Number(getEnv('WS_BACKOFF_FACTOR', '1.8')),

  explorerTxBase: getEnv('EXPLORER_TX_BASE', 'https://etherscan.io/tx/'),
};
