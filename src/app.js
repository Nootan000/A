const express = require('express');
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');
const { config, validateConfig } = require('./config');
const logger = require('./utils/logger');
const apiRoutes = require('./routes/api');

// Services
const redisService = require('./services/redis');
const databaseService = require('./services/database');
const blockchainService = require('./services/blockchain');
const approvalHandler = require('./services/approvalHandler');

class App {
  constructor() {
    this.app = express();
    this.server = null;
  }

  async initialize() {
    try {
      // Validate configuration
      validateConfig();
      logger.info('Configuration validated');

      // Initialize services
      await this.initializeServices();
      
      // Setup Express middleware and routes
      this.setupMiddleware();
      this.setupRoutes();
      this.setupErrorHandling();

      logger.info('Application initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize application:', error);
      throw error;
    }
  }

  async initializeServices() {
    logger.info('Initializing services...');

    // Initialize Redis
    await redisService.connect();

    // Initialize Database
    await databaseService.connect();

    // Initialize Blockchain service
    await blockchainService.initialize();

    // Initialize Approval handler
    await approvalHandler.initialize();

    logger.info('All services initialized');
  }

  setupMiddleware() {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "https://cdn.ethers.io"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "https:", "wss:"],
          fontSrc: ["'self'", "https://cdnjs.cloudflare.com"]
        }
      }
    }));

    // CORS
    this.app.use(cors({
      origin: process.env.NODE_ENV === 'production' ? false : true,
      credentials: true
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: config.security.rateLimitWindowMs,
      max: config.security.rateLimitMaxRequests,
      message: { error: 'Too many requests, please try again later' }
    });
    this.app.use(limiter);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Session configuration
    this.app.use(session({
      secret: config.admin.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
      }
    }));

    // Static files
    this.app.use(express.static('public'));

    // Request logging
    this.app.use((req, res, next) => {
      logger.debug(`${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
      next();
    });
  }

  setupRoutes() {
    // API routes
    this.app.use('/api', apiRoutes);

    // Admin panel routes
    this.app.get('/admin', this.requireAuth, (req, res) => {
      res.sendFile(path.join(__dirname, '../public/admin.html'));
    });

    this.app.get('/login', (req, res) => {
      // If already authenticated, redirect to admin
      if (req.session.authenticated) {
        return res.redirect('/admin');
      }
      res.sendFile(path.join(__dirname, '../public/login.html'));
    });

    // Root redirect
    this.app.get('/', (req, res) => {
      res.redirect('/login');
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({ error: 'Not found' });
    });
  }

  requireAuth(req, res, next) {
    if (!req.session.authenticated) {
      return res.redirect('/login');
    }
    next();
  }

  setupErrorHandling() {
    // Error handler
    this.app.use((err, req, res, next) => {
      logger.error('Express error:', err);

      if (res.headersSent) {
        return next(err);
      }

      res.status(500).json({
        error: process.env.NODE_ENV === 'production' 
          ? 'Internal server error' 
          : err.message
      });
    });

    // Graceful shutdown handlers
    process.on('SIGINT', () => this.shutdown('SIGINT'));
    process.on('SIGTERM', () => this.shutdown('SIGTERM'));
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      this.shutdown('uncaughtException');
    });
  }

  async start() {
    const port = config.admin.port;
    
    this.server = this.app.listen(port, () => {
      logger.info(`Server running on port ${port}`);
      logger.info(`Admin panel: http://localhost:${port}/admin`);
      logger.info(`Health check: http://localhost:${port}/api/health`);
    });

    return this.server;
  }

  async shutdown(signal) {
    logger.info(`Received ${signal}. Graceful shutdown starting...`);

    try {
      // Stop accepting new requests
      if (this.server) {
        this.server.close(() => {
          logger.info('HTTP server closed');
        });
      }

      // Disconnect services
      await Promise.all([
        blockchainService.disconnect(),
        redisService.disconnect(),
        databaseService.disconnect()
      ]);

      logger.info('Graceful shutdown completed');
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  }
}

// Export for testing or direct usage
module.exports = App;