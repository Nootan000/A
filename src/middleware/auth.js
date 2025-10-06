const bcrypt = require('bcryptjs');
const config = require('../config');

// Simple password-based authentication middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    return res.status(401).json({ 
      success: false, 
      error: 'Authentication required' 
    });
  }

  const credentials = Buffer.from(authHeader.split(' ')[1], 'base64').toString();
  const [username, password] = credentials.split(':');

  // Simple username/password check (in production, use proper user management)
  if (username === 'admin' && password === config.admin.password) {
    req.user = { username: 'admin' };
    return next();
  }

  res.status(401).json({ 
    success: false, 
    error: 'Invalid credentials' 
  });
};

// IP whitelist middleware
const checkIPWhitelist = (req, res, next) => {
  if (config.admin.ipWhitelist.length === 0) {
    return next(); // No whitelist configured
  }

  const clientIP = req.ip || req.connection.remoteAddress;
  const isAllowed = config.admin.ipWhitelist.some(ip => {
    if (ip === clientIP) return true;
    if (ip.includes('*')) {
      const pattern = ip.replace(/\*/g, '.*');
      return new RegExp(`^${pattern}$`).test(clientIP);
    }
    return false;
  });

  if (!isAllowed) {
    return res.status(403).json({ 
      success: false, 
      error: 'Access denied from this IP address' 
    });
  }

  next();
};

module.exports = {
  authenticate,
  checkIPWhitelist
};