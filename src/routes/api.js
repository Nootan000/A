import express from 'express';
import { Detection } from '../models/Detection.js';
import { monitorService } from '../services/monitor.js';
import { blockchainService } from '../services/blockchain.js';
import config from '../config/index.js';

const router = express.Router();

/**
 * Login endpoint
 */
router.post('/login', (req, res) => {
  const { password } = req.body;
  
  if (password === config.adminPassword) {
    req.session.authenticated = true;
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, error: 'Invalid password' });
  }
});

/**
 * Logout endpoint
 */
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

/**
 * Check authentication status
 */
router.get('/auth/status', (req, res) => {
  res.json({ authenticated: !!req.session.authenticated });
});

/**
 * Authentication middleware
 */
const requireAuth = (req, res, next) => {
  if (!req.session.authenticated) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

/**
 * Get all detections with pagination
 */
router.get('/approvals', requireAuth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      confirmed = undefined,
      processed = undefined,
    } = req.query;

    const query = {};
    if (confirmed !== undefined) {
      query.isConfirmed = confirmed === 'true';
    }
    if (processed !== undefined) {
      query.processed = processed === 'true';
    }

    const detections = await Detection.find(query)
      .sort({ detectedAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    const total = await Detection.countDocuments(query);

    res.json({
      success: true,
      data: detections,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Error fetching approvals:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Get single detection by ID
 */
router.get('/approvals/:id', requireAuth, async (req, res) => {
  try {
    const detection = await Detection.findById(req.params.id).lean();
    
    if (!detection) {
      return res.status(404).json({ success: false, error: 'Detection not found' });
    }

    res.json({ success: true, data: detection });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Mark detection as processed
 */
router.post('/approvals/:id/mark-processed', requireAuth, async (req, res) => {
  try {
    const { processingTxHash } = req.body;
    
    const detection = await Detection.findById(req.params.id);
    
    if (!detection) {
      return res.status(404).json({ success: false, error: 'Detection not found' });
    }

    if (detection.processed) {
      return res.status(400).json({ success: false, error: 'Already processed' });
    }

    detection.processed = true;
    detection.processedAt = new Date();
    detection.processingTxHash = processingTxHash || null;
    await detection.save();

    monitorService.stats.processed++;

    res.json({ success: true, data: detection });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Verify allowance (before triggering)
 */
router.post('/verify-allowance', requireAuth, async (req, res) => {
  try {
    const { owner } = req.body;
    
    if (!owner) {
      return res.status(400).json({ success: false, error: 'Owner address required' });
    }

    const [allowance, balance] = await Promise.all([
      blockchainService.getAllowance(owner, config.spenderAddress),
      blockchainService.getBalance(owner),
    ]);

    const allowanceHuman = blockchainService.formatUnits(allowance);
    const balanceHuman = blockchainService.formatUnits(balance);
    const unlimited = blockchainService.isUnlimitedApproval(allowance);
    const willCover = allowance >= balance;

    res.json({
      success: true,
      data: {
        owner,
        allowance: allowance.toString(),
        allowanceHuman,
        balance: balance.toString(),
        balanceHuman,
        unlimited,
        willCover,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Get spender contract owner
 */
router.get('/spender-owner', requireAuth, async (req, res) => {
  try {
    const owner = await blockchainService.getSpenderOwner();
    res.json({ success: true, data: { owner } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Get token info
 */
router.get('/token-info', requireAuth, async (req, res) => {
  try {
    const info = await blockchainService.getTokenInfo();
    res.json({ 
      success: true, 
      data: {
        ...info,
        address: config.tokenAddress,
      } 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Get monitor stats
 */
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const stats = monitorService.getStats();
    const pendingCount = await Detection.countDocuments({ isConfirmed: false });
    const confirmedCount = await Detection.countDocuments({ isConfirmed: true, processed: false });

    res.json({
      success: true,
      data: {
        ...stats,
        pendingCount,
        confirmedCount,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Health check endpoint (no auth required)
 */
router.get('/health', async (req, res) => {
  try {
    const stats = monitorService.getStats();
    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      monitor: {
        isRunning: stats.isRunning,
        isWssConnected: stats.isWssConnected,
        isPolling: stats.isPolling,
        lastProcessedBlock: stats.lastProcessedBlock,
        currentBlock: stats.currentBlock,
      },
      stats: {
        detections: stats.detections,
        confirmed: stats.confirmed,
        processed: stats.processed,
      },
    };

    res.json(health);
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      error: error.message 
    });
  }
});

export default router;
