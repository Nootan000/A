# 🎯 Final Setup Instructions

## ✅ Project Complete!

Your complete real-time unlimited approval monitoring system is ready! Here's everything you need to get it running.

---

## 📦 What Has Been Built

### 1. **Spender Contract** (`contracts/SpenderContract.sol`)
   - Ownable contract with `triggerFor()` function
   - Can execute transfers from users with unlimited approvals
   - Batch trigger support
   - Emergency withdraw function

### 2. **Backend Monitoring System**
   - Real-time WebSocket monitoring
   - Automatic HTTP polling fallback
   - Redis deduplication
   - MongoDB persistence
   - Configurable block confirmations
   - Exponential backoff reconnection

### 3. **Notification System**
   - Telegram bot with rich messages
   - Optional webhook support
   - Inline action buttons
   - Error alerting

### 4. **Admin Web UI**
   - Password-protected dashboard
   - MetaMask wallet integration
   - Real-time statistics
   - Detection management
   - One-click trigger functionality
   - Auto-refresh every 10 seconds

### 5. **API Endpoints**
   - RESTful API for all operations
   - Health check endpoint
   - Token info queries
   - Allowance verification

---

## 🚀 Quick Start (Choose Your Path)

### Path A: Local Development

```bash
# 1. Install dependencies
npm install

# 2. Set up environment
cp .env.example .env
# Edit .env with your values

# 3. Start MongoDB
docker run -d -p 27017:27017 --name mongodb mongo

# 4. Start Redis
docker run -d -p 6379:6379 --name redis redis

# 5. Start the monitor
npm start

# 6. Open admin panel
# http://localhost:3000/admin
```

### Path B: Replit Deployment

```bash
# 1. Import to Replit
# - Go to replit.com
# - Create new Repl from GitHub
# - Import this repository

# 2. Configure Secrets
# - Click Secrets (🔒) in left sidebar
# - Add all variables from .env.example

# 3. Add Database Extensions
# - Install Replit Database extension
# - Or use MongoDB Atlas + Redis Cloud (free tiers)

# 4. Click "Run"
# Done! ✅
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed Replit instructions.

---

## ⚙️ Configuration Guide

### Required Environment Variables

Copy these to your `.env` or Replit Secrets:

```env
# === BLOCKCHAIN ===
CHAIN_ID=1
# Get from Alchemy or Infura
WSS_PROVIDER_URL=wss://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
HTTP_PROVIDER_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY

# === TOKEN & CONTRACT ===
# Token to monitor (e.g., USDT: 0xdac17f958d2ee523a2206206994597c13d831ec7)
TOKEN_ADDRESS=0xYourTokenAddress
# Your deployed spender contract
SPENDER_ADDRESS=0xYourSpenderContractAddress
# Decimals (USDT=6, most tokens=18)
TOKEN_DECIMALS=18

# === CONFIRMATIONS ===
# Wait N blocks before notifying (recommended: 3-5)
CONFIRMATIONS=3

# === DATABASE ===
MONGO_URI=mongodb://localhost:27017/approval-monitor
# Or MongoDB Atlas:
# MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/approval-monitor

# === REDIS ===
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_TTL=86400

# === TELEGRAM ===
# Get from @BotFather
TELEGRAM_BOT_TOKEN=123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11
# Get from @userinfobot (numeric ID)
TELEGRAM_CHAT_ID=123456789

# === ADMIN UI ===
PORT=3000
# STRONG password (20+ characters)
ADMIN_PASSWORD=your_very_strong_password_here
# Random 32+ character string
SESSION_SECRET=random_secret_key_minimum_32_chars

# === OPTIONAL ===
WEBHOOK_URL=https://your-webhook.com/endpoint
EXPLORER_URL=https://etherscan.io
POLL_INTERVAL=15000
POLL_CHUNK_SIZE=1000
START_BLOCK=
```

### How to Get Required Values

#### 1. **Alchemy/Infura API Key**
   - Sign up at [alchemy.com](https://www.alchemy.com/) or [infura.io](https://www.infura.io/)
   - Create new app
   - Copy WebSocket and HTTPS URLs

#### 2. **Telegram Bot Token**
   ```
   1. Message @BotFather on Telegram
   2. Send: /newbot
   3. Follow instructions
   4. Copy token (format: 123456:ABC-DEF...)
   ```

#### 3. **Telegram Chat ID**
   ```
   1. Message @userinfobot on Telegram
   2. Copy your numeric ID (e.g., 123456789)
   ```

#### 4. **Deploy Spender Contract**
   ```bash
   cd contracts/
   # See contracts/README.md for deployment instructions
   # Copy deployed address
   ```

#### 5. **Generate Strong Secrets**
   ```bash
   # Admin password
   openssl rand -base64 24
   
   # Session secret
   openssl rand -base64 32
   ```

---

## 📝 Step-by-Step: First Time Setup

### Step 1: Deploy Your Spender Contract

Your spender contract is already written at `contracts/SpenderContract.sol`.

**Option A: Using Remix (Easiest)**

1. Go to [remix.ethereum.org](https://remix.ethereum.org)
2. Create new file: `SpenderContract.sol`
3. Copy content from `contracts/SpenderContract.sol`
4. Install OpenZeppelin:
   - File Explorer → Add "@openzeppelin/contracts"
5. Compile with Solidity 0.8.20
6. Deploy:
   - Connect MetaMask
   - Deploy to desired network (mainnet/testnet)
   - **Save the deployed address!**

**Option B: Using Hardhat**

```bash
# Install Hardhat
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox @openzeppelin/contracts

# Create deployment script (see contracts/README.md)

# Deploy
npx hardhat run scripts/deploy.js --network mainnet
```

### Step 2: Configure Environment

1. Copy `.env.example` to `.env`
2. Fill in all required variables (see above)
3. **Important**: Use the spender contract address from Step 1

### Step 3: Start Services

**Local:**
```bash
# Terminal 1
docker run -d -p 27017:27017 --name mongodb mongo

# Terminal 2
docker run -d -p 6379:6379 --name redis redis

# Terminal 3
npm install
npm start
```

**Replit:**
- Just click "Run" after setting Secrets

### Step 4: Verify Everything is Running

```bash
# Check health
curl http://localhost:3000/api/health

# Should return:
# {
#   "status": "ok",
#   "monitor": {
#     "isRunning": true,
#     "isWssConnected": true
#   }
# }
```

### Step 5: Open Admin Panel

1. Open: `http://localhost:3000/admin`
2. Login with your `ADMIN_PASSWORD`
3. You should see the dashboard

### Step 6: Connect MetaMask

1. Click "Connect Wallet" button
2. Approve connection in MetaMask
3. **Important**: Connect with the wallet that deployed the spender contract (the owner)

You should see:
- ✅ "Contract Owner" badge (green)

If you see:
- ⚠️ "Not Owner" badge (yellow)
  - You're connected with wrong wallet
  - Trigger buttons will be disabled
  - Connect the correct wallet

### Step 7: Test with Real or Simulated Approval

**Option A: Wait for Real Approvals**

Just wait! Your monitor is now live. When someone approves unlimited tokens to your spender contract, you'll get:
- Telegram notification
- Entry in admin panel

**Option B: Test on Testnet (Recommended)**

1. Deploy contract on Sepolia testnet
2. Update `.env` for Sepolia:
   ```env
   CHAIN_ID=11155111
   WSS_PROVIDER_URL=wss://eth-sepolia.g.alchemy.com/v2/...
   HTTP_PROVIDER_URL=https://eth-sepolia.g.alchemy.com/v2/...
   EXPLORER_URL=https://sepolia.etherscan.io
   ```
3. Create test approval (see test script in QUICKSTART.md)
4. Wait ~30 seconds
5. Check Telegram and admin panel!

---

## 🎮 Using the Admin Panel

### Dashboard Overview

When you login, you'll see:

1. **Header**
   - Project title
   - Logout button

2. **Wallet Section**
   - Connect wallet button
   - Connected address
   - Owner verification badge
   - Token info

3. **Statistics Cards**
   - Monitor Status (Running/Stopped)
   - Connection Type (WebSocket/HTTP)
   - Total Detections
   - Pending (confirmed, need action)
   - Confirmed (waiting for action)
   - Processed (completed)

4. **Filter Tabs**
   - **Pending Action**: Confirmed detections ready to trigger
   - **Unconfirmed**: Detected, waiting for block confirmations
   - **All**: Everything
   - **Processed**: Already handled

5. **Detections Table**
   - Each row is a detected unlimited approval
   - Shows: owner, allowance, balance, status, block, timestamp, tx hash
   - Action buttons for each detection

### How to Trigger a Transaction

When you see a detection in "Pending Action":

1. **Enter Amount**
   - Type amount in human-readable units
   - Example: `100` for 100 tokens (not 100000000 for 6 decimals)

2. **Click "Trigger"**
   - MetaMask will popup
   - Review transaction details
   - Confirm to sign

3. **Wait for Confirmation**
   - Transaction submitted
   - Wait for blockchain confirmation
   - System automatically marks as processed

4. **Or Mark Done Manually**
   - Click "Mark Done" to skip triggering
   - Useful if you handle it externally

### Understanding the Status Badges

- 🚨 **∞ UNLIMITED**: Approval is MaxUint256
- ✅ **Covers**: Allowance >= Balance (can drain full balance)
- ❌ **Low**: Allowance < Balance (partial drain only)
- ⏳ **Pending**: Waiting for confirmations
- ⏳ **Confirmed**: Ready for action
- ✓ **Processed**: Already handled

---

## 📱 Telegram Notifications

### What You'll Receive

When an unlimited approval is confirmed:

```
🚨 Unlimited Approval Detected

Owner: 0x1234...5678
Spender: 0xabcd...ef00

Allowance: ∞ UNLIMITED
Balance: 1000.0 USDT
Will Cover: ✅ Yes

Block: 18500123
Detected: 2024-01-15T10:30:00.000Z
Confirmed: 2024-01-15T10:31:00.000Z

[View Transaction]

[🎛️ Open Admin Panel] [🔍 View on Explorer]
```

### Setting Up Telegram

1. **Create Bot**:
   ```
   1. Open Telegram
   2. Message @BotFather
   3. Send: /newbot
   4. Name: "Approval Monitor"
   5. Username: "your_monitor_bot"
   6. Copy token
   ```

2. **Get Chat ID**:
   ```
   1. Message @userinfobot
   2. Copy your numeric ID
   ```

3. **Start Bot**:
   ```
   1. Find your bot (search username)
   2. Send: /start
   3. Done!
   ```

4. **Test**:
   ```bash
   curl -X POST \
     "https://api.telegram.org/bot<YOUR_TOKEN>/sendMessage" \
     -d "chat_id=<YOUR_CHAT_ID>&text=Test"
   ```

---

## 🔍 Monitoring & Maintenance

### Check System Health

```bash
curl http://localhost:3000/api/health
```

Returns:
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

### View Database

**MongoDB:**
```bash
mongosh approval-monitor

# Count all detections
db.detections.countDocuments()

# View recent
db.detections.find().sort({detectedAt: -1}).limit(10)

# View pending
db.detections.find({isConfirmed: true, processed: false})

# View by owner
db.detections.find({owner: "0x..."})
```

### View Logs

All logs go to stdout:

```
📦 Found 1 Approval events
🎯 Unlimited approval detected! Tx: 0xabc..., Owner: 0x123...
💾 Detection saved: 0xabc... (pending confirmation)
✅ Detection confirmed: 0xabc... (block 18500123)
📱 Telegram notification sent for tx 0xabc...
🔔 Webhook notification sent for tx 0xabc...
```

### Clear Old Data

```javascript
// In mongosh
db.detections.deleteMany({
  processed: true,
  processedAt: { $lt: new Date(Date.now() - 30*24*60*60*1000) }
})
```

---

## 🔒 Security Checklist

Before going to production:

- [ ] Change `ADMIN_PASSWORD` to 20+ character random string
- [ ] Change `SESSION_SECRET` to 32+ character random string
- [ ] Never store private keys on server
- [ ] Always use HTTPS in production
- [ ] Set session `secure: true` for HTTPS
- [ ] Consider IP allowlist for admin panel
- [ ] Enable Redis persistence (AOF)
- [ ] Set up MongoDB backups
- [ ] Monitor with UptimeRobot or similar
- [ ] Review spender contract code
- [ ] Test on testnet first

---

## 🐛 Troubleshooting

### Issue: WebSocket keeps disconnecting

```
⚠️  WebSocket disconnected, starting HTTP poller
```

**Solution**: This is normal! HTTP polling works fine. To fix:
- Check Alchemy/Infura WSS URL
- Verify API key
- Some networks block WebSockets (polling is reliable)

### Issue: No detections appearing

**Check**:
1. Monitor is running: `curl localhost:3000/api/health`
2. Token address is correct
3. Spender address is correct
4. Someone actually approved to your spender

**Test**:
- Set `START_BLOCK` to historical block with known approvals
- Check logs for errors

### Issue: Telegram not sending

**Check**:
1. Bot token is correct
2. Chat ID is numeric (not @username)
3. You sent `/start` to bot
4. Test manually:
   ```bash
   curl -X POST "https://api.telegram.org/bot<TOKEN>/sendMessage" \
     -d "chat_id=<CHAT_ID>&text=Test"
   ```

### Issue: "Not Contract Owner" in admin panel

**Solution**:
- Connect MetaMask with the wallet that deployed the spender contract
- Check: `await spenderContract.owner()` should match your wallet

### Issue: MetaMask not connecting

**Check**:
1. MetaMask is installed
2. On correct network (matches `CHAIN_ID`)
3. Wallet is unlocked
4. Browser allows popup

---

## 📚 Documentation Files

- **README.md**: Full documentation
- **QUICKSTART.md**: 5-minute setup guide
- **DEPLOYMENT.md**: Replit deployment guide
- **contracts/README.md**: Contract deployment
- **schemas/postgres.sql**: PostgreSQL alternative

---

## 🎉 You're All Set!

Your unlimited approval monitoring system is complete and ready to use!

### What happens now:

1. Monitor runs 24/7
2. Detects unlimited approvals in real-time
3. Waits for confirmations
4. Sends Telegram alert
5. Shows in admin panel
6. You manually trigger via MetaMask
7. Marks as processed

### Next Steps:

1. Deploy spender contract
2. Configure environment
3. Start monitor
4. Open admin panel
5. Connect MetaMask
6. Wait for detections (or test)

---

## 📞 Support

If you need help:

1. Check logs for errors
2. Test `/api/health` endpoint
3. Verify all environment variables
4. Review troubleshooting section
5. Check MongoDB/Redis are running

---

**Built with ❤️ for blockchain security**

**Happy monitoring! 🛡️**
