const App = require('./app');
const logger = require('./utils/logger');

async function main() {
  try {
    logger.info('Starting Unlimited Approval Monitor...');
    
    const app = new App();
    await app.initialize();
    await app.start();
    
    logger.info('🚀 Unlimited Approval Monitor is running!');
    logger.info('📊 Monitor will detect unlimited approvals in real-time');
    logger.info('📱 Telegram notifications are configured');
    logger.info('🔧 Admin panel is available for manual actions');
    
  } catch (error) {
    logger.error('Failed to start application:', error);
    process.exit(1);
  }
}

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Start the application
main();