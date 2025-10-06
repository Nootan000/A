# Unlimited Approval Monitor

A comprehensive real-time monitoring system that detects unlimited ERC-20 token approvals, sends notifications via Telegram, and provides an admin panel for manual intervention using MetaMask.

## 🚀 Features

- **Real-time Monitoring**: WebSocket connection with HTTP polling fallback
- **Confirmation System**: Configurable block confirmations before notifications
- **Deduplication**: Redis-based transaction hash deduplication
- **Multi-Database Support**: MongoDB or PostgreSQL persistence
- **Telegram Notifications**: Rich notifications with inline keyboards
- **Webhook Integration**: HTTP POST notifications with retry logic
- **Admin Panel**: Web UI with MetaMask integration for manual actions
- **Health Monitoring**: Comprehensive health checks and metrics
- **Security**: Rate limiting, session management, IP allowlisting

## 📋 Prerequisites

- Node.js 18+ (LTS recommended)
- Redis server
- MongoDB or PostgreSQL database
- Ethereum RPC provider (Infura, Alchemy, etc.)
- Telegram bot token and chat ID
- MetaMask wallet for admin operations

## 🔧 Installation

1. **Clone or create the project structure**
2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up your environment variables** (see Environment Configuration below)

4. **Deploy your spender contract** (see Contract Deployment section)

5. **Start the application:**
   ```bash
   npm start
   ```

## ⚙️ Environment Configuration

Copy `.env.example` to `.env` and configure the following variables:

### Blockchain Configuration
```bash
# RPC endpoints
ETHEREUM_RPC_WSS=wss://mainnet.infura.io/ws/v3/YOUR_PROJECT_ID
ETHEREUM_RPC_HTTP=https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# Contract addresses
TOKEN_ADDRESS=0xA0b86a33E6411B631C0982047c7c2E8D4c7600B5  # Token to monitor
SPENDER_ADDRESS=0x1234567890123456789012345678901234567890   # Your deployed spender contract

# Token configuration
TOKEN_DECIMALS=18
CONFIRMATIONS=3
POLL_INTERVAL_MS=12000
CHUNK_SIZE=1000
```

### Database Configuration
```bash
# Choose one database type
DATABASE_TYPE=mongodb

# MongoDB (if using MongoDB)
MONGODB_URI=mongodb://localhost:27017/approval-monitor

# PostgreSQL (if using PostgreSQL)
POSTGRES_URI=postgresql://username:password@localhost:5432/approval_monitor
```

### Redis Configuration
```bash
REDIS_URL=redis://localhost:6379
REDIS_PREFIX=approval_monitor
DEDUP_TTL_HOURS=24
```

### Telegram Configuration
```bash
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrSTUvwxYZ
TELEGRAM_CHAT_ID=-1001234567890
TELEGRAM_PARSE_MODE=HTML
```

### Webhook Configuration (Optional)
```bash
WEBHOOK_URL=https://your-webhook-endpoint.com/approval
WEBHOOK_SECRET=your-webhook-secret
WEBHOOK_TIMEOUT_MS=5000
WEBHOOK_MAX_RETRIES=3
```

### Admin Panel Configuration
```bash
ADMIN_PASSWORD=your-strong-admin-password-here
SESSION_SECRET=your-session-secret-key-here
PORT=3000
ADMIN_IP_ALLOWLIST=127.0.0.1,::1  # Optional IP restriction
```

## 📜 Contract Deployment

### Option 1: Manual Deployment (Recommended)

1. **Go to [Remix IDE](https://remix.ethereum.org/)**

2. **Create a new file: `UnlimitedApprovalSpender.sol`**

3. **Copy the contract code from `src/contracts/UnlimitedApprovalSpender.sol`**

4. **Install OpenZeppelin contracts:**
   - In Remix, go to File Explorer
   - Import: `@openzeppelin/contracts/token/ERC20/IERC20.sol`
   - Import: `@openzeppelin/contracts/access/Ownable.sol`
   - Import: `@openzeppelin/contracts/security/ReentrancyGuard.sol`

5. **Compile the contract:**
   - Go to Solidity Compiler tab
   - Select compiler version 0.8.0+
   - Click "Compile UnlimitedApprovalSpender.sol"

6. **Deploy the contract:**
   - Go to Deploy & Run tab
   - Select "Injected Web3" environment
   - Connect MetaMask (ensure you have ETH for gas)
   - Select "UnlimitedApprovalSpender"
   - Click "Deploy"

7. **Configure the contract:**
   - Call `addSupportedToken(TOKEN_ADDRESS)` with your target token address
   - Note down the contract address

8. **Update your `.env` file:**
   ```bash
   SPENDER_ADDRESS=<deployed_contract_address>
   ```

### Option 2: Using Deployment Script

```bash
# Set deployer private key in .env
DEPLOYER_PRIVATE_KEY=your_private_key_here

# Run deployment script
node src/contracts/deploy.js

# Or get manual instructions
node src/contracts/deploy.js --manual
```

## 🚀 Quick Start Guide

### 1. Set Environment Variables

Create your `.env` file with all required variables (copy from `.env.example`).

### 2. Start Required Services

Ensure Redis and your chosen database (MongoDB/PostgreSQL) are running:

```bash
# Start Redis (example with Docker)
docker run -d --name redis -p 6379:6379 redis:alpine

# Start MongoDB (example with Docker)
docker run -d --name mongo -p 27017:27017 mongo:latest

# OR PostgreSQL (example with Docker)
docker run -d --name postgres -p 5432:5432 -e POSTGRES_PASSWORD=password postgres:latest
```

### 3. Install and Start

```bash
npm install
npm start
```

### 4. Access Admin Panel

1. Open `http://localhost:3000/admin` in your browser
2. Login with your `ADMIN_PASSWORD`
3. Click "Connect Wallet" to connect MetaMask
4. Ensure connected wallet is the spender contract owner

## 📱 Telegram Bot Setup

1. **Create a Telegram bot:**
   - Message [@BotFather](https://t.me/BotFather) on Telegram
   - Use `/newbot` command
   - Follow instructions to create your bot
   - Copy the bot token

2. **Get your chat ID:**
   - Add your bot to a group/channel OR
   - Send a message to your bot
   - Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
   - Find your chat ID in the response

3. **Configure environment variables:**
   ```bash
   TELEGRAM_BOT_TOKEN=your_bot_token_here
   TELEGRAM_CHAT_ID=your_chat_id_here
   ```

## 🔄 Testing the System

### 1. Simulate Unlimited Approval

To test detection, create an unlimited approval on the monitored token:

```javascript
// Using ethers.js
const tokenContract = new ethers.Contract(TOKEN_ADDRESS, erc20Abi, signer);
await tokenContract.approve(SPENDER_ADDRESS, ethers.MaxUint256);
```

### 2. Monitor Logs

Watch the application logs for detection:
```bash
# The app will show logs like:
# Unlimited approval detected: 0x... -> 0x..., tx: 0x...
# Approval confirmed and notifications sent: 0x...
```

### 3. Check Notifications

- Verify Telegram message received
- Check webhook endpoint received POST (if configured)
- View approval in admin panel

### 4. Test Manual Trigger

1. In admin panel, find the detected approval
2. Enter a "fake amount" (for demonstration)
3. Click "Trigger" button
4. Confirm transaction in MetaMask
5. Click "Mark Processed" after success

## 🏗️ API Endpoints

### Public Endpoints
- `GET /api/health` - System health check
- `POST /api/telegram/webhook` - Telegram webhook handler

### Admin Endpoints (Authentication Required)
- `POST /api/admin/login` - Admin login
- `POST /api/admin/logout` - Admin logout
- `GET /api/approvals` - List all approvals
- `GET /api/approvals/:txHash` - Get specific approval
- `POST /api/approvals/:txHash/processed` - Mark as processed
- `POST /api/approvals/:txHash/reprocess` - Resend notifications
- `GET /api/spender/owner` - Get spender contract owner
- `GET /api/token/info` - Get token information
- `GET /api/metrics` - System metrics
- `POST /api/webhook/test` - Test webhook delivery

## 📊 Health Monitoring

Access health information:
- **Health Check**: `GET /api/health`
- **Metrics**: `GET /api/metrics` (authenticated)
- **Admin Panel**: Real-time metrics on dashboard

Health check includes:
- WebSocket connection status
- Current block number
- Pending confirmations count
- Database connectivity
- Redis connectivity

## 🔒 Security Features

- **Rate Limiting**: 100 requests per 15 minutes by default
- **Session Management**: Secure session cookies
- **IP Allowlisting**: Optional IP restriction for admin access
- **Input Validation**: All inputs validated and sanitized
- **CSRF Protection**: Session-based CSRF protection
- **Content Security Policy**: Strict CSP headers
- **Password Protection**: Strong password requirement for admin

## 🐛 Troubleshooting

### WebSocket Connection Issues
- Check RPC provider WebSocket URL
- Verify firewall allows WebSocket connections
- Monitor logs for reconnection attempts
- System automatically falls back to HTTP polling

### Database Connection Issues
- Verify database credentials and connectivity
- Check if database server is running
- Review connection string format
- Check network access to database

### Telegram Notifications Not Working
- Verify bot token and chat ID
- Check if bot was added to the chat/channel
- Ensure bot has send message permissions
- Test with `/api/webhook/test` endpoint

### MetaMask Connection Issues
- Ensure MetaMask is installed and unlocked
- Check if correct network is selected
- Verify wallet has sufficient gas for transactions
- Confirm wallet is the contract owner

### Performance Issues
- Monitor Redis memory usage
- Check database query performance
- Review log file sizes
- Adjust polling intervals and chunk sizes

## 🔄 Maintenance

### Log Rotation
Logs are written to `logs/app.log`. Set up log rotation:

```bash
# Example logrotate configuration
/path/to/logs/app.log {
    daily
    rotate 7
    compress
    delaycompress
    missingok
    notifempty
    copytruncate
}
```

### Database Cleanup
Periodically clean old processed approvals:

```javascript
// MongoDB example
db.approvals.deleteMany({
  processed: true,
  processedAt: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
});
```

### Redis Memory Management
Monitor Redis memory usage and adjust TTL values as needed.

## 📈 Production Deployment

### Environment Setup
- Use HTTPS for admin panel
- Configure firewall rules
- Set up SSL certificates
- Use production database instances
- Configure monitoring alerts

### Process Management
Use PM2 or similar for process management:

```bash
npm install -g pm2
pm2 start src/index.js --name approval-monitor
pm2 startup
pm2 save
```

### Monitoring
- Set up external health check monitoring
- Configure log aggregation
- Monitor system resources
- Set up alert notifications

## 📄 License

MIT License - see LICENSE file for details.

## 🤝 Support

For issues and questions:
1. Check the troubleshooting section
2. Review application logs
3. Verify environment configuration
4. Test individual components (database, Redis, RPC)

---

**⚠️ Security Warning**: This system can trigger token transfers. Ensure proper security measures are in place before production deployment.