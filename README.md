# Unlimited Approval Monitor

A real-time monitoring system that detects unlimited ERC-20 token approvals for specific spender contracts, sends alerts via Telegram, and provides an admin panel for manual intervention.

## Features

- 🔍 **Real-time Monitoring**: WebSocket + HTTP polling fallback
- 🚨 **Instant Alerts**: Telegram notifications with detailed information
- 🛡️ **Admin Panel**: Web UI with MetaMask integration for manual triggers
- 🔄 **Auto-reconnect**: Robust connection handling with exponential backoff
- 📊 **Health Monitoring**: Built-in health checks and metrics
- 🔐 **Secure**: Password-protected admin panel with IP whitelisting
- 📈 **Scalable**: Redis deduplication and MongoDB persistence

## Quick Start

### 1. Environment Setup

Copy the example environment file and configure your settings:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Blockchain Configuration
RPC_URL_WS=wss://mainnet.infura.io/v3/YOUR_PROJECT_ID
RPC_URL_HTTP=https://mainnet.infura.io/v3/YOUR_PROJECT_ID
TOKEN_ADDRESS=0xA0b86a33E6441b8C4C8C0C4C8C0C4C8C0C4C8C0C
SPENDER_ADDRESS=0xB1c97d44E6441b8C4C8C0C4C8C0C4C8C0C4C8C0C
CONFIRMATIONS=3

# Database
MONGODB_URI=mongodb://localhost:27017/approval_monitor

# Redis
REDIS_URL=redis://localhost:6379

# Telegram Bot
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_CHAT_ID=your_telegram_chat_id

# Admin Panel
ADMIN_PASSWORD=your_secure_admin_password
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Start Services

Make sure you have MongoDB and Redis running:

```bash
# Start MongoDB (if not running)
mongod

# Start Redis (if not running)
redis-server

# Start the application
npm start
```

### 4. Access Admin Panel

Open your browser and navigate to:
- **Admin Panel**: http://localhost:3000/admin
- **Health Check**: http://localhost:3000/api/health
- **Metrics**: http://localhost:3000/api/metrics

## Configuration

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `RPC_URL_WS` | WebSocket RPC endpoint | `wss://mainnet.infura.io/v3/...` |
| `RPC_URL_HTTP` | HTTP RPC endpoint | `https://mainnet.infura.io/v3/...` |
| `TOKEN_ADDRESS` | ERC-20 token contract address | `0xA0b86a33E6441b8C4C8C0C4C8C0C4C8C0C4C8C0C` |
| `SPENDER_ADDRESS` | Spender contract address to monitor | `0xB1c97d44E6441b8C4C8C0C4C8C0C4C8C0C4C8C0C` |
| `CONFIRMATIONS` | Number of confirmations required | `3` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/approval_monitor` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token | `123456789:ABCdefGHIjklMNOpqrsTUVwxyz` |
| `TELEGRAM_CHAT_ID` | Telegram chat ID for notifications | `-1001234567890` |
| `ADMIN_PASSWORD` | Admin panel password | `your_secure_password` |

### Optional Configuration

| Variable | Description | Default |
|----------|-------------|---------|
| `WEBHOOK_URL` | Webhook endpoint for notifications | - |
| `ADMIN_IP_WHITELIST` | Comma-separated IP addresses | - |
| `HEALTH_CHECK_INTERVAL` | Health check interval (ms) | `30000` |
| `POLL_INTERVAL` | HTTP polling interval (ms) | `5000` |
| `MAX_POLL_CHUNK_SIZE` | Max blocks per poll | `1000` |
| `REDIS_DEDUPE_TTL` | Deduplication TTL (seconds) | `86400` |

## Usage

### Admin Panel

1. **Login**: Use the password configured in `ADMIN_PASSWORD`
2. **Connect Wallet**: Click "Connect MetaMask" and connect the spender contract owner wallet
3. **Monitor Approvals**: View all detected unlimited approvals in real-time
4. **Trigger Actions**: Use the "Trigger" button to execute `triggerFor()` on the spender contract
5. **Mark Processed**: Mark processed approvals to clean up the interface

### Telegram Notifications

When an unlimited approval is detected and confirmed:

- 📱 **Instant Alert**: Detailed message with all relevant information
- 🔗 **Quick Actions**: Inline buttons to open admin panel or mark as processed
- 📊 **Rich Data**: Owner address, allowance, balance, unlimited status, etc.

### API Endpoints

#### Health Check
```bash
GET /api/health
```

Returns system health status including blockchain connection, Redis status, and detection counts.

#### Metrics
```bash
GET /api/metrics
```

Returns detailed metrics about the monitoring system.

#### Admin API
```bash
# Get approvals
GET /api/admin/approvals?page=1&limit=50&status=all

# Mark as processed
POST /api/admin/mark-processed
Content-Type: application/json
{ "txHash": "0x..." }

# Get spender info
GET /api/admin/spender-info
```

## Architecture

### Components

1. **BlockchainService**: Handles WebSocket and HTTP polling
2. **MonitorService**: Orchestrates monitoring and event handling
3. **RedisService**: Manages deduplication and caching
4. **NotificationService**: Sends Telegram and webhook notifications
5. **AdminPanel**: Web UI with MetaMask integration

### Event Flow

1. **Detection**: WebSocket/HTTP detects approval events
2. **Filtering**: Filter by spender address and unlimited value
3. **Deduplication**: Redis SETNX prevents duplicate processing
4. **Storage**: Save to MongoDB with pending status
5. **Confirmation**: Wait for required confirmations
6. **Notification**: Send Telegram/webhook alerts
7. **Admin Action**: Manual trigger via MetaMask signature

### Database Schema

```javascript
{
  txHash: String,           // Transaction hash (unique)
  owner: String,            // Token owner address
  spender: String,          // Spender contract address
  value: String,            // Approval value (raw)
  decimals: Number,         // Token decimals
  blockNumber: Number,      // Block number
  detectedAt: Date,         // Detection timestamp
  confirmedAt: Date,        // Confirmation timestamp
  processed: Boolean,       // Admin processed flag
  unlimited: Boolean,       // Is unlimited approval
  willCover: Boolean,       // Allowance >= balance
  balance: {                // Token balance
    raw: String,
    human: String
  },
  allowance: {              // Token allowance
    raw: String,
    human: String
  }
}
```

## Security Considerations

- 🔐 **Admin Authentication**: Strong password required
- 🛡️ **IP Whitelisting**: Restrict admin access by IP
- 🔒 **HTTPS**: Use HTTPS in production
- 🚫 **No Private Keys**: Admin actions require MetaMask signature
- ⏱️ **Rate Limiting**: API endpoints are rate-limited
- 🔍 **Input Validation**: All inputs are validated and sanitized

## Monitoring & Maintenance

### Health Checks

The system provides comprehensive health monitoring:

- Blockchain connection status
- WebSocket connectivity
- Redis connection status
- Detection counts and processing status
- Last processed block number

### Logs

- **Console**: Development logs with colors
- **Files**: Production logs in `logs/` directory
- **Structured**: JSON format for easy parsing

### Metrics

Track key performance indicators:

- Total detections
- Pending/confirmed/processed counts
- Blockchain sync status
- Notification delivery rates

## Troubleshooting

### Common Issues

1. **WebSocket Disconnection**
   - System automatically falls back to HTTP polling
   - Check RPC provider stability
   - Monitor reconnection attempts

2. **Database Connection**
   - Ensure MongoDB is running
   - Check connection string format
   - Verify network connectivity

3. **Redis Issues**
   - Ensure Redis is running
   - Check memory usage
   - Monitor connection pool

4. **Telegram Notifications**
   - Verify bot token and chat ID
   - Check bot permissions
   - Monitor API rate limits

### Debug Mode

Set `NODE_ENV=development` for detailed logging and debugging information.

## Development

### Project Structure

```
src/
├── config/           # Configuration management
├── models/           # Database models
├── services/         # Core business logic
├── routes/           # API routes
├── utils/            # Utility functions
└── server.js         # Main server file

public/
└── admin.html        # Admin panel frontend
```

### Adding Features

1. **New Notifications**: Extend `NotificationService`
2. **Database Fields**: Update `ApprovalDetection` model
3. **API Endpoints**: Add routes in `routes/` directory
4. **UI Components**: Modify `public/admin.html`

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:

1. Check the troubleshooting section
2. Review logs for error messages
3. Verify configuration settings
4. Test with a small testnet deployment first

---

**⚠️ Important**: This system monitors for unlimited approvals and provides manual intervention capabilities. Ensure you have proper authorization and security measures in place before deploying to production.