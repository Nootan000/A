const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const mongodbClient = require('./database/mongodb');
const redisClient = require('./database/redis');
const blockchainService = require('./services/blockchain');
const approvalHandler = require('./services/approvalHandler');
const notificationService = require('./services/notification');
const monitoringService = require('./services/monitoring');

class App {
  constructor() {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  setupMiddleware() {
    // Security middleware
    this.app.use(helmet());
    
    // CORS
    this.app.use(cors({
      origin: config.server.env === 'production' ? false : true,
      credentials: true
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP, please try again later.'
    });
    this.app.use('/api', limiter);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Trust proxy (for accurate IP addresses)
    this.app.set('trust proxy', 1);
  }

  setupRoutes() {
    // Health check endpoint (public)
    this.app.get('/health', async (req, res) => {
      try {
        const health = monitoringService.getHealthStatus();
        res.json(health);
      } catch (error) {
        res.status(500).json({
          status: 'unhealthy',
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Metrics endpoint (public)
    this.app.get('/metrics', (req, res) => {
      try {
        const metrics = monitoringService.getMetrics();
        res.json(metrics);
      } catch (error) {
        res.status(500).json({
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Status endpoint (public)
    this.app.get('/status', (req, res) => {
      try {
        const status = monitoringService.getDetailedStatus();
        res.json(status);
      } catch (error) {
        res.status(500).json({
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Admin panel routes
    this.app.use('/admin', require('./routes/admin'));

    // API routes (public for now, but can be protected)
    this.app.use('/api', require('./routes/api'));

    // Root redirect to admin
    this.app.get('/', (req, res) => {
      res.redirect('/admin');
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        error: 'Not found',
        path: req.originalUrl
      });
    });
  }

  setupErrorHandling() {
    // Global error handler
    this.app.use((error, req, res, next) => {
      console.error('Unhandled error:', error);
      
      res.status(500).json({
        error: config.server.env === 'production' 
          ? 'Internal server error' 
          : error.message,
        timestamp: new Date()
      });
    });

    // Graceful shutdown handlers
    process.on('SIGINT', () => this.gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => this.gracefulShutdown('SIGTERM'));
    process.on('uncaughtException', (error) => {
      console.error('Uncaught Exception:', error);
      this.gracefulShutdown('uncaughtException');
    });
    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Rejection at:', promise, 'reason:', reason);
      this.gracefulShutdown('unhandledRejection');
    });
  }

  async initialize() {
    try {
      console.log('Initializing application...');

      // Connect to databases
      console.log('Connecting to MongoDB...');
      await mongodbClient.connect();

      console.log('Connecting to Redis...');
      await redisClient.connect();

      // Initialize services
      console.log('Initializing blockchain service...');
      await blockchainService.initialize();

      console.log('Initializing approval handler...');
      await approvalHandler.initialize();

      console.log('Starting notification service...');
      notificationService.startRetryProcessor();

      console.log('Starting monitoring service...');
      await monitoringService.start();

      console.log('Application initialized successfully');
      
    } catch (error) {
      console.error('Failed to initialize application:', error);
      process.exit(1);
    }
  }

  async start() {
    try {
      await this.initialize();

      const server = this.app.listen(config.server.port, () => {
        console.log(`🚀 Server running on port ${config.server.port}`);
        console.log(`📊 Admin panel: http://localhost:${config.server.port}/admin`);
        console.log(`🔍 Health check: http://localhost:${config.server.port}/health`);
        console.log(`📈 Metrics: http://localhost:${config.server.port}/metrics`);
        console.log(`📋 Status: http://localhost:${config.server.port}/status`);
      });

      // Store server reference for graceful shutdown
      this.server = server;

    } catch (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
  }

  async gracefulShutdown(signal) {
    console.log(`\nReceived ${signal}. Starting graceful shutdown...`);

    try {
      // Stop accepting new connections
      if (this.server) {
        this.server.close(() => {
          console.log('HTTP server closed');
        });
      }

      // Close database connections
      console.log('Closing database connections...');
      await mongodbClient.disconnect();
      await redisClient.disconnect();

      console.log('Graceful shutdown completed');
      process.exit(0);

    } catch (error) {
      console.error('Error during graceful shutdown:', error);
      process.exit(1);
    }
  }
}

// Start the application
const app = new App();
app.start();

module.exports = app;