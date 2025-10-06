import mongoose from 'mongoose';
import config from '../config/index.js';

class DatabaseService {
  constructor() {
    this.isConnected = false;
  }

  async connect() {
    try {
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });

      mongoose.connection.on('connected', () => {
        console.log('✅ MongoDB connected');
        this.isConnected = true;
      });

      mongoose.connection.on('error', (err) => {
        console.error('❌ MongoDB error:', err.message);
        this.isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        console.log('⚠️  MongoDB disconnected');
        this.isConnected = false;
      });

      return true;
    } catch (error) {
      console.error('❌ Failed to connect to MongoDB:', error.message);
      this.isConnected = false;
      return false;
    }
  }

  async disconnect() {
    await mongoose.connection.close();
    this.isConnected = false;
    console.log('🔌 MongoDB disconnected');
  }
}

export const databaseService = new DatabaseService();
