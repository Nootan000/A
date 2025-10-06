# Quick Deployment Guide

## 🚀 Replit Deployment

### 1. Set Environment Variables in Replit Secrets

Go to your Replit project → Secrets tab and add these variables:

```
RPC_URL_WS=wss://mainnet.infura.io/v3/YOUR_PROJECT_ID
RPC_URL_HTTP=https://mainnet.infura.io/v3/YOUR_PROJECT_ID
TOKEN_ADDRESS=0xA0b86a33E6441b8C4C8C0C4C8C0C4C8C0C4C8C0C
SPENDER_ADDRESS=0xB1c97d44E6441b8C4C8C0C4C8C0C4C8C0C4C8C0C
CONFIRMATIONS=3
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/approval_monitor
REDIS_URL=redis://username:password@redis-host:6379
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=-1001234567890
ADMIN_PASSWORD=your_secure_password_here
SESSION_SECRET=your_session_secret_key
```

### 2. Install and Start

```bash
npm install
npm start
```

### 3. Access Admin Panel

- **Admin Panel**: `https://your-repl-url.repl.co/admin`
- **Health Check**: `https://your-repl-url.repl.co/api/health`

## 🔧 Local Development

### 1. Setup

```bash
# Run setup script
./scripts/setup.sh

# Or manually:
cp .env.example .env
# Edit .env with your configuration
npm install
```

### 2. Start Services

```bash
# Terminal 1: MongoDB
mongod

# Terminal 2: Redis
redis-server

# Terminal 3: Application
npm start
```

### 3. Test Deployment

```bash
./scripts/test-deployment.sh
```

## 🐳 Docker Deployment

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## 📱 Testing the System

### 1. Deploy Your Spender Contract

Deploy your spender contract to mainnet and note the address.

### 2. Configure Environment

Update `.env` with your spender contract address:

```env
SPENDER_ADDRESS=0xYourDeployedSpenderContract
```

### 3. Simulate Unlimited Approval

1. Connect MetaMask to mainnet
2. Go to your token contract on Etherscan
3. Call `approve(spenderAddress, 0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff)`
4. Wait for confirmation

### 4. Verify Detection

1. Check Telegram for notification
2. Open admin panel: `http://localhost:3000/admin`
3. Login with your admin password
4. Connect MetaMask (spender contract owner wallet)
5. Click "Trigger" button to execute `triggerFor()`
6. Mark as processed

## 🔍 Monitoring

### Health Endpoints

- **Health**: `GET /api/health`
- **Metrics**: `GET /api/metrics`

### Logs

- **Console**: Development logs
- **Files**: Production logs in `logs/` directory

### Key Metrics

- Total detections
- Pending/confirmed/processed counts
- Blockchain sync status
- Notification delivery rates

## 🛠️ Troubleshooting

### Common Issues

1. **WebSocket Disconnection**
   - System auto-falls back to HTTP polling
   - Check RPC provider stability

2. **Database Connection**
   - Ensure MongoDB/Redis are running
   - Check connection strings

3. **Telegram Notifications**
   - Verify bot token and chat ID
   - Check bot permissions

4. **MetaMask Integration**
   - Ensure connected wallet is spender contract owner
   - Check network (mainnet)

### Debug Mode

```bash
NODE_ENV=development npm start
```

## 🔐 Security Notes

- Use strong admin password
- Enable IP whitelisting in production
- Use HTTPS for admin panel
- Never store private keys on server
- All admin actions require MetaMask signature

## 📊 Production Checklist

- [ ] Environment variables configured
- [ ] Database and Redis running
- [ ] RPC endpoints stable
- [ ] Telegram bot configured
- [ ] Admin password set
- [ ] HTTPS enabled
- [ ] IP whitelisting configured
- [ ] Monitoring setup
- [ ] Backup strategy
- [ ] Log rotation configured

---

**Ready to monitor unlimited approvals! 🚨**