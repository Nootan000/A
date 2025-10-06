const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const MonitorService = require('./services/monitor');
const adminRoutes = require('./routes/admin');
const apiRoutes = require('./routes/api');
const config = require('./config');

class Server {
  constructor() {
    this.app = express();
    this.monitor = new MonitorService();
    this.setupMiddleware();
    this.setupRoutes();
  }

  setupMiddleware() {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.ethers.io"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.ethers.io"],
          connectSrc: ["'self'", "wss:", "https:"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
    }));

    // CORS
    this.app.use(cors({
      origin: process.env.ADMIN_BASE_URL || `http://localhost:${config.server.port}`,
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
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Static files
    this.app.use(express.static(path.join(__dirname, '../public')));

    // Trust proxy for accurate IP addresses
    this.app.set('trust proxy', 1);
  }

  setupRoutes() {
    // API routes
    this.app.use('/api', apiRoutes);
    this.app.use('/api/admin', adminRoutes);

    // Admin panel
    this.app.get('/admin', (req, res) => {
      res.sendFile(path.join(__dirname, '../public/admin.html'));
    });

    // Root redirect to admin
    this.app.get('/', (req, res) => {
      res.redirect('/admin');
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({ error: 'Not found' });
    });

    // Error handler
    this.app.use((error, req, res, next) => {
      console.error('Server error:', error);
      res.status(500).json({ 
        error: config.server.env === 'production' ? 'Internal server error' : error.message 
      });
    });
  }

  async connectDatabase() {
    try {
      if (config.database.mongodb) {
        await mongoose.connect(config.database.mongodb, {
          useNewUrlParser: true,
          useUnifiedTopology: true,
        });
        console.log('Connected to MongoDB');
      } else if (config.database.postgres) {
        // PostgreSQL connection would be handled by Sequelize
        console.log('PostgreSQL configuration detected (not implemented in this version)');
      } else {
        throw new Error('No database configuration found');
      }
    } catch (error) {
      console.error('Database connection failed:', error);
      throw error;
    }
  }

  async start() {
    try {
      // Connect to database
      await this.connectDatabase();

      // Initialize monitor service
      const monitorInitialized = await this.monitor.initialize();
      if (!monitorInitialized) {
        throw new Error('Failed to initialize monitor service');
      }

      // Start server
      this.server = this.app.listen(config.server.port, () => {
        console.log(`🚀 Server running on port ${config.server.port}`);
        console.log(`📊 Admin panel: http://localhost:${config.server.port}/admin`);
        console.log(`🔍 Health check: http://localhost:${config.server.port}/api/health`);
        console.log(`📈 Metrics: http://localhost:${config.server.port}/api/metrics`);
      });

      // Graceful shutdown
      process.on('SIGTERM', () => this.shutdown());
      process.on('SIGINT', () => this.shutdown());

    } catch (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
  }

  async shutdown() {
    console.log('Shutting down server...');
    
    if (this.server) {
      this.server.close(() => {
        console.log('HTTP server closed');
      });
    }

    await this.monitor.stop();
    await mongoose.disconnect();
    
    console.log('Server shutdown complete');
    process.exit(0);
  }
}

// Start server
const server = new Server();
server.start().catch(error => {
  console.error('Server startup failed:', error);
  process.exit(1);
});

module.exports = Server;