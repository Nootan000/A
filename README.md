# Unlimited Approval Monitor

A real-time monitoring system that detects unlimited ERC-20 token approvals for specific spender contracts, sends alerts via Telegram, and provides an admin panel for manual intervention.

## Features

- 🔍 **Real-time Detection**: WebSocket + HTTP polling fallback
- ⏱️ **Confirmation System**: Configurable block confirmations
- 🔄 **Deduplication**: Redis-based duplicate prevention
- 💾 **Persistence**: MongoDB storage with full audit trail
- 📱 **Telegram Alerts**: Rich notifications with inline buttons
- 🌐 **Webhook Support**: HTTP POST notifications
- 🎛️ **Admin Panel**: MetaMask-integrated management interface
- 🔐 **Security**: Password protection and IP whitelisting
- 📊 **Monitoring**: Health checks and metrics
- 🚀 **Production Ready**: Graceful shutdown, error handling, retry logic

## Quick Start

### 1. Environment Setup

Copy the example environment file and configure your settings:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Blockchain Configuration
RPC_URL_WS=wss://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID
RPC_URL_HTTP=https://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID
TOKEN_ADDRESS=0x1234567890123456789012345678901234567890
SPENDER_ADDRESS=0x1234567890123456789012345678901234567890
CONFIRMATIONS=12

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/approval_monitor

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_CHAT_ID=your_telegram_chat_id

# Admin Panel Configuration
ADMIN_PASSWORD=your_secure_admin_password
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Start the Application

```bash
npm start
```

The application will be available at:
- **Admin Panel**: http://localhost:3000/admin
- **Health Check**: http://localhost:3000/health
- **Metrics**: http://localhost:3000/metrics

## Configuration

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `RPC_URL_WS` | WebSocket RPC endpoint | `wss://mainnet.infura.io/v3/...` |
| `RPC_URL_HTTP` | HTTP RPC endpoint | `https://mainnet.infura.io/v3/...` |
| `TOKEN_ADDRESS` | ERC-20 token contract address | `0x1234...` |
| `SPENDER_ADDRESS` | Spender contract address | `0x5678...` |
| `CONFIRMATIONS` | Required block confirmations | `12` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/...` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token | `123456789:ABC...` |
| `TELEGRAM_CHAT_ID` | Telegram chat ID | `-1001234567890` |
| `ADMIN_PASSWORD` | Admin panel password | `secure_password` |

### Optional Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `WEBHOOK_URL` | Webhook endpoint for notifications | - |
| `ADMIN_IP_WHITELIST` | Comma-separated IP whitelist | - |
| `SESSION_SECRET` | Session secret key | Auto-generated |
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment mode | `development` |

## Usage

### Admin Panel

1. **Access**: Navigate to http://localhost:3000/admin
2. **Connect Wallet**: Click "Connect MetaMask" and approve the connection
3. **Verify Ownership**: Ensure your connected wallet is the spender contract owner
4. **Monitor Approvals**: View all detected unlimited approvals
5. **Take Action**: Use "Trigger" button to execute `triggerFor()` calls
6. **Mark Processed**: Mark completed transactions as processed

### API Endpoints

#### Public Endpoints

- `GET /health` - Health check
- `GET /metrics` - System metrics
- `GET /status` - Detailed system status

#### Protected Endpoints (Basic Auth: admin/password)

- `GET /api/approvals` - List approvals with filters
- `GET /api/approvals/:txHash` - Get specific approval
- `POST /api/approvals/:txHash/processed` - Mark as processed
- `GET /api/stats` - Get statistics
- `GET /api/token-info` - Get token information
- `GET /api/token-balance/:address` - Get token balance/allowance

### Telegram Integration

The system sends rich notifications to Telegram with:
- Approval details (owner, allowance, balance)
- Coverage analysis (will cover/won't cover)
- Inline buttons for quick actions
- Direct links to admin panel and transaction explorer

## Architecture

### Components

1. **Blockchain Service**: WebSocket + HTTP polling for event detection
2. **Approval Handler**: Event processing, deduplication, confirmation logic
3. **Notification Service**: Telegram + webhook notifications with retry logic
4. **Admin Panel**: React-like UI with MetaMask integration
5. **Monitoring Service**: Health checks, metrics, alerting
6. **Database Layer**: MongoDB for persistence, Redis for caching

### Data Flow

```
Blockchain Events → WebSocket/HTTP → Approval Handler → Deduplication → Confirmation → Notifications → Admin Panel
```

### Security Features

- Password-protected admin panel
- IP whitelisting support
- Rate limiting on API endpoints
- Input validation and sanitization
- Secure session management
- No private key storage (MetaMask signing only)

## Development

### Project Structure

```
src/
├── config/           # Configuration management
├── database/         # Database clients (MongoDB, Redis)
├── middleware/       # Express middleware
├── models/           # Database models
├── routes/           # API routes
├── services/         # Core business logic
├── views/            # Admin panel HTML
└── index.js          # Application entry point
```

### Running in Development

```bash
npm run dev
```

### Testing

```bash
npm test
```

## Production Deployment

### Prerequisites

- Node.js 18+ 
- MongoDB 4.4+
- Redis 6.0+
- HTTPS certificate (for production)

### Deployment Steps

1. **Server Setup**:
   ```bash
   # Install Node.js, MongoDB, Redis
   sudo apt update
   sudo apt install nodejs npm mongodb redis-server
   
   # Start services
   sudo systemctl start mongodb
   sudo systemctl start redis-server
   ```

2. **Application Setup**:
   ```bash
   # Clone and install
   git clone <repository>
   cd unlimited-approval-monitor
   npm install --production
   
   # Configure environment
   cp .env.example .env
   # Edit .env with production values
   ```

3. **Process Management**:
   ```bash
   # Using PM2
   npm install -g pm2
   pm2 start src/index.js --name "approval-monitor"
   pm2 startup
   pm2 save
   ```

4. **Reverse Proxy** (Nginx):
   ```nginx
   server {
       listen 443 ssl;
       server_name your-domain.com;
       
       ssl_certificate /path/to/cert.pem;
       ssl_certificate_key /path/to/key.pem;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

### Monitoring

- **Health Check**: `GET /health`
- **Metrics**: `GET /metrics`
- **Logs**: Check application logs for errors
- **Database**: Monitor MongoDB and Redis performance

## Troubleshooting

### Common Issues

1. **WebSocket Connection Failed**:
   - Check RPC endpoint URL
   - Verify network connectivity
   - System will fallback to HTTP polling

2. **Database Connection Issues**:
   - Verify MongoDB/Redis are running
   - Check connection strings
   - Review firewall settings

3. **Telegram Notifications Not Working**:
   - Verify bot token and chat ID
   - Check bot permissions
   - Review retry queue in metrics

4. **MetaMask Integration Issues**:
   - Ensure MetaMask is installed
   - Check if wallet is connected
   - Verify contract owner status

### Debug Mode

Set `NODE_ENV=development` for detailed logging and error messages.

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review application logs
3. Check health endpoint status
4. Create an issue in the repository