const express = require('express');
const router = express.Router();
const config = require('../config');
const { authenticate, checkIPWhitelist } = require('../middleware/auth');

// Serve admin panel HTML
router.get('/', checkIPWhitelist, (req, res) => {
  try {
    // Read the HTML file and replace the SPENDER_ADDRESS placeholder
    const fs = require('fs');
    const path = require('path');
    const htmlPath = path.join(__dirname, '../views/admin.html');
    let html = fs.readFileSync(htmlPath, 'utf8');
    
    // Replace placeholder with actual spender address
    html = html.replace('{{SPENDER_ADDRESS}}', config.spenderAddress);
    
    res.send(html);
  } catch (error) {
    console.error('Error serving admin panel:', error);
    res.status(500).send('Error loading admin panel');
  }
});

// API endpoints for admin panel (protected)
router.use('/api', authenticate, require('./api'));

module.exports = router;