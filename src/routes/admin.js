const express = require('express');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const ApprovalDetection = require('../models/ApprovalDetection');
const BlockchainService = require('../services/blockchain');
const config = require('../config');

const router = express.Router();

// Session middleware
router.use(session({
  secret: config.admin.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: config.server.env === 'production' }
}));

// IP whitelist middleware
const checkIPWhitelist = (req, res, next) => {
  if (config.admin.ipWhitelist.length === 0) {
    return next();
  }
  
  const clientIP = req.ip || req.connection.remoteAddress;
  if (config.admin.ipWhitelist.includes(clientIP)) {
    return next();
  }
  
  res.status(403).json({ error: 'Access denied: IP not whitelisted' });
};

// Auth middleware
const requireAuth = (req, res, next) => {
  if (req.session.authenticated) {
    return next();
  }
  res.status(401).json({ error: 'Authentication required' });
};

// Login endpoint
router.post('/login', checkIPWhitelist, async (req, res) => {
  try {
    const { password } = req.body;
    
    if (!password) {
      return res.status(400).json({ error: 'Password required' });
    }

    const isValid = await bcrypt.compare(password, config.admin.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid password' });
    }

    req.session.authenticated = true;
    res.json({ success: true });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout endpoint
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Get approvals
router.get('/approvals', requireAuth, async (req, res) => {
  try {
    const { page = 1, limit = 50, status = 'all' } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    if (status === 'pending') {
      filter = { confirmedAt: { $exists: false }, processed: false };
    } else if (status === 'confirmed') {
      filter = { confirmedAt: { $exists: true }, processed: false };
    } else if (status === 'processed') {
      filter = { processed: true };
    }

    const [approvals, total] = await Promise.all([
      ApprovalDetection.find(filter)
        .sort({ detectedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      ApprovalDetection.countDocuments(filter)
    ]);

    res.json({
      approvals,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching approvals:', error);
    res.status(500).json({ error: 'Failed to fetch approvals' });
  }
});

// Mark as processed
router.post('/mark-processed', requireAuth, async (req, res) => {
  try {
    const { txHash } = req.body;
    
    if (!txHash) {
      return res.status(400).json({ error: 'Transaction hash required' });
    }

    const detection = await ApprovalDetection.findOne({ txHash });
    if (!detection) {
      return res.status(404).json({ error: 'Detection not found' });
    }

    detection.processed = true;
    await detection.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Error marking as processed:', error);
    res.status(500).json({ error: 'Failed to mark as processed' });
  }
});

// Get spender contract info
router.get('/spender-info', requireAuth, async (req, res) => {
  try {
    const blockchain = new BlockchainService();
    await blockchain.initialize();
    
    const owner = await blockchain.getSpenderOwner();
    const tokenAddress = config.tokenAddress;
    const spenderAddress = config.spenderAddress;
    
    res.json({
      owner,
      tokenAddress,
      spenderAddress,
      tokenDecimals: blockchain.tokenDecimals
    });
  } catch (error) {
    console.error('Error getting spender info:', error);
    res.status(500).json({ error: 'Failed to get spender info' });
  }
});

// Verify allowance and balance
router.get('/verify/:txHash', requireAuth, async (req, res) => {
  try {
    const { txHash } = req.params;
    
    const detection = await ApprovalDetection.findOne({ txHash });
    if (!detection) {
      return res.status(404).json({ error: 'Detection not found' });
    }

    const blockchain = new BlockchainService();
    await blockchain.initialize();
    
    const [balance, allowance] = await Promise.all([
      blockchain.getTokenBalance(detection.owner),
      blockchain.getTokenAllowance(detection.owner, detection.spender)
    ]);

    const willCover = BigInt(allowance.raw) >= BigInt(balance.raw);

    res.json({
      balance,
      allowance,
      willCover,
      unlimited: blockchain.isUnlimitedApproval(allowance.raw)
    });
  } catch (error) {
    console.error('Error verifying allowance:', error);
    res.status(500).json({ error: 'Failed to verify allowance' });
  }
});

module.exports = router;