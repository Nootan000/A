import express from 'express';
import session from 'express-session';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

import config from './config/index.js';
import { databaseService } from './services/database.js';
import { redisService } from './services/redis.js';
import { blockchainService } from './services/blockchain.js';
import { telegramService } from './services/telegram.js';
import { monitorService } from './services/monitor.js';
import apiRoutes from './routes/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class Server {
  constructor() {
    this.app = express();
    this.isShuttingDown = false;
  }

  setupMiddleware() {
    // CORS
    this.app.use(cors({
      origin: true,
      credentials: true,
    }));

    // Body parser
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Session
    this.app.use(session({
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: false, // Set to true in production with HTTPS
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
      },
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // Limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP, please try again later.',
    });
    this.app.use('/api/', limiter);

    // Static files
    this.app.use(express.static(path.join(__dirname, 'public')));

    // Add ethers.js for frontend
    this.app.get('/ethers.js', (req, res) => {
      res.sendFile(path.join(__dirname, '../node_modules/ethers/dist/ethers.umd.min.js'));
    });

    // Logging
    this.app.use((req, res, next) => {
      console.log(`${req.method} ${req.path}`);
      next();
    });
  }

  setupRoutes() {
    // API routes
    this.app.use('/api', apiRoutes);

    // Admin UI
    this.app.get('/admin', (req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });

    // Root redirect
    this.app.get('/', (req, res) => {
      res.redirect('/admin');
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({ error: 'Not found' });
    });

    // Error handler
    this.app.use((err, req, res, next) => {
      console.error('Error:', err);
      res.status(500).json({ 
        error: 'Internal server error',
        message: err.message 
      });
    });
  }

  async initializeServices() {
    console.log('🚀 Initializing services...\n');

    // Connect to Redis
    const redisConnected = await redisService.connect();
    if (!redisConnected) {
      console.warn('⚠️  Redis connection failed, continuing without deduplication');
    }

    // Connect to MongoDB
    const dbConnected = await databaseService.connect();
    if (!dbConnected) {
      console.error('❌ MongoDB connection failed, exiting...');
      process.exit(1);
    }

    // Initialize blockchain service
    const blockchainInitialized = await blockchainService.initialize();
    if (!blockchainInitialized) {
      console.error('❌ Blockchain service initialization failed, exiting...');
      process.exit(1);
    }

    // Initialize Telegram
    const telegramInitialized = await telegramService.initialize();
    if (!telegramInitialized) {
      console.warn('⚠️  Telegram bot initialization failed, notifications will be disabled');
    }

    // Start monitor
    await monitorService.start();

    console.log('\n✅ All services initialized\n');
  }

  async start() {
    try {
      // Setup middleware and routes
      this.setupMiddleware();
      this.setupRoutes();

      // Initialize services
      await this.initializeServices();

      // Start HTTP server
      this.server = this.app.listen(config.port, () => {
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`🎯 Unlimited Approval Monitor`);
        console.log(`📡 Server running on port ${config.port}`);
        console.log(`🌐 Admin UI: http://localhost:${config.port}/admin`);
        console.log(`📊 Health: http://localhost:${config.port}/api/health`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`\n🔍 Monitoring token: ${config.tokenAddress}`);
        console.log(`🎯 Spender contract: ${config.spenderAddress}`);
        console.log(`⏰ Confirmations required: ${config.confirmations}`);
        console.log('\n👂 Listening for unlimited approvals...\n');
      });

      // Send startup notification
      await telegramService.sendStatusUpdate(
        `✅ Monitor started successfully!\n\n` +
        `Token: ${config.tokenAddress}\n` +
        `Spender: ${config.spenderAddress}\n` +
        `Confirmations: ${config.confirmations}\n\n` +
        `Admin panel: http://localhost:${config.port}/admin`
      );

      // Setup graceful shutdown
      this.setupGracefulShutdown();
    } catch (error) {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    }
  }

  setupGracefulShutdown() {
    const shutdown = async (signal) => {
      if (this.isShuttingDown) return;
      this.isShuttingDown = true;

      console.log(`\n\n⚠️  ${signal} received, shutting down gracefully...`);

      // Stop accepting new requests
      this.server.close(() => {
        console.log('🔌 HTTP server closed');
      });

      try {
        // Stop monitor
        await monitorService.stop();

        // Disconnect services
        await blockchainService.cleanup();
        await redisService.disconnect();
        await databaseService.disconnect();

        // Send shutdown notification
        await telegramService.sendStatusUpdate('⚠️ Monitor stopped');

        console.log('✅ Graceful shutdown complete');
        process.exit(0);
      } catch (error) {
        console.error('❌ Error during shutdown:', error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught errors
    process.on('uncaughtException', async (error) => {
      console.error('❌ Uncaught Exception:', error);
      await telegramService.sendErrorAlert(`Uncaught Exception: ${error.message}`);
      process.exit(1);
    });

    process.on('unhandledRejection', async (reason, promise) => {
      console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
      await telegramService.sendErrorAlert(`Unhandled Rejection: ${reason}`);
    });
  }
}

// Start server
const server = new Server();
server.start();
