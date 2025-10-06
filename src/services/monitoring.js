const config = require('../config');
const blockchainService = require('./blockchain');
const approvalHandler = require('./approvalHandler');
const notificationService = require('./notification');
const redisClient = require('../database/redis');
const mongodbClient = require('../database/mongodb');

class MonitoringService {
  constructor() {
    this.healthStatus = {
      status: 'unknown',
      timestamp: new Date(),
      services: {}
    };
    this.metrics = {
      totalDetections: 0,
      confirmedDetections: 0,
      processedDetections: 0,
      failedNotifications: 0,
      wsReconnects: 0,
      lastProcessedBlock: 0,
      uptime: Date.now()
    };
  }

  async start() {
    console.log('Starting monitoring service...');
    
    // Start health check interval
    setInterval(() => {
      this.performHealthCheck();
    }, config.monitoring.healthCheckInterval);

    // Start metrics collection
    setInterval(() => {
      this.collectMetrics();
    }, 60000); // Every minute

    // Initial health check
    await this.performHealthCheck();
    
    console.log('Monitoring service started');
  }

  async performHealthCheck() {
    const health = {
      status: 'healthy',
      timestamp: new Date(),
      services: {}
    };

    try {
      // Check blockchain service
      health.services.blockchain = await this.checkBlockchainHealth();
      
      // Check database connections
      health.services.mongodb = await this.checkMongoDBHealth();
      health.services.redis = await this.checkRedisHealth();
      
      // Check notification service
      health.services.notifications = await this.checkNotificationHealth();
      
      // Overall status
      const allHealthy = Object.values(health.services).every(service => service.status === 'healthy');
      health.status = allHealthy ? 'healthy' : 'degraded';
      
      this.healthStatus = health;
      
      if (health.status !== 'healthy') {
        console.warn('Health check failed:', health);
      }
      
    } catch (error) {
      console.error('Health check error:', error);
      health.status = 'unhealthy';
      health.error = error.message;
      this.healthStatus = health;
    }
  }

  async checkBlockchainHealth() {
    try {
      const currentBlock = await blockchainService.getCurrentBlock();
      const wsConnected = blockchainService.isWebSocketConnected();
      const lastProcessed = blockchainService.getLastProcessedBlock();
      
      const isHealthy = currentBlock > 0 && (wsConnected || lastProcessed > 0);
      
      return {
        status: isHealthy ? 'healthy' : 'unhealthy',
        currentBlock,
        wsConnected,
        lastProcessedBlock: lastProcessed,
        blockLag: currentBlock - lastProcessed
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message
      };
    }
  }

  async checkMongoDBHealth() {
    try {
      const isConnected = mongodbClient.isConnected();
      
      if (isConnected) {
        // Test a simple query
        const stats = await approvalHandler.getStats();
        
        return {
          status: 'healthy',
          connected: true,
          totalApprovals: stats.total
        };
      } else {
        return {
          status: 'unhealthy',
          connected: false,
          error: 'Not connected to MongoDB'
        };
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        connected: false,
        error: error.message
      };
    }
  }

  async checkRedisHealth() {
    try {
      // Test Redis connection with a simple operation
      await redisClient.set('health_check', 'ok', 10);
      const result = await redisClient.get('health_check');
      
      return {
        status: result === 'ok' ? 'healthy' : 'unhealthy',
        connected: true
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        connected: false,
        error: error.message
      };
    }
  }

  async checkNotificationHealth() {
    try {
      const retryStats = notificationService.getRetryQueueStats();
      
      return {
        status: 'healthy',
        retryQueue: retryStats,
        hasTelegram: !!config.telegram.botToken,
        hasWebhook: !!config.webhook.url
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message
      };
    }
  }

  async collectMetrics() {
    try {
      const stats = await approvalHandler.getStats();
      const blockchainStats = await this.checkBlockchainHealth();
      
      this.metrics = {
        totalDetections: stats.total || 0,
        confirmedDetections: stats.confirmed || 0,
        processedDetections: stats.processed || 0,
        pendingDetections: stats.pending || 0,
        failedNotifications: notificationService.getRetryQueueStats().total || 0,
        wsReconnects: blockchainService.reconnectAttempts || 0,
        lastProcessedBlock: blockchainService.getLastProcessedBlock(),
        currentBlock: blockchainStats.currentBlock || 0,
        uptime: Date.now() - this.metrics.uptime,
        timestamp: new Date()
      };
      
    } catch (error) {
      console.error('Error collecting metrics:', error);
    }
  }

  getHealthStatus() {
    return this.healthStatus;
  }

  getMetrics() {
    return this.metrics;
  }

  getDetailedStatus() {
    return {
      health: this.healthStatus,
      metrics: this.metrics,
      config: {
        confirmations: config.confirmations,
        tokenAddress: config.tokenAddress,
        spenderAddress: config.spenderAddress,
        pollingInterval: config.monitoring.pollingInterval,
        healthCheckInterval: config.monitoring.healthCheckInterval
      }
    };
  }

  // Log important events
  logEvent(event, data = {}) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      event,
      data
    };
    
    console.log(`[EVENT] ${event}:`, data);
    
    // Update metrics based on event
    switch (event) {
      case 'detection':
        this.metrics.totalDetections++;
        break;
      case 'confirmation':
        this.metrics.confirmedDetections++;
        break;
      case 'processed':
        this.metrics.processedDetections++;
        break;
      case 'notification_failed':
        this.metrics.failedNotifications++;
        break;
      case 'ws_reconnect':
        this.metrics.wsReconnects++;
        break;
    }
  }

  // Alert on critical issues
  async checkCriticalAlerts() {
    const alerts = [];
    
    // Check if blockchain is too far behind
    const blockchainHealth = this.healthStatus.services.blockchain;
    if (blockchainHealth && blockchainHealth.blockLag > 100) {
      alerts.push({
        type: 'blockchain_lag',
        message: `Blockchain is ${blockchainHealth.blockLag} blocks behind`,
        severity: 'high'
      });
    }
    
    // Check if WebSocket has been disconnected for too long
    if (!blockchainHealth?.wsConnected && blockchainHealth?.lastProcessedBlock > 0) {
      const timeSinceLastBlock = Date.now() - (blockchainHealth.lastProcessedBlock * 12000); // ~12s per block
      if (timeSinceLastBlock > 300000) { // 5 minutes
        alerts.push({
          type: 'ws_disconnected',
          message: 'WebSocket has been disconnected for more than 5 minutes',
          severity: 'medium'
        });
      }
    }
    
    // Check if too many notifications are failing
    if (this.metrics.failedNotifications > 10) {
      alerts.push({
        type: 'notification_failures',
        message: `${this.metrics.failedNotifications} notifications are failing`,
        severity: 'medium'
      });
    }
    
    return alerts;
  }
}

module.exports = new MonitoringService();