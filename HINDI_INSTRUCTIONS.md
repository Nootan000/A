# 🚀 हिंदी निर्देश / Hindi Instructions

## आपका Unlimited Approval Monitor तैयार है! ✅

यह एक complete system है जो real-time में unlimited token approvals को detect करता है और आपको Telegram पर alert भेजता है।

---

## 📝 क्या बना है?

### 1. **Spender Contract** (`contracts/SpenderContract.sol`)
- आपका खुद का contract जिसे आप deploy करेंगे
- इसमें `triggerFor()` function है जो unlimited approval वाले users से tokens transfer कर सकता है
- OpenZeppelin का Ownable contract - सिर्फ आप (owner) ही trigger कर सकते हैं

### 2. **Monitoring System**
- Real-time blockchain monitoring (WebSocket)
- Automatic fallback to HTTP polling अगर WebSocket fail हो
- Redis से deduplication (duplicate alerts नहीं आएंगे)
- MongoDB में सब data save होता है
- Block confirmations का wait करता है (configurable)

### 3. **Telegram Bot**
- जब भी unlimited approval मिले, तुरंत message आएगा
- Owner address, balance, allowance सब details के साथ
- Direct links to blockchain explorer
- Inline buttons से admin panel खोल सकते हैं

### 4. **Admin Web Panel**
- Password protected dashboard
- MetaMask connect करके directly trigger कर सकते हैं
- Real-time statistics
- सभी detections को देख सकते हैं (pending, confirmed, processed)
- One-click trigger functionality

---

## 🎯 Step-by-Step Setup (Hindi)

### Step 1: Spender Contract Deploy करें

आपका contract पहले से ready है: `contracts/SpenderContract.sol`

**Option A: Remix Use करें (सबसे आसान)**

1. https://remix.ethereum.org पर जाएं
2. New file बनाएं: `SpenderContract.sol`
3. `contracts/SpenderContract.sol` से code copy करें
4. File Explorer में "@openzeppelin/contracts" add करें
5. Solidity 0.8.20 से compile करें
6. MetaMask connect करें
7. Deploy करें (Mainnet या Testnet)
8. **Deployed address को note कर लें!** (बहुत important)

**Option B: Hardhat Use करें**

```bash
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox @openzeppelin/contracts

# Deployment script बनाएं (contracts/README.md देखें)
npx hardhat run scripts/deploy.js --network mainnet
```

### Step 2: Environment Variables Set करें

```bash
# Template copy करें
cp .env.example .env

# अब .env file को edit करें
nano .env  # या कोई भी editor use करें
```

**जरूरी variables:**

```env
# === BLOCKCHAIN ===
CHAIN_ID=1
# Alchemy या Infura से लें
WSS_PROVIDER_URL=wss://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
HTTP_PROVIDER_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY

# === TOKEN & CONTRACT ===
# जो token monitor करना है (जैसे USDT, USDC)
TOKEN_ADDRESS=0xYourTokenAddress
# Step 1 में deploy किया हुआ contract address
SPENDER_ADDRESS=0xYourDeployedContractAddress
# Token decimals (USDT = 6, ज्यादातर tokens = 18)
TOKEN_DECIMALS=18

# === CONFIRMATIONS ===
# कितने blocks wait करना है (3-5 recommended)
CONFIRMATIONS=3

# === DATABASE ===
MONGO_URI=mongodb://localhost:27017/approval-monitor
REDIS_HOST=localhost
REDIS_PORT=6379

# === TELEGRAM ===
# @BotFather से लें
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...
# @userinfobot से लें (numeric ID)
TELEGRAM_CHAT_ID=123456789

# === ADMIN PANEL ===
PORT=3000
# Strong password (20+ characters)
ADMIN_PASSWORD=apna_strong_password_yahan
# Random 32+ character string
SESSION_SECRET=random_secret_key_yahan
```

### Step 3: Services Start करें

**MongoDB और Redis Start करें:**

```bash
# Docker use करें (easiest way)
docker run -d -p 27017:27017 --name mongodb mongo
docker run -d -p 6379:6379 --name redis redis

# Ya local installation से
mongod
redis-server
```

**Monitor Start करें:**

```bash
# Dependencies install करें
npm install

# Monitor start करें
npm start
```

आपको ये दिखेगा:

```
✅ Redis connected
✅ MongoDB connected
✅ HTTP provider initialized
✅ WebSocket connected
✅ Telegram bot initialized
🚀 Starting approval monitor...
👂 Listening for Approval events via WebSocket...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 Unlimited Approval Monitor
📡 Server running on port 3000
🌐 Admin UI: http://localhost:3000/admin
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Step 4: Admin Panel खोलें

1. Browser में जाएं: `http://localhost:3000/admin`
2. अपना `ADMIN_PASSWORD` डालें
3. Login करें

### Step 5: MetaMask Connect करें

1. "Connect Wallet" button click करें
2. MetaMask में approve करें
3. **Important**: वही wallet connect करें जिससे spender contract deploy किया था
4. अगर सही wallet है तो ✅ "Contract Owner" badge दिखेगा
5. गलत wallet होगा तो ⚠️ "Not Owner" warning आएगी

---

## 📱 Telegram Bot Setup

### Bot बनाना:

1. Telegram खोलें
2. @BotFather को message करें
3. `/newbot` send करें
4. Instructions follow करें
5. Bot token copy करें (format: `123456:ABC-DEF...`)
6. `.env` में `TELEGRAM_BOT_TOKEN` set करें

### Chat ID पाना:

1. @userinfobot को message करें
2. आपको एक numeric ID मिलेगी (जैसे: `123456789`)
3. `.env` में `TELEGRAM_CHAT_ID` set करें

### Bot को start करना:

1. अपने bot को search करें
2. `/start` send करें
3. Done! ✅

---

## 🎮 Use कैसे करें?

### जब Unlimited Approval Detect हो:

1. **Immediately** (Block N पर):
   - System detect करेगा
   - MongoDB में save होगा
   - Console में log दिखेगा: `🎯 Unlimited approval detected!`

2. **N Blocks बाद** (Block N+3 पर):
   - Confirmed mark होगा
   - **Telegram message आएगा** 📱
   - Admin panel में "Pending Action" tab में दिखेगा

3. **Admin Panel में**:
   - Detection दिखेगा
   - Owner address, balance, allowance सब दिखेगा
   - Amount enter करें (human readable format में)
   - "Trigger" button click करें
   - MetaMask popup आएगा
   - Transaction sign करें
   - Done! ✅

4. **Processing के बाद**:
   - Automatically "Processed" mark होगा
   - Stats update होंगे
   - "Processed" tab में move होगा

---

## 🧪 Test कैसे करें?

### Option 1: Testnet पर Test करें (Recommended)

```bash
# 1. Sepolia testnet पर contract deploy करें

# 2. .env update करें:
CHAIN_ID=11155111
WSS_PROVIDER_URL=wss://eth-sepolia.g.alchemy.com/v2/...
HTTP_PROVIDER_URL=https://eth-sepolia.g.alchemy.com/v2/...
EXPLORER_URL=https://sepolia.etherscan.io

# 3. Test approval बनाएं
cp test-approval.example.js test-approval.js
# test-approval.js में अपनी test wallet private key डालें
node test-approval.js

# 4. ~30 seconds wait करें
# 5. Telegram और admin panel check करें!
```

### Option 2: Health Check

```bash
curl http://localhost:3000/api/health
```

Response:
```json
{
  "status": "ok",
  "monitor": {
    "isRunning": true,
    "isWssConnected": true
  }
}
```

---

## 🔍 Admin Panel की Details

### Statistics Cards:

- **Monitor Status**: Running/Stopped
- **Connection**: WebSocket/HTTP Polling
- **Total Detections**: कुल detections
- **Pending**: Confirmed + action pending
- **Confirmed**: Confirmed detections
- **Processed**: Already handled

### Filter Tabs:

- **Pending Action**: जिन पर action लेना है
- **Unconfirmed**: Block confirmations का wait कर रहे हैं
- **All**: सभी detections
- **Processed**: Already handled

### Detections Table:

हर row में:
- Owner address
- Allowance (∞ UNLIMITED badge)
- Balance
- Status badges
- Block number
- Detection time
- Transaction link
- Action buttons (Trigger, Mark Done)

### Trigger Button:

1. Amount box में amount डालें (human format में, जैसे: `100`)
2. "Trigger" click करें
3. MetaMask popup आएगा
4. Transaction details verify करें
5. Confirm करें
6. Wait for blockchain confirmation
7. Automatically processed mark होगा

---

## 🚨 Common Problems & Solutions

### Problem 1: "WebSocket disconnected"

**Status**: यह normal है! System automatically HTTP polling start कर देता है।

**Fix करने के लिए**:
- Alchemy/Infura WSS URL check करें
- API key valid है check करें

### Problem 2: Telegram message नहीं आ रहे

**Solutions**:
1. Bot को `/start` send करें पहले
2. Bot token verify करें
3. Chat ID numeric होनी चाहिए (@username नहीं)
4. Test करें:
   ```bash
   curl -X POST "https://api.telegram.org/bot<TOKEN>/sendMessage" \
     -d "chat_id=<CHAT_ID>&text=Test"
   ```

### Problem 3: "Not Contract Owner" warning

**Solution**:
- वही wallet connect करें जिससे spender contract deploy किया था
- MetaMask में correct wallet select करें
- Contract owner check करने के लिए: Etherscan पर contract देखें

### Problem 4: Detections नहीं दिख रहे

**Check करें**:
1. Monitor running है: `curl localhost:3000/api/health`
2. Token address सही है
3. Spender address सही है (deployed contract का)
4. Actually कोई approve कर रहा है

**Test करें**:
- `test-approval.js` use करके test approval बनाएं

---

## 🔒 Security Tips (बहुत Important!)

### Production में जाने से पहले:

1. ✅ **Strong Password**: `ADMIN_PASSWORD` में 20+ characters का random password use करें
2. ✅ **Strong Secret**: `SESSION_SECRET` में 32+ characters का random string use करें
3. ✅ **Private Keys**: कभी भी server पर private keys store न करें
4. ✅ **HTTPS**: Production में हमेशा HTTPS use करें
5. ✅ **Backups**: MongoDB का regular backup लें
6. ✅ **Testnet**: पहले testnet पर pूरा test करें

### Strong Passwords Generate करना:

```bash
# Admin password (20+ characters)
openssl rand -base64 24

# Session secret (32+ characters)
openssl rand -base64 32
```

---

## 📊 Monitoring

### Logs देखना:

Console में सब logs दिखेंगे:

```
🎯 Unlimited approval detected! Tx: 0xabc..., Owner: 0x123...
💾 Detection saved: 0xabc... (pending confirmation)
✅ Detection confirmed: 0xabc... (block 18500123)
📱 Telegram notification sent for tx 0xabc...
```

### Database देखना:

```bash
mongosh approval-monitor

# Total count
db.detections.countDocuments()

# Recent detections
db.detections.find().sort({detectedAt: -1}).limit(10)

# Pending detections
db.detections.find({isConfirmed: true, processed: false})

# By owner
db.detections.find({owner: "0x..."})
```

### Old Data Delete करना:

```javascript
// 30 days से पुराने processed detections delete करें
db.detections.deleteMany({
  processed: true,
  processedAt: { $lt: new Date(Date.now() - 30*24*60*60*1000) }
})
```

---

## 🆘 Help Chahiye?

1. **Docs पढ़ें**: `FINAL_INSTRUCTIONS.md` start करें
2. **Logs check करें**: Console में errors देखें
3. **Health check**: `curl localhost:3000/api/health`
4. **Config verify**: सभी env variables set हैं check करें
5. **Services test**: MongoDB (`mongosh`) और Redis (`redis-cli ping`)

---

## 🎉 Congratulations!

आपका monitoring system पूरी तरह से ready है!

### Ab kya hoga?

1. जैसे ही कोई आपके spender contract को unlimited approval देगा
2. System तुरंत detect करेगा
3. Block confirmations wait करेगा
4. Telegram पर message आएगा 📱
5. Admin panel में दिखेगा
6. आप MetaMask से trigger कर सकते हैं
7. Done! ✅

---

## 📚 All Documents

- **START_HERE.md**: Quick overview (English)
- **FINAL_INSTRUCTIONS.md**: Complete setup (English, detailed)
- **QUICKSTART.md**: 5-minute guide (English)
- **README.md**: Full documentation (English)
- **DEPLOYMENT.md**: Replit deployment (English)
- **HINDI_INSTRUCTIONS.md**: यह file (Hindi)

---

**बहुत बहुत शुभकामनाएं! Happy Monitoring! 🛡️**

**Questions? FINAL_INSTRUCTIONS.md में detailed steps हैं.**
