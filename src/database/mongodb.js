const mongoose = require('mongoose');
const config = require('../config');

class MongoDBClient {
  constructor() {
    this.connected = false;
  }

  async connect() {
    try {
      await mongoose.connect(config.mongodb.uri, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
      });
      
      this.connected = true;
      console.log('MongoDB connected successfully');
    } catch (error) {
      console.error('MongoDB connection error:', error);
      throw error;
    }
  }

  async disconnect() {
    try {
      await mongoose.disconnect();
      this.connected = false;
      console.log('MongoDB disconnected');
    } catch (error) {
      console.error('MongoDB disconnect error:', error);
      throw error;
    }
  }

  isConnected() {
    return this.connected && mongoose.connection.readyState === 1;
  }

  getConnection() {
    return mongoose.connection;
  }
}

module.exports = new MongoDBClient();