const express = require('express');
const MonitorService = require('../services/monitor');
const config = require('../config');

const router = express.Router();

// Health endpoint
router.get('/health', async (req, res) => {
  try {
    const monitor = new MonitorService();
    const healthStatus = await monitor.getHealthStatus();
    
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      ...healthStatus
    });
  } catch (error) {
    console.error('Health check error:', error);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Metrics endpoint
router.get('/metrics', async (req, res) => {
  try {
    const monitor = new MonitorService();
    const healthStatus = await monitor.getHealthStatus();
    
    res.json({
      timestamp: new Date().toISOString(),
      metrics: {
        detections: healthStatus.detections,
        blockchain: {
          connected: healthStatus.blockchain.connected,
          currentBlock: healthStatus.blockchain.currentBlock,
          lastProcessedBlock: healthStatus.blockchain.lastProcessedBlock,
          wsConnected: healthStatus.blockchain.wsConnected
        },
        redis: {
          connected: healthStatus.redis.connected
        }
      }
    });
  } catch (error) {
    console.error('Metrics error:', error);
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;