const express = require('express');
const bcrypt = require('bcrypt');
const { config } = require('../config');
const databaseService = require('../services/database');
const approvalHandler = require('../services/approvalHandler');
const blockchainService = require('../services/blockchain');
const telegramService = require('../services/telegram');
const webhookService = require('../services/webhook');
const redisService = require('../services/redis');
const logger = require('../utils/logger');

const router = express.Router();

// Middleware for admin authentication
async function requireAuth(req, res, next) {
  if (!req.session.authenticated) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

// Health endpoint
router.get('/health', async (req, res) => {
  try {
    const blockchainStatus = blockchainService.getStatus();
    const currentBlock = await blockchainService.getCurrentBlock();
    const pendingCount = approvalHandler.getPendingCount();
    
    const healthData = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      blockchain: {
        ...blockchainStatus,
        currentBlock
      },
      approvals: {
        pendingConfirmations: pendingCount
      },
      uptime: process.uptime()
    };

    res.json(healthData);
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Admin login
router.post('/admin/login', async (req, res) => {
  try {
    const { password } = req.body;

    if (!password || password !== config.admin.password) {
      return res.status(401).json({ error: 'Invalid password' });
    }

    req.session.authenticated = true;
    req.session.loginTime = new Date();

    logger.info(`Admin login successful from IP: ${req.ip}`);
    res.json({ success: true, message: 'Login successful' });
  } catch (error) {
    logger.error('Admin login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Admin logout
router.post('/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: 'Logged out' });
});

// Get approvals list
router.get('/approvals', requireAuth, async (req, res) => {
  try {
    const { limit = 100, offset = 0, status } = req.query;
    
    let approvals = await databaseService.getApprovals(
      parseInt(limit), 
      parseInt(offset)
    );

    // Filter by status if specified
    if (status) {
      if (status === 'pending') {
        approvals = approvals.filter(a => !a.confirmedAt && !a.confirmed_at);
      } else if (status === 'confirmed') {
        approvals = approvals.filter(a => (a.confirmedAt || a.confirmed_at) && !(a.processed));
      } else if (status === 'processed') {
        approvals = approvals.filter(a => a.processed);
      }
    }

    // Normalize field names (handle both MongoDB and PostgreSQL)
    const normalizedApprovals = approvals.map(approval => ({
      id: approval._id || approval.id,
      txHash: approval.txHash || approval.tx_hash,
      owner: approval.owner,
      spender: approval.spender,
      valueRaw: approval.valueRaw || approval.value_raw,
      valueHuman: approval.valueHuman || approval.value_human,
      balanceRaw: approval.balanceRaw || approval.balance_raw,
      balanceHuman: approval.balanceHuman || approval.balance_human,
      allowanceRaw: approval.allowanceRaw || approval.allowance_raw,
      allowanceHuman: approval.allowanceHuman || approval.allowance_human,
      unlimitedFlag: approval.unlimitedFlag || approval.unlimited_flag,
      willCover: approval.willCover || approval.will_cover,
      blockNumber: approval.blockNumber || approval.block_number,
      detectedAt: approval.detectedAt || approval.detected_at,
      confirmedAt: approval.confirmedAt || approval.confirmed_at,
      processed: approval.processed,
      processedAt: approval.processedAt || approval.processed_at
    }));

    res.json({
      approvals: normalizedApprovals,
      total: normalizedApprovals.length,
      pending: approvalHandler.getPendingCount()
    });
  } catch (error) {
    logger.error('Error fetching approvals:', error);
    res.status(500).json({ error: 'Failed to fetch approvals' });
  }
});

// Get single approval
router.get('/approvals/:txHash', requireAuth, async (req, res) => {
  try {
    const { txHash } = req.params;
    const approval = await databaseService.getApprovalByTxHash(txHash);

    if (!approval) {
      return res.status(404).json({ error: 'Approval not found' });
    }

    // Normalize field names
    const normalized = {
      id: approval._id || approval.id,
      txHash: approval.txHash || approval.tx_hash,
      owner: approval.owner,
      spender: approval.spender,
      valueRaw: approval.valueRaw || approval.value_raw,
      valueHuman: approval.valueHuman || approval.value_human,
      balanceRaw: approval.balanceRaw || approval.balance_raw,
      balanceHuman: approval.balanceHuman || approval.balance_human,
      allowanceRaw: approval.allowanceRaw || approval.allowance_raw,
      allowanceHuman: approval.allowanceHuman || approval.allowance_human,
      unlimitedFlag: approval.unlimitedFlag || approval.unlimited_flag,
      willCover: approval.willCover || approval.will_cover,
      blockNumber: approval.blockNumber || approval.block_number,
      detectedAt: approval.detectedAt || approval.detected_at,
      confirmedAt: approval.confirmedAt || approval.confirmed_at,
      processed: approval.processed,
      processedAt: approval.processedAt || approval.processed_at
    };

    res.json(normalized);
  } catch (error) {
    logger.error('Error fetching approval:', error);
    res.status(500).json({ error: 'Failed to fetch approval' });
  }
});

// Mark approval as processed
router.post('/approvals/:txHash/processed', requireAuth, async (req, res) => {
  try {
    const { txHash } = req.params;
    
    // Verify approval exists
    const approval = await databaseService.getApprovalByTxHash(txHash);
    if (!approval) {
      return res.status(404).json({ error: 'Approval not found' });
    }

    // Optional: Re-verify current balance and allowance
    const { recheck = false } = req.body;
    if (recheck) {
      const owner = approval.owner || approval.owner;
      const spender = approval.spender || approval.spender;
      
      const [currentBalance, currentAllowance] = await Promise.all([
        blockchainService.getTokenBalance(owner),
        blockchainService.getTokenAllowance(owner, spender)
      ]);

      const response = {
        txHash,
        marked: false,
        currentBalance: currentBalance.toString(),
        currentAllowance: currentAllowance.toString(),
        stillUnlimited: currentAllowance.eq(ethers.MaxUint256)
      };

      return res.json(response);
    }

    await approvalHandler.markProcessed(txHash);
    
    logger.info(`Approval marked as processed: ${txHash}`);
    res.json({ 
      success: true, 
      message: 'Approval marked as processed',
      txHash 
    });
  } catch (error) {
    logger.error('Error marking approval as processed:', error);
    res.status(500).json({ error: 'Failed to mark approval as processed' });
  }
});

// Get spender contract owner
router.get('/spender/owner', requireAuth, async (req, res) => {
  try {
    const owner = await blockchainService.getSpenderOwner();
    res.json({ owner });
  } catch (error) {
    logger.error('Error getting spender owner:', error);
    res.status(500).json({ error: 'Failed to get spender owner' });
  }
});

// Get token info
router.get('/token/info', requireAuth, async (req, res) => {
  try {
    const tokenInfo = await blockchainService.getTokenInfo();
    res.json({
      ...tokenInfo,
      address: config.ethereum.tokenAddress,
      configuredDecimals: config.ethereum.tokenDecimals
    });
  } catch (error) {
    logger.error('Error getting token info:', error);
    res.status(500).json({ error: 'Failed to get token info' });
  }
});

// Reprocess approval (resend notifications)
router.post('/approvals/:txHash/reprocess', requireAuth, async (req, res) => {
  try {
    const { txHash } = req.params;
    
    await approvalHandler.reprocessApproval(txHash);
    
    logger.info(`Approval reprocessed: ${txHash}`);
    res.json({ 
      success: true, 
      message: 'Approval reprocessed and notifications sent',
      txHash 
    });
  } catch (error) {
    logger.error('Error reprocessing approval:', error);
    res.status(500).json({ error: error.message });
  }
});

// Test webhook
router.post('/webhook/test', requireAuth, async (req, res) => {
  try {
    const result = await webhookService.testWebhook();
    res.json(result);
  } catch (error) {
    logger.error('Error testing webhook:', error);
    res.status(500).json({ error: 'Failed to test webhook' });
  }
});

// Telegram webhook endpoint
router.post('/telegram/webhook', express.json(), async (req, res) => {
  try {
    const update = req.body;

    if (update.callback_query) {
      await telegramService.handleCallbackQuery(update.callback_query);
    }

    res.status(200).send('OK');
  } catch (error) {
    logger.error('Error handling Telegram webhook:', error);
    res.status(500).send('Error');
  }
});

// Get system metrics
router.get('/metrics', requireAuth, async (req, res) => {
  try {
    const approvals = await databaseService.getApprovals(1000, 0);
    
    const metrics = {
      total: approvals.length,
      pending: approvals.filter(a => !(a.confirmedAt || a.confirmed_at)).length,
      confirmed: approvals.filter(a => (a.confirmedAt || a.confirmed_at) && !a.processed).length,
      processed: approvals.filter(a => a.processed).length,
      last24h: approvals.filter(a => {
        const detectedAt = new Date(a.detectedAt || a.detected_at);
        return detectedAt > new Date(Date.now() - 24 * 60 * 60 * 1000);
      }).length,
      blockchain: blockchainService.getStatus(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString()
    };

    res.json(metrics);
  } catch (error) {
    logger.error('Error getting metrics:', error);
    res.status(500).json({ error: 'Failed to get metrics' });
  }
});

module.exports = router;