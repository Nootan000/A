# Deployment Guide

This guide covers deploying the Unlimited Approval Monitor system in various environments.

## Replit Deployment

### 1. Environment Variables Setup

In Replit, go to the "Secrets" tab and add the following environment variables:

```env
# Blockchain Configuration
RPC_URL_WS=wss://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID
RPC_URL_HTTP=https://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID
TOKEN_ADDRESS=0x1234567890123456789012345678901234567890
SPENDER_ADDRESS=0x1234567890123456789012345678901234567890
CONFIRMATIONS=12

# Database Configuration (Use Replit's MongoDB)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/approval_monitor

# Redis Configuration (Use Replit's Redis)
REDIS_URL=redis://username:password@redis-host:port

# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_CHAT_ID=your_telegram_chat_id

# Admin Panel Configuration
ADMIN_PASSWORD=your_secure_admin_password
SESSION_SECRET=your_session_secret_key

# Server Configuration
PORT=3000
NODE_ENV=production
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Start the Application

```bash
npm start
```

### 4. Access the Admin Panel

- Open the web preview in Replit
- Navigate to `/admin`
- Use the configured admin password

## VPS/Cloud Server Deployment

### Prerequisites

- Ubuntu 20.04+ or similar Linux distribution
- Node.js 18+
- MongoDB 4.4+
- Redis 6.0+
- Nginx (for reverse proxy)
- SSL certificate (Let's Encrypt recommended)

### 1. Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org

# Install Redis
sudo apt install redis-server

# Install Nginx
sudo apt install nginx

# Install PM2 for process management
sudo npm install -g pm2
```

### 2. Application Deployment

```bash
# Create application directory
sudo mkdir -p /opt/approval-monitor
sudo chown $USER:$USER /opt/approval-monitor
cd /opt/approval-monitor

# Clone repository
git clone <your-repo-url> .

# Install dependencies
npm install --production

# Create environment file
cp .env.example .env
nano .env  # Edit with your configuration

# Create systemd service
sudo nano /etc/systemd/system/approval-monitor.service
```

### 3. Systemd Service Configuration

```ini
[Unit]
Description=Unlimited Approval Monitor
After=network.target mongodb.service redis.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/approval-monitor
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

### 4. Nginx Configuration

```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 5. SSL Certificate (Let's Encrypt)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d your-domain.com

# Test auto-renewal
sudo certbot renew --dry-run
```

### 6. Start Services

```bash
# Start database services
sudo systemctl start mongodb
sudo systemctl start redis-server
sudo systemctl enable mongodb
sudo systemctl enable redis-server

# Start application
sudo systemctl start approval-monitor
sudo systemctl enable approval-monitor

# Start Nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

## Docker Deployment

### 1. Dockerfile

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy application code
COPY . .

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001
USER nodejs

EXPOSE 3000

CMD ["node", "src/index.js"]
```

### 2. Docker Compose

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongodb:27017/approval_monitor
      - REDIS_URL=redis://redis:6379
    depends_on:
      - mongodb
      - redis
    restart: unless-stopped

  mongodb:
    image: mongo:6.0
    volumes:
      - mongodb_data:/data/db
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - app
    restart: unless-stopped

volumes:
  mongodb_data:
  redis_data:
```

### 3. Deploy with Docker

```bash
# Build and start
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## Testing the Deployment

### 1. Health Check

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "services": {
    "blockchain": { "status": "healthy" },
    "mongodb": { "status": "healthy" },
    "redis": { "status": "healthy" }
  }
}
```

### 2. Admin Panel Access

1. Navigate to `http://your-domain.com/admin`
2. Enter admin credentials
3. Connect MetaMask wallet
4. Verify contract owner status

### 3. Simulate Unlimited Approval

To test the system:

1. **Deploy your spender contract** (if not already deployed)
2. **Get the contract address** and update `SPENDER_ADDRESS` in `.env`
3. **Create a test script** to simulate unlimited approval:

```javascript
// test-approval.js
const { ethers } = require('ethers');

async function simulateApproval() {
  const provider = new ethers.JsonRpcProvider('YOUR_RPC_URL');
  const wallet = new ethers.Wallet('YOUR_PRIVATE_KEY', provider);
  
  const tokenContract = new ethers.Contract(
    'TOKEN_ADDRESS',
    ['function approve(address spender, uint256 amount) external'],
    wallet
  );
  
  const tx = await tokenContract.approve(
    'SPENDER_ADDRESS',
    ethers.MaxUint256
  );
  
  console.log('Approval transaction:', tx.hash);
  await tx.wait();
  console.log('Transaction confirmed');
}

simulateApproval().catch(console.error);
```

4. **Run the test**:
   ```bash
   node test-approval.js
   ```

5. **Verify detection**:
   - Check Telegram notifications
   - Check admin panel for new approval
   - Verify database storage

### 4. Test Admin Actions

1. **Connect MetaMask** with the contract owner wallet
2. **Verify ownership** status in admin panel
3. **Click "Trigger"** button for a detected approval
4. **Enter fake amount** and confirm transaction
5. **Mark as processed** after successful execution

## Monitoring and Maintenance

### 1. Log Monitoring

```bash
# View application logs
sudo journalctl -u approval-monitor -f

# View Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### 2. Database Maintenance

```bash
# MongoDB backup
mongodump --uri="mongodb://localhost:27017/approval_monitor" --out=/backup/

# Redis backup
redis-cli BGSAVE
```

### 3. Performance Monitoring

- Monitor `/metrics` endpoint
- Check database performance
- Monitor memory usage
- Set up alerts for critical issues

### 4. Updates

```bash
# Pull latest changes
git pull origin main

# Install new dependencies
npm install

# Restart service
sudo systemctl restart approval-monitor
```

## Security Considerations

1. **Environment Variables**: Never commit `.env` files
2. **Admin Password**: Use strong, unique passwords
3. **IP Whitelisting**: Restrict admin access to known IPs
4. **SSL/TLS**: Always use HTTPS in production
5. **Firewall**: Configure proper firewall rules
6. **Updates**: Keep all dependencies updated
7. **Monitoring**: Set up proper monitoring and alerting

## Troubleshooting

### Common Issues

1. **Port Already in Use**:
   ```bash
   sudo lsof -i :3000
   sudo kill -9 <PID>
   ```

2. **Database Connection Failed**:
   - Check MongoDB/Redis status
   - Verify connection strings
   - Check firewall rules

3. **WebSocket Connection Issues**:
   - Verify RPC endpoint
   - Check network connectivity
   - Review proxy configuration

4. **Telegram Notifications Not Working**:
   - Verify bot token and chat ID
   - Check bot permissions
   - Review retry queue

### Debug Mode

Set `NODE_ENV=development` for detailed logging:

```bash
NODE_ENV=development node src/index.js
```

### Health Check Script

```bash
#!/bin/bash
# health-check.sh

HEALTH_URL="http://localhost:3000/health"
RESPONSE=$(curl -s $HEALTH_URL)
STATUS=$(echo $RESPONSE | jq -r '.status')

if [ "$STATUS" != "healthy" ]; then
    echo "Health check failed: $RESPONSE"
    # Send alert or restart service
    exit 1
else
    echo "Health check passed"
    exit 0
fi
```