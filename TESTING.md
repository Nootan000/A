# Testing Guide

This guide covers testing the Unlimited Approval Monitor system to ensure it works correctly.

## Prerequisites

Before testing, ensure you have:

1. **Deployed spender contract** with the following interface:
   ```solidity
   contract SpenderContract {
       address public owner;
       
       function triggerFor(address user, uint256 amount) external {
           // Your implementation
       }
   }
   ```

2. **Test environment** with:
   - Node.js 18+
   - MongoDB running
   - Redis running
   - Valid RPC endpoints
   - Telegram bot configured

## Quick Test Setup

### 1. Environment Configuration

Create a `.env` file with test configuration:

```env
# Test Configuration
RPC_URL_WS=wss://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID
RPC_URL_HTTP=https://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID
TOKEN_ADDRESS=0xA0b86a33E6441c8C06dDDC5a6c4C4C4C4C4C4C4C4  # USDC on mainnet
SPENDER_ADDRESS=0xYOUR_DEPLOYED_SPENDER_CONTRACT_ADDRESS
CONFIRMATIONS=1  # Use 1 for testing

# Database
MONGODB_URI=mongodb://localhost:27017/approval_monitor_test
REDIS_URL=redis://localhost:6379

# Notifications
TELEGRAM_BOT_TOKEN=your_test_bot_token
TELEGRAM_CHAT_ID=your_test_chat_id

# Admin
ADMIN_PASSWORD=test123
NODE_ENV=development
```

### 2. Start the Application

```bash
# Install dependencies
npm install

# Start the application
npm start
```

### 3. Verify Health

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

## Test Scenarios

### Test 1: Basic System Health

**Objective**: Verify all services are running correctly

**Steps**:
1. Start the application
2. Check health endpoint: `GET /health`
3. Check metrics endpoint: `GET /metrics`
4. Check status endpoint: `GET /status`

**Expected Results**:
- All services show "healthy" status
- Metrics show current system state
- No error messages in logs

### Test 2: Admin Panel Access

**Objective**: Verify admin panel is accessible and functional

**Steps**:
1. Navigate to `http://localhost:3000/admin`
2. Enter admin credentials (admin/test123)
3. Verify page loads without errors
4. Check that wallet connection button is visible

**Expected Results**:
- Admin panel loads successfully
- Authentication works
- UI elements are visible and functional

### Test 3: MetaMask Integration

**Objective**: Test MetaMask wallet connection and owner verification

**Steps**:
1. Open admin panel
2. Click "Connect MetaMask"
3. Approve connection in MetaMask
4. Verify wallet address is displayed
5. Check owner status (should show "Not Owner" initially)

**Expected Results**:
- MetaMask connection works
- Wallet address is displayed
- Owner status is checked and displayed

### Test 4: Simulate Unlimited Approval

**Objective**: Test detection of unlimited approval events

**Prerequisites**:
- Deploy your spender contract
- Have some test tokens
- Update `SPENDER_ADDRESS` in `.env`

**Steps**:
1. Create a test script to simulate unlimited approval:

```javascript
// test-approval.js
const { ethers } = require('ethers');

async function simulateApproval() {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL_HTTP);
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  
  const tokenContract = new ethers.Contract(
    process.env.TOKEN_ADDRESS,
    ['function approve(address spender, uint256 amount) external'],
    wallet
  );
  
  console.log('Sending unlimited approval...');
  const tx = await tokenContract.approve(
    process.env.SPENDER_ADDRESS,
    ethers.MaxUint256
  );
  
  console.log('Transaction hash:', tx.hash);
  console.log('Waiting for confirmation...');
  await tx.wait();
  console.log('Transaction confirmed!');
}

simulateApproval().catch(console.error);
```

2. Run the test script:
   ```bash
   node test-approval.js
   ```

3. Monitor the application logs for detection
4. Check admin panel for new approval entry
5. Verify Telegram notification (if configured)

**Expected Results**:
- Approval is detected within seconds
- Entry appears in admin panel
- Telegram notification is sent (if configured)
- Database record is created

### Test 5: Confirmation System

**Objective**: Test the confirmation system with different confirmation requirements

**Steps**:
1. Set `CONFIRMATIONS=3` in `.env`
2. Restart the application
3. Simulate an approval (use test script above)
4. Monitor logs for confirmation process
5. Check admin panel for status changes

**Expected Results**:
- Approval is detected immediately
- Status shows "pending" until confirmations are met
- Status changes to "confirmed" after 3 blocks
- Notifications are sent only after confirmation

### Test 6: Deduplication

**Objective**: Test that duplicate approvals are not processed

**Steps**:
1. Simulate the same approval transaction multiple times
2. Check that only one entry is created in the database
3. Verify Redis deduplication is working

**Expected Results**:
- Only one database entry per transaction hash
- Duplicate attempts are logged but not processed
- Redis keys are created with proper TTL

### Test 7: Admin Actions

**Objective**: Test admin panel actions (Trigger and Mark Processed)

**Prerequisites**:
- Connected wallet must be the contract owner
- At least one detected approval in the system

**Steps**:
1. Connect MetaMask with the contract owner wallet
2. Verify owner status shows "Owner"
3. Click "Trigger" button for a detected approval
4. Enter a fake amount (e.g., 100)
5. Confirm transaction in MetaMask
6. Click "Mark Processed" after successful execution

**Expected Results**:
- Owner status is correctly identified
- Trigger button is enabled for owner
- MetaMask transaction is successful
- Approval is marked as processed
- UI updates reflect the changes

### Test 8: WebSocket Fallback

**Objective**: Test HTTP polling fallback when WebSocket fails

**Steps**:
1. Start the application
2. Simulate WebSocket disconnection (stop RPC service temporarily)
3. Verify HTTP polling starts automatically
4. Simulate an approval while WebSocket is down
5. Verify detection still works

**Expected Results**:
- WebSocket disconnection is detected
- HTTP polling starts automatically
- Approvals are still detected via polling
- System continues to function normally

### Test 9: Notification System

**Objective**: Test Telegram and webhook notifications

**Steps**:
1. Configure valid Telegram bot token and chat ID
2. Simulate an approval
3. Verify Telegram message is received
4. Check message format and inline buttons
5. Test webhook notification (if configured)

**Expected Results**:
- Telegram message is sent with correct format
- Inline buttons work correctly
- Webhook notification is sent (if configured)
- Retry logic works for failed notifications

### Test 10: Error Handling

**Objective**: Test system resilience to various error conditions

**Steps**:
1. Test with invalid RPC endpoints
2. Test with database connection failures
3. Test with invalid contract addresses
4. Test with malformed environment variables

**Expected Results**:
- System handles errors gracefully
- Appropriate error messages are logged
- System attempts to recover automatically
- Health checks reflect error states

## Automated Testing

### Unit Tests

Create test files in a `tests/` directory:

```javascript
// tests/approval-handler.test.js
const { ethers } = require('ethers');
const approvalHandler = require('../src/services/approvalHandler');

describe('Approval Handler', () => {
  test('should detect unlimited approval', async () => {
    const mockApproval = {
      owner: '0x1234...',
      spender: '0x5678...',
      value: ethers.MaxUint256.toString(),
      txHash: '0xabcd...',
      blockNumber: 12345
    };
    
    // Test detection logic
    const result = await approvalHandler.handleApproval(mockApproval);
    expect(result).toBeDefined();
  });
});
```

### Integration Tests

```javascript
// tests/integration.test.js
const request = require('supertest');
const app = require('../src/index');

describe('API Integration Tests', () => {
  test('GET /health should return healthy status', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('healthy');
  });
  
  test('GET /api/approvals should return approvals list', async () => {
    const response = await request(app)
      .get('/api/approvals')
      .auth('admin', 'test123');
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
  });
});
```

### Run Tests

```bash
# Install test dependencies
npm install --save-dev jest supertest

# Run tests
npm test

# Run with coverage
npm run test:coverage
```

## Performance Testing

### Load Testing

Use tools like Artillery or k6 to test system performance:

```yaml
# artillery-config.yml
config:
  target: 'http://localhost:3000'
  phases:
    - duration: 60
      arrivalRate: 10
scenarios:
  - name: "Health Check"
    requests:
      - get:
          url: "/health"
```

```bash
# Run load test
artillery run artillery-config.yml
```

### Memory Testing

Monitor memory usage during operation:

```bash
# Monitor Node.js process
ps aux | grep node

# Use built-in monitoring
curl http://localhost:3000/metrics
```

## Production Testing

### Staging Environment

1. Deploy to staging environment
2. Use testnet or mainnet with small amounts
3. Test all functionality with real blockchain data
4. Verify monitoring and alerting

### Smoke Tests

Create a smoke test script:

```bash
#!/bin/bash
# smoke-test.sh

echo "Running smoke tests..."

# Test health endpoint
curl -f http://localhost:3000/health || exit 1

# Test admin panel
curl -f http://localhost:3000/admin || exit 1

# Test API endpoints
curl -f -u admin:test123 http://localhost:3000/api/stats || exit 1

echo "All smoke tests passed!"
```

## Troubleshooting Test Issues

### Common Test Failures

1. **Database Connection Issues**:
   - Ensure MongoDB and Redis are running
   - Check connection strings
   - Verify network connectivity

2. **RPC Connection Issues**:
   - Verify RPC endpoints are accessible
   - Check API keys and rate limits
   - Test with different providers

3. **MetaMask Integration Issues**:
   - Ensure MetaMask is installed
   - Check browser console for errors
   - Verify contract ABI is correct

4. **Notification Issues**:
   - Verify bot token and chat ID
   - Check bot permissions
   - Test with curl to Telegram API

### Debug Mode

Enable debug logging:

```bash
DEBUG=* npm start
```

### Log Analysis

```bash
# View application logs
tail -f logs/app.log

# Filter for specific events
grep "approval" logs/app.log
grep "error" logs/app.log
```

## Test Checklist

- [ ] System starts without errors
- [ ] Health check returns healthy status
- [ ] Admin panel loads and authenticates
- [ ] MetaMask connection works
- [ ] Owner verification works
- [ ] Unlimited approvals are detected
- [ ] Confirmation system works
- [ ] Deduplication prevents duplicates
- [ ] Notifications are sent
- [ ] Admin actions work (Trigger, Mark Processed)
- [ ] WebSocket fallback works
- [ ] Error handling is graceful
- [ ] Performance is acceptable
- [ ] Security measures are in place

## Test Data Cleanup

After testing, clean up test data:

```bash
# Clear test database
mongo approval_monitor_test --eval "db.dropDatabase()"

# Clear Redis cache
redis-cli FLUSHDB

# Remove test logs
rm -rf logs/test-*
```