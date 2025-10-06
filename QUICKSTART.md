# ⚡ Quick Start Guide

Get up and running in 5 minutes!

## 🎯 Prerequisites Checklist

- [ ] Node.js 18+ installed
- [ ] MongoDB running
- [ ] Redis running
- [ ] Ethereum RPC provider (Alchemy/Infura account)
- [ ] Telegram bot created (via @BotFather)
- [ ] Telegram chat ID obtained
- [ ] Spender contract deployed
- [ ] MetaMask browser extension

## 🚀 5-Minute Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Quick Environment Setup

```bash
cp .env.example .env
nano .env  # or use your favorite editor
```

**Minimum required variables:**
```env
WSS_PROVIDER_URL=wss://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
HTTP_PROVIDER_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
TOKEN_ADDRESS=0xYourTokenAddress
SPENDER_ADDRESS=0xYourSpenderAddress
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...
TELEGRAM_CHAT_ID=123456789
ADMIN_PASSWORD=changeme123
SESSION_SECRET=random_secret_key_here
```

### 3. Start Services

**Terminal 1 - MongoDB:**
```bash
# Docker (easiest)
docker run -d -p 27017:27017 --name mongodb mongo

# Or local
mongod
```

**Terminal 2 - Redis:**
```bash
# Docker (easiest)
docker run -d -p 6379:6379 --name redis redis

# Or local
redis-server
```

**Terminal 3 - Monitor:**
```bash
npm start
```

### 4. Access Admin Panel

Open browser:
```
http://localhost:3000/admin
```

Login with your `ADMIN_PASSWORD`.

### 5. Connect MetaMask

1. Click "Connect Wallet"
2. Approve connection
3. Done! ✅

## 🧪 Test Detection

### Option A: Wait for Real Approvals

Just wait! The monitor is now live and will detect any unlimited approvals to your spender contract.

### Option B: Test on Sepolia Testnet

1. Change environment to Sepolia:
   ```env
   CHAIN_ID=11155111
   WSS_PROVIDER_URL=wss://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
   HTTP_PROVIDER_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
   TOKEN_ADDRESS=<sepolia_test_token>
   SPENDER_ADDRESS=<sepolia_spender_contract>
   EXPLORER_URL=https://sepolia.etherscan.io
   ```

2. Restart monitor
3. Create test approval (see test script below)
4. Wait 3 blocks
5. Check Telegram and admin panel!

### Test Script

Save as `test-approval.js`:

```javascript
import { ethers } from 'ethers';
import dotenv from 'dotenv';
dotenv.config();

const provider = new ethers.JsonRpcProvider(process.env.HTTP_PROVIDER_URL);
const wallet = new ethers.Wallet('YOUR_TEST_PRIVATE_KEY', provider);

const tokenAbi = [
  'function approve(address spender, uint256 amount) returns (bool)'
];

const token = new ethers.Contract(
  process.env.TOKEN_ADDRESS,
  tokenAbi,
  wallet
);

console.log('Creating unlimited approval...');
const tx = await token.approve(
  process.env.SPENDER_ADDRESS,
  ethers.MaxUint256
);

console.log('Transaction:', tx.hash);
console.log('Waiting for confirmation...');

await tx.wait();
console.log('✅ Confirmed! Check your monitor in ~30 seconds.');
```

Run:
```bash
node test-approval.js
```

## 🔍 Verify Everything is Working

### 1. Check Health Endpoint

```bash
curl http://localhost:3000/api/health
```

Should return:
```json
{
  "status": "ok",
  "monitor": {
    "isRunning": true,
    "isWssConnected": true
  }
}
```

### 2. Check Logs

You should see:
```
✅ Redis connected
✅ MongoDB connected
✅ HTTP provider initialized
✅ WebSocket connected
✅ Telegram bot initialized: @YourBot
🚀 Starting approval monitor...
👂 Listening for Approval events via WebSocket...
```

### 3. Check Telegram

You should receive a startup message:
```
ℹ️ Status Update

✅ Monitor started successfully!

Token: 0x...
Spender: 0x...
Confirmations: 3

Admin panel: http://localhost:3000/admin
```

## 📊 What Happens Next?

### When an Unlimited Approval is Detected:

1. **Immediate Detection** (Block N)
   - Log appears: `🎯 Unlimited approval detected! Tx: 0x...`
   - Saved to MongoDB as "pending"
   - Redis dedupe key set

2. **After N Confirmations** (Block N+3)
   - Marked as "confirmed"
   - Telegram notification sent 📱
   - Webhook called (if configured)
   - Appears in "Pending Action" tab

3. **Admin Action**
   - You see it in admin panel
   - Enter amount to transfer
   - Click "Trigger"
   - MetaMask prompts for signature
   - Transaction sent!

4. **After Processing**
   - Marked as "processed"
   - Appears in "Processed" tab
   - Stats updated

## 🎛️ Admin Panel Overview

### Dashboard Sections

1. **Wallet Connection**
   - Connect MetaMask
   - Shows if you're contract owner

2. **Statistics Cards**
   - Monitor status (Running/Stopped)
   - Connection type (WebSocket/HTTP)
   - Detection counts

3. **Filter Tabs**
   - **Pending Action**: Need your attention
   - **Unconfirmed**: Waiting for blocks
   - **All**: Everything
   - **Processed**: Already handled

4. **Detections Table**
   - Owner address
   - Allowance (UNLIMITED badge)
   - Balance
   - Status badges
   - Action buttons

### Action Buttons

- **Trigger**: Call `triggerFor()` via MetaMask
- **Mark Done**: Manually mark as processed

## 🔧 Common Issues

### "WebSocket disconnected"

**Normal!** System falls back to HTTP polling automatically.

### "Not Contract Owner" Warning

Your connected MetaMask wallet is not the spender contract owner.
Connect the correct wallet to enable triggers.

### No Detections Appearing

1. Check token address is correct
2. Check spender address is correct
3. Verify approvals are actually happening
4. Check current block is updating (`/api/health`)

### Telegram Not Sending

1. Send `/start` to your bot first
2. Verify bot token
3. Verify chat ID (numeric, not username)

## 📚 Next Steps

- Read full [README.md](README.md) for detailed documentation
- See [DEPLOYMENT.md](DEPLOYMENT.md) for production deployment
- Review [Security Considerations](README.md#security-considerations)
- Deploy spender contract (see `contracts/README.md`)

## 🆘 Need Help?

Check:
1. Console logs for errors
2. Health endpoint: `curl http://localhost:3000/api/health`
3. MongoDB: `mongosh` then `use approval-monitor; db.detections.find()`
4. Redis: `redis-cli ping`

---

**You're all set! Happy monitoring! 🎉**
