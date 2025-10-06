# 🚀 Deployment Guide: Replit

This guide will walk you through deploying the Unlimited Approval Monitor on Replit.

## ✅ Prerequisites

- Replit account
- Deployed spender contract (see `contracts/README.md`)
- Telegram bot token and chat ID
- Ethereum RPC provider (Alchemy/Infura)
- MetaMask wallet (for admin use)

## 📋 Step-by-Step Deployment

### 1. Import to Replit

1. Go to [Replit](https://replit.com)
2. Click "Create Repl"
3. Select "Import from GitHub"
4. Paste your repository URL
5. Click "Import from GitHub"

### 2. Configure Replit Secrets

Click the "Secrets" icon (🔒) in the left sidebar and add these secrets:

#### Required Secrets

```
CHAIN_ID=1
WSS_PROVIDER_URL=wss://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
HTTP_PROVIDER_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
TOKEN_ADDRESS=0xYourTokenAddress
SPENDER_ADDRESS=0xYourSpenderAddress
TOKEN_DECIMALS=18
CONFIRMATIONS=3
MONGO_URI=mongodb://localhost:27017/approval-monitor
REDIS_HOST=localhost
REDIS_PORT=6379
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
PORT=3000
ADMIN_PASSWORD=your_strong_password
SESSION_SECRET=random_32_char_string_minimum
EXPLORER_URL=https://etherscan.io
POLL_INTERVAL=15000
POLL_CHUNK_SIZE=1000
```

#### Optional Secrets

```
WEBHOOK_URL=https://your-webhook.com/endpoint
WEBHOOK_MAX_RETRIES=3
WEBHOOK_RETRY_DELAY=1000
START_BLOCK=18000000
REDIS_PASSWORD=
REDIS_TTL=86400
```

### 3. Set Up Replit Database

Replit provides free Redis and MongoDB through extensions:

1. Click "Add Extension" in left sidebar
2. Search for "Replit Database"
3. Install and configure

Or use external services:
- [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) (free tier)
- [Redis Cloud](https://redis.com/try-free/) (free tier)

Update secrets with external URLs:
```
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/approval-monitor
REDIS_HOST=redis-12345.c1.us-east-1-1.ec2.cloud.redislabs.com
REDIS_PORT=12345
REDIS_PASSWORD=yourpassword
```

### 4. Configure Replit Run Command

Edit `.replit` file:

```toml
run = "npm start"
entrypoint = "src/index.js"

[env]
NODE_ENV = "production"

[nix]
channel = "stable-22_11"

[packager]
language = "nodejs"

[packager.features]
packageSearch = true
guessImports = true
enabledForHosting = false

[languages.javascript]
pattern = "**/*.{js,jsx,mjs,cjs}"
syntax = "javascript"

[languages.javascript.languageServer]
start = "typescript-language-server --stdio"

[deployment]
run = ["sh", "-c", "npm start"]
deploymentTarget = "cloudrun"
```

### 5. Install Dependencies

In the Replit shell:

```bash
npm install
```

### 6. Start the Monitor

Click the "Run" button at the top.

You should see:
```
✅ Redis connected
✅ MongoDB connected
✅ HTTP provider initialized
✅ WebSocket connected
✅ Telegram bot initialized
🚀 Starting approval monitor...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 Unlimited Approval Monitor
📡 Server running on port 3000
🌐 Admin UI: https://your-repl.repl.co/admin
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### 7. Access Admin Panel

1. Click "Open in new tab" or go to your Repl URL
2. The admin panel will load
3. Login with your `ADMIN_PASSWORD`

### 8. Test the Setup

#### Test 1: Health Check

```bash
curl https://your-repl.repl.co/api/health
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

#### Test 2: Admin Login

1. Open admin panel
2. Enter password
3. Should see dashboard with stats

#### Test 3: MetaMask Connection

1. Click "Connect Wallet"
2. Approve in MetaMask
3. Should see "✓ Contract Owner" or "⚠ Not Owner"

## 🔧 Troubleshooting

### Port Already in Use

Replit automatically assigns ports. If you see errors:
1. Change `PORT` in Secrets to a different value (e.g., 8080)
2. Restart the Repl

### MongoDB Connection Issues

If using MongoDB Atlas:
1. Whitelist `0.0.0.0/0` in Network Access (Atlas allows all)
2. Create database user with read/write permissions
3. Use connection string format: `mongodb+srv://...`

### Redis Connection Issues

If using Redis Cloud:
1. Copy connection details from Redis Cloud dashboard
2. Update `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
3. Ensure TLS is disabled or configured correctly

### WebSocket Connection Fails

```
⚠️  WebSocket disconnected, starting HTTP poller
```

This is normal! The system falls back to HTTP polling automatically.

To fix WebSocket issues:
1. Verify Alchemy/Infura WSS URL is correct
2. Check API key is valid and not rate-limited
3. Some networks may block WebSockets (polling works fine)

### Telegram Notifications Not Working

1. Verify bot token: Send `/start` to your bot
2. Get chat ID:
   - Message @userinfobot on Telegram
   - Use the numeric ID (not username)
3. Test bot manually:
   ```bash
   curl -X POST "https://api.telegram.org/bot<TOKEN>/sendMessage" \
     -d "chat_id=<CHAT_ID>&text=Test"
   ```

## 🌐 Custom Domain (Optional)

To use a custom domain with Replit:

1. Upgrade to Replit Hacker plan
2. Go to your Repl settings
3. Add custom domain
4. Update DNS records as instructed
5. Update Telegram message links to use your domain

## 🔒 Security Hardening

### 1. Strong Passwords

Generate strong passwords:
```bash
# Admin password (20+ characters)
openssl rand -base64 24

# Session secret (32+ characters)
openssl rand -base64 32
```

### 2. IP Allowlist (Replit Hacker Plan)

Add to `src/index.js` before routes:

```javascript
const allowlist = ['YOUR_IP_ADDRESS'];

app.use((req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (!allowlist.includes(ip)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
});
```

### 3. HTTPS Only

Replit provides HTTPS by default. Ensure session cookie is secure:

In `src/index.js`, update session config:
```javascript
cookie: {
  secure: true, // HTTPS only
  httpOnly: true,
  maxAge: 24 * 60 * 60 * 1000,
}
```

## 📊 Monitoring Your Monitor

### Uptime Monitoring

Use a service like [UptimeRobot](https://uptimerobot.com/) to monitor:
- URL: `https://your-repl.repl.co/api/health`
- Interval: 5 minutes
- Alert on: HTTP errors or timeout

### Replit Always-On

To keep your Repl running 24/7:
1. Upgrade to Replit Hacker plan
2. Enable "Always On" in Repl settings

Alternative (free):
- Use a cron job to ping your Repl every 5 minutes
- Deploy on a VPS instead (see README.md)

## 🔄 Updates and Maintenance

### Updating Code

1. Make changes in Replit editor
2. Click "Run" to restart
3. Monitor logs for errors

### Database Maintenance

**View detections:**
```bash
# In Replit shell
mongosh $MONGO_URI

# Count documents
use approval-monitor
db.detections.countDocuments()

# View recent
db.detections.find().sort({detectedAt: -1}).limit(10)
```

**Clear old data:**
```javascript
// Delete processed detections older than 30 days
db.detections.deleteMany({
  processed: true,
  processedAt: { $lt: new Date(Date.now() - 30*24*60*60*1000) }
})
```

### Viewing Logs

Logs appear in Replit console. To save logs:

```bash
npm start 2>&1 | tee monitor.log
```

## 🧪 Testing Before Production

### Test on Sepolia Testnet

1. Deploy spender contract on Sepolia
2. Update secrets:
   ```
   CHAIN_ID=11155111
   WSS_PROVIDER_URL=wss://eth-sepolia.g.alchemy.com/v2/...
   HTTP_PROVIDER_URL=https://eth-sepolia.g.alchemy.com/v2/...
   TOKEN_ADDRESS=<testnet_token>
   SPENDER_ADDRESS=<testnet_spender>
   EXPLORER_URL=https://sepolia.etherscan.io
   ```
3. Get testnet ETH from faucet
4. Create test approvals
5. Verify detections appear in admin panel

### Simulate Unlimited Approval

Create a simple script to approve:

```javascript
// test-approve.js
import { ethers } from 'ethers';

const provider = new ethers.JsonRpcProvider(process.env.HTTP_PROVIDER_URL);
const wallet = new ethers.Wallet(process.env.TEST_PRIVATE_KEY, provider);

const tokenAbi = ['function approve(address spender, uint256 amount)'];
const token = new ethers.Contract(process.env.TOKEN_ADDRESS, tokenAbi, wallet);

// Approve unlimited
const tx = await token.approve(process.env.SPENDER_ADDRESS, ethers.MaxUint256);
console.log('Approval tx:', tx.hash);
await tx.wait();
console.log('Confirmed! Check your monitor.');
```

Run:
```bash
node test-approve.js
```

## 📞 Support

If you encounter issues:

1. Check Replit console logs
2. Test health endpoint
3. Verify all secrets are set correctly
4. Review troubleshooting section
5. Check MongoDB/Redis connectivity

---

**Your monitor is now live! 🎉**

Open the admin panel and wait for unlimited approvals to be detected.
