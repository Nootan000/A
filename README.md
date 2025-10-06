# 🛡️ Real-time Unlimited Approval Monitor + Admin Panel + Telegram

A comprehensive security monitoring system that detects unlimited ERC-20 token approvals in real-time, sends alerts via Telegram, and provides an admin web interface for manual intervention.

## 🌟 Features

### Core Functionality
- **Real-time Detection**: WebSocket monitoring with automatic HTTP polling fallback
- **Confirmation System**: Configurable block confirmations before notifications
- **Deduplication**: Redis-based deduplication to prevent duplicate alerts
- **Persistence**: MongoDB storage for all detections with complete metadata
- **Multi-channel Alerts**: Telegram bot and webhook notifications
- **Admin Dashboard**: Beautiful web UI with MetaMask integration

### Admin Panel Features
- 🔐 Password-protected access
- 💼 MetaMask wallet connection
- ✅ Contract owner verification
- 🎯 Manual trigger functionality (calls `triggerFor()` on spender contract)
- 📊 Real-time statistics and monitoring status
- 🔄 Auto-refresh detections every 10 seconds
- 📱 Responsive design

### Monitoring Features
- ⚡ WebSocket auto-reconnect with exponential backoff
- 🔄 Automatic fallback to HTTP polling on WSS failure
- 📦 Chunked historical log fetching
- ❤️ Health endpoint for uptime monitoring
- 📈 Metrics tracking (detections, confirmations, processed)
- 🚨 Error alerting via Telegram

## 🏗️ Architecture

```
┌─────────────────┐
│  Token Contract │
│   (ERC-20)      │
└────────┬────────┘
         │ Approval Events
         ↓
┌─────────────────────────────────────────────┐
│         Blockchain Monitoring Layer         │
│  ┌──────────────┐      ┌─────────────────┐ │
│  │ WebSocket    │ ──→  │ HTTP Polling    │ │
│  │ Provider     │      │ (Fallback)      │ │
│  └──────────────┘      └─────────────────┘ │
└────────────────┬────────────────────────────┘
                 │ Raw Logs
                 ↓
┌──────────────────────────────────────────────┐
│         Unified Event Handler                │
│  • Parse logs                                │
│  • Filter by spender                         │
│  • Check unlimited approval (MaxUint256)     │
│  • Dedupe with Redis                         │
└────────────┬────────────────────┬────────────┘
             │                    │
    ┌────────↓────────┐  ┌────────↓────────┐
    │   MongoDB       │  │  Redis Cache    │
    │   (Detections)  │  │  (Deduplication)│
    └────────┬────────┘  └─────────────────┘
             │
    ┌────────↓────────────────────┐
    │  Confirmation Checker       │
    │  (Wait N blocks)            │
    └────────┬────────────────────┘
             │ Confirmed
    ┌────────↓─────────┬──────────────┐
    │                  │              │
┌───↓────────┐  ┌──────↓──────┐  ┌───↓────┐
│ Telegram   │  │  Webhook    │  │ Admin  │
│ Bot        │  │  HTTP POST  │  │ UI     │
└────────────┘  └─────────────┘  └────┬───┘
                                      │
                                      ↓
                              ┌───────────────┐
                              │   MetaMask    │
                              │   (Signing)   │
                              └───────────────┘
```

## 📋 Prerequisites

1. **Node.js**: v18.x or higher (LTS recommended)
2. **MongoDB**: v5.x or higher
3. **Redis**: v6.x or higher
4. **Ethereum RPC Provider**: 
   - Alchemy, Infura, or similar
   - Both WebSocket (WSS) and HTTP endpoints
5. **Telegram Bot**: 
   - Create via [@BotFather](https://t.me/botfather)
   - Get your chat ID via [@userinfobot](https://t.me/userinfobot)
6. **MetaMask**: For admin wallet signing (browser extension)

## 🚀 Installation

### 1. Clone and Install Dependencies

```bash
cd /workspace
npm install
```

### 2. Deploy Spender Contract

Before running the monitor, deploy your spender contract:

```bash
cd contracts/
# Follow instructions in contracts/README.md
```

The spender contract must have:
- An `owner()` function returning the owner address
- A `triggerFor(address token, address user, uint256 fakeAmount)` function

**Example deployment using Hardhat:**

```bash
# Install Hardhat
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox @openzeppelin/contracts

# Deploy
npx hardhat run scripts/deploy.js --network mainnet
```

Save the deployed contract address for your `.env` configuration.

### 3. Configure Environment Variables

Copy the example configuration:

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
# Blockchain Configuration
CHAIN_ID=1
WSS_PROVIDER_URL=wss://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
HTTP_PROVIDER_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY

# Token and Spender
TOKEN_ADDRESS=0xdac17f958d2ee523a2206206994597c13d831ec7  # USDT example
SPENDER_ADDRESS=0xYourDeployedSpenderContractAddress
TOKEN_DECIMALS=6  # 6 for USDT, 18 for most tokens

# Confirmations
CONFIRMATIONS=3

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_TTL=86400

# MongoDB
MONGO_URI=mongodb://localhost:27017/approval-monitor

# Telegram
TELEGRAM_BOT_TOKEN=123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11
TELEGRAM_CHAT_ID=123456789

# Optional Webhook
WEBHOOK_URL=https://your-webhook-endpoint.com/alerts
WEBHOOK_MAX_RETRIES=3
WEBHOOK_RETRY_DELAY=1000

# Admin UI
PORT=3000
ADMIN_PASSWORD=your_strong_password_here
SESSION_SECRET=random_secret_key_minimum_32_chars

# Explorer
EXPLORER_URL=https://etherscan.io

# HTTP Polling (fallback)
POLL_INTERVAL=15000
POLL_CHUNK_SIZE=1000
START_BLOCK=  # Leave empty to start from current block
```

### 4. Start Services

**Start MongoDB:**
```bash
# Using Docker
docker run -d -p 27017:27017 --name mongodb mongo:latest

# Or using local installation
mongod --dbpath /data/db
```

**Start Redis:**
```bash
# Using Docker
docker run -d -p 6379:6379 --name redis redis:latest

# Or using local installation
redis-server
```

### 5. Run the Monitor

```bash
npm start
```

You should see:

```
✅ Redis connected
✅ MongoDB connected
✅ HTTP provider initialized
📦 Current block: 18500000
✅ WebSocket connected
✅ Telegram bot initialized: @YourBot
🚀 Starting approval monitor...
📍 Starting from block 18500000
👂 Listening for Approval events via WebSocket...
⏰ Starting confirmation checker...
✅ Monitor started successfully

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 Unlimited Approval Monitor
📡 Server running on port 3000
🌐 Admin UI: http://localhost:3000/admin
📊 Health: http://localhost:3000/api/health
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

## 🖥️ Using the Admin Panel

### 1. Access the Admin Panel

Open your browser and go to:
```
http://localhost:3000/admin
```

### 2. Login

Enter the `ADMIN_PASSWORD` you configured in `.env`.

### 3. Connect MetaMask

1. Click **"Connect Wallet"**
2. Approve the connection in MetaMask
3. The panel will verify if you're the spender contract owner

> ⚠️ **Important**: Only the spender contract owner can trigger transactions.

### 4. Monitor Detections

The dashboard shows:
- **Monitor Status**: Running/Stopped, WebSocket/HTTP Poll
- **Statistics**: Total detections, pending, confirmed, processed
- **Detections Table**: All detected unlimited approvals

Filters:
- **Pending Action**: Confirmed detections awaiting manual trigger
- **Unconfirmed**: Detections waiting for block confirmations
- **All**: All detections
- **Processed**: Already handled detections

### 5. Trigger Transaction

For each confirmed detection:

1. Enter the amount to transfer (in human-readable units)
2. Click **"Trigger"**
3. MetaMask will prompt you to sign the transaction
4. After confirmation, the system automatically marks it as processed

Alternatively, click **"Mark Done"** to manually mark as processed without triggering.

## 📱 Telegram Notifications

When a detection is confirmed, you'll receive a Telegram message with:

- Owner address (with link to explorer)
- Spender address
- Allowance amount (UNLIMITED if MaxUint256)
- Owner's token balance
- Will Cover status (if allowance >= balance)
- Block number
- Detection and confirmation timestamps
- Transaction link

Inline buttons:
- **Open Admin Panel**: Direct link to admin UI
- **View on Explorer**: View transaction on Etherscan

## 🔌 API Endpoints

### Public Endpoints

- `GET /api/health` - Health check (no auth required)

### Authenticated Endpoints

All require login session:

- `POST /api/login` - Login with password
- `POST /api/logout` - Logout
- `GET /api/auth/status` - Check auth status
- `GET /api/approvals` - List all detections (paginated)
- `GET /api/approvals/:id` - Get single detection
- `POST /api/approvals/:id/mark-processed` - Mark detection as processed
- `POST /api/verify-allowance` - Verify current allowance for owner
- `GET /api/spender-owner` - Get spender contract owner
- `GET /api/token-info` - Get token information
- `GET /api/stats` - Get monitor statistics

### Example Health Check Response

```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "monitor": {
    "isRunning": true,
    "isWssConnected": true,
    "isPolling": false,
    "lastProcessedBlock": 18500123,
    "currentBlock": 18500125
  },
  "stats": {
    "detections": 5,
    "confirmed": 4,
    "processed": 2
  }
}
```

## 🔐 Security Considerations

### Production Deployment

1. **HTTPS**: Always use HTTPS in production
   - Update session cookie `secure: true`
   - Use reverse proxy (nginx, Cloudflare)

2. **Strong Passwords**: 
   - Use minimum 20 character random password for `ADMIN_PASSWORD`
   - Use random 32+ character string for `SESSION_SECRET`

3. **IP Allowlist**: 
   - Restrict admin panel access to specific IPs
   - Use firewall rules or nginx configuration

4. **Rate Limiting**: 
   - Already implemented (100 requests per 15 minutes)
   - Consider stricter limits for production

5. **Environment Variables**:
   - Never commit `.env` to git
   - Use secret management (Replit Secrets, AWS Secrets Manager, etc.)

6. **Private Keys**:
   - **NEVER** store private keys on the server
   - Always use MetaMask for signing (client-side only)

7. **Webhook Security**:
   - Implement webhook signature verification
   - Use HTTPS endpoints only
   - Validate payload structure

### Monitoring Best Practices

1. **Start Block**: Set `START_BLOCK` to avoid processing historical data
2. **Confirmations**: Use 3-5 confirmations for mainnet (security vs. speed)
3. **Redis Persistence**: Enable Redis persistence (AOF) to preserve deduplication on restart
4. **Backup MongoDB**: Regular backups of detection database
5. **Alert Monitoring**: Monitor the monitor itself (health checks, uptime)

## 🐛 Troubleshooting

### WebSocket Connection Fails

```
⚠️  WebSocket disconnected, attempting to reconnect...
```

**Solution**: 
- Check your WSS provider URL
- Verify API key is valid
- System will automatically fall back to HTTP polling

### Redis Connection Failed

```
❌ Redis error: Connection timeout
```

**Solution**:
- Ensure Redis is running: `redis-cli ping`
- Check `REDIS_HOST` and `REDIS_PORT`
- System will continue without deduplication (may have duplicate alerts)

### MongoDB Connection Failed

```
❌ MongoDB connection failed, exiting...
```

**Solution**:
- Ensure MongoDB is running: `mongosh`
- Check `MONGO_URI` connection string
- Verify network access and credentials

### Telegram Notifications Not Sending

```
⚠️  Telegram bot not initialized
```

**Solution**:
- Verify `TELEGRAM_BOT_TOKEN` is correct
- Ensure bot is started (send `/start` in Telegram)
- Check `TELEGRAM_CHAT_ID` is correct (use @userinfobot)

### MetaMask Connection Issues

**Wrong Network**:
- Switch MetaMask to the correct network (mainnet, Sepolia, etc.)
- Check `CHAIN_ID` matches your network

**Not Contract Owner**:
- Warning shown: "You are not the spender contract owner"
- Verify connected wallet matches spender contract owner
- Trigger buttons will be disabled

### No Detections Appearing

**Check Monitor Status**:
```bash
curl http://localhost:3000/api/health
```

**Verify**:
1. Monitor is running (`isRunning: true`)
2. Current block is updating
3. Token and spender addresses are correct
4. Target users are actually approving to your spender

**Test with Historical Data**:
- Set `START_BLOCK` to a block with known unlimited approvals
- Restart the monitor to process historical events

## 📊 Database Schema

### MongoDB Detection Schema

```javascript
{
  txHash: String (unique, indexed),
  owner: String (indexed),
  spender: String,
  token: String,
  value: String, // BigInt as string
  decimals: Number,
  blockNumber: Number (indexed),
  detectedAt: Date,
  confirmedAt: Date,
  isConfirmed: Boolean (indexed),
  processed: Boolean (indexed),
  processedAt: Date,
  processingTxHash: String,
  balance: String, // BigInt as string
  unlimited: Boolean,
  willCover: Boolean,
  notified: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### Alternative: PostgreSQL

See `schemas/postgres.sql` for PostgreSQL schema.

## 🔄 Maintenance

### Viewing Logs

Monitor logs are printed to stdout:

```bash
# Follow logs in production
pm2 logs approval-monitor
```

### Database Queries

**MongoDB**:
```javascript
// Connect
mongosh approval-monitor

// Count detections
db.detections.countDocuments()

// Find pending
db.detections.find({ isConfirmed: true, processed: false })

// Find by owner
db.detections.find({ owner: "0x..." })
```

### Clearing Old Data

```javascript
// Delete processed detections older than 30 days
db.detections.deleteMany({
  processed: true,
  processedAt: { $lt: new Date(Date.now() - 30*24*60*60*1000) }
})
```

## 🚀 Deployment Options

### Option 1: Replit

1. Import this repo to Replit
2. Add Secrets in Replit Secrets panel (from `.env.example`)
3. Use Replit's built-in Redis and MongoDB addons
4. Click "Run"

### Option 2: VPS (Ubuntu/Debian)

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install MongoDB
sudo apt-get install -y mongodb

# Install Redis
sudo apt-get install -y redis-server

# Clone repo
git clone <your-repo> /opt/approval-monitor
cd /opt/approval-monitor
npm install

# Setup environment
cp .env.example .env
nano .env  # Edit with your values

# Run with PM2
sudo npm install -g pm2
pm2 start src/index.js --name approval-monitor
pm2 startup
pm2 save
```

### Option 3: Docker

```dockerfile
# Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
CMD ["node", "src/index.js"]
```

```yaml
# docker-compose.yml
version: '3.8'
services:
  monitor:
    build: .
    env_file: .env
    ports:
      - "3000:3000"
    depends_on:
      - mongodb
      - redis
    restart: unless-stopped
  
  mongodb:
    image: mongo:latest
    volumes:
      - mongo-data:/data/db
    restart: unless-stopped
  
  redis:
    image: redis:latest
    restart: unless-stopped

volumes:
  mongo-data:
```

## 📝 License

MIT

## 🤝 Support

For issues and questions:
1. Check troubleshooting section
2. Review logs for error messages
3. Verify all environment variables
4. Test with health endpoint

---

**Built with ❤️ for blockchain security monitoring**
