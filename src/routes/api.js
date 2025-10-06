const express = require('express');
const router = express.Router();
const approvalHandler = require('../services/approvalHandler');
const blockchainService = require('../services/blockchain');
const notificationService = require('../services/notification');

// Get all approvals with optional filters
router.get('/approvals', async (req, res) => {
  try {
    const { status, processed, limit } = req.query;
    const filters = {};
    
    if (status) filters.status = status;
    if (processed !== undefined) filters.processed = processed === 'true';
    if (limit) filters.limit = parseInt(limit);

    const approvals = await approvalHandler.getApprovals(filters);
    res.json({ success: true, data: approvals });
  } catch (error) {
    console.error('Error fetching approvals:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get approval by transaction hash
router.get('/approvals/:txHash', async (req, res) => {
  try {
    const { txHash } = req.params;
    const approval = await approvalHandler.getApprovals({ txHash });
    
    if (!approval || approval.length === 0) {
      return res.status(404).json({ success: false, error: 'Approval not found' });
    }

    res.json({ success: true, data: approval[0] });
  } catch (error) {
    console.error('Error fetching approval:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Mark approval as processed
router.post('/approvals/:txHash/processed', async (req, res) => {
  try {
    const { txHash } = req.params;
    const approval = await approvalHandler.markProcessed(txHash);
    res.json({ success: true, data: approval });
  } catch (error) {
    console.error('Error marking approval as processed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await approvalHandler.getStats();
    const blockchainStats = {
      wsConnected: blockchainService.isWebSocketConnected(),
      lastProcessedBlock: blockchainService.getLastProcessedBlock(),
      currentBlock: await blockchainService.getCurrentBlock()
    };
    
    res.json({ 
      success: true, 
      data: { 
        approvals: stats, 
        blockchain: blockchainStats,
        notifications: notificationService.getRetryQueueStats()
      }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get token information
router.get('/token-info', async (req, res) => {
  try {
    const tokenInfo = await blockchainService.getTokenInfo();
    res.json({ success: true, data: tokenInfo });
  } catch (error) {
    console.error('Error fetching token info:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get token balance and allowance for an address
router.get('/token-balance/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const [balance, allowance] = await Promise.all([
      blockchainService.getTokenBalance(address),
      blockchainService.getAllowance(address, process.env.SPENDER_ADDRESS)
    ]);

    const tokenInfo = await blockchainService.getTokenInfo();
    const balanceHuman = ethers.formatUnits(balance, tokenInfo.decimals);
    const allowanceHuman = ethers.formatUnits(allowance, tokenInfo.decimals);

    res.json({ 
      success: true, 
      data: {
        balance: {
          raw: balance.toString(),
          human: balanceHuman
        },
        allowance: {
          raw: allowance.toString(),
          human: allowanceHuman
        },
        decimals: tokenInfo.decimals
      }
    });
  } catch (error) {
    console.error('Error fetching token balance:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    const currentBlock = await blockchainService.getCurrentBlock();
    const stats = await approvalHandler.getStats();
    
    res.json({
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        blockchain: {
          wsConnected: blockchainService.isWebSocketConnected(),
          lastProcessedBlock: blockchainService.getLastProcessedBlock(),
          currentBlock
        },
        database: {
          totalApprovals: stats.total,
          pendingApprovals: stats.pending,
          confirmedApprovals: stats.confirmed,
          processedApprovals: stats.processed
        },
        notifications: notificationService.getRetryQueueStats()
      }
    });
  } catch (error) {
    console.error('Health check error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message,
      data: {
        status: 'unhealthy',
        timestamp: new Date().toISOString()
      }
    });
  }
});

module.exports = router;