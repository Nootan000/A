const { MongoClient } = require('mongodb');
const { Pool } = require('pg');
const { config } = require('../config');
const logger = require('../utils/logger');

class DatabaseService {
  constructor() {
    this.type = config.database.type;
    this.client = null;
    this.db = null;
  }

  async connect() {
    if (this.type === 'mongodb') {
      await this.connectMongoDB();
    } else if (this.type === 'postgres') {
      await this.connectPostgreSQL();
    } else {
      throw new Error(`Unsupported database type: ${this.type}`);
    }
  }

  async connectMongoDB() {
    try {
      this.client = new MongoClient(config.database.mongodb.uri);
      await this.client.connect();
      this.db = this.client.db();
      
      // Create indexes
      await this.db.collection('approvals').createIndex({ txHash: 1 }, { unique: true });
      await this.db.collection('approvals').createIndex({ owner: 1 });
      await this.db.collection('approvals').createIndex({ spender: 1 });
      await this.db.collection('approvals').createIndex({ detectedAt: -1 });
      
      logger.info('MongoDB connected and indexed');
    } catch (error) {
      logger.error('MongoDB connection failed:', error);
      throw error;
    }
  }

  async connectPostgreSQL() {
    try {
      this.client = new Pool({ connectionString: config.database.postgres.uri });
      
      // Create table if not exists
      await this.client.query(`
        CREATE TABLE IF NOT EXISTS approvals (
          id SERIAL PRIMARY KEY,
          tx_hash VARCHAR(66) UNIQUE NOT NULL,
          owner VARCHAR(42) NOT NULL,
          spender VARCHAR(42) NOT NULL,
          value_raw VARCHAR(100) NOT NULL,
          value_human VARCHAR(100) NOT NULL,
          balance_raw VARCHAR(100),
          balance_human VARCHAR(100),
          allowance_raw VARCHAR(100),
          allowance_human VARCHAR(100),
          unlimited_flag BOOLEAN NOT NULL,
          will_cover BOOLEAN,
          block_number BIGINT NOT NULL,
          detected_at TIMESTAMP NOT NULL DEFAULT NOW(),
          confirmed_at TIMESTAMP,
          processed BOOLEAN DEFAULT FALSE,
          processed_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      
      // Create indexes
      await this.client.query('CREATE INDEX IF NOT EXISTS idx_approvals_owner ON approvals(owner)');
      await this.client.query('CREATE INDEX IF NOT EXISTS idx_approvals_spender ON approvals(spender)');
      await this.client.query('CREATE INDEX IF NOT EXISTS idx_approvals_detected_at ON approvals(detected_at DESC)');
      await this.client.query('CREATE INDEX IF NOT EXISTS idx_approvals_processed ON approvals(processed)');
      
      logger.info('PostgreSQL connected and table created');
    } catch (error) {
      logger.error('PostgreSQL connection failed:', error);
      throw error;
    }
  }

  async insertApproval(approval) {
    if (this.type === 'mongodb') {
      return await this.insertApprovalMongoDB(approval);
    } else {
      return await this.insertApprovalPostgreSQL(approval);
    }
  }

  async insertApprovalMongoDB(approval) {
    try {
      const result = await this.db.collection('approvals').insertOne({
        ...approval,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return result.insertedId;
    } catch (error) {
      if (error.code === 11000) {
        logger.warn(`Duplicate approval detected: ${approval.txHash}`);
        return null;
      }
      throw error;
    }
  }

  async insertApprovalPostgreSQL(approval) {
    try {
      const result = await this.client.query(`
        INSERT INTO approvals (
          tx_hash, owner, spender, value_raw, value_human,
          balance_raw, balance_human, allowance_raw, allowance_human,
          unlimited_flag, will_cover, block_number, detected_at, confirmed_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING id
      `, [
        approval.txHash, approval.owner, approval.spender,
        approval.valueRaw, approval.valueHuman, approval.balanceRaw,
        approval.balanceHuman, approval.allowanceRaw, approval.allowanceHuman,
        approval.unlimitedFlag, approval.willCover, approval.blockNumber,
        approval.detectedAt, approval.confirmedAt
      ]);
      return result.rows[0].id;
    } catch (error) {
      if (error.code === '23505') { // unique violation
        logger.warn(`Duplicate approval detected: ${approval.txHash}`);
        return null;
      }
      throw error;
    }
  }

  async updateApprovalConfirmed(txHash, confirmedAt, balanceData) {
    if (this.type === 'mongodb') {
      return await this.updateApprovalConfirmedMongoDB(txHash, confirmedAt, balanceData);
    } else {
      return await this.updateApprovalConfirmedPostgreSQL(txHash, confirmedAt, balanceData);
    }
  }

  async updateApprovalConfirmedMongoDB(txHash, confirmedAt, balanceData) {
    await this.db.collection('approvals').updateOne(
      { txHash },
      { 
        $set: { 
          confirmedAt,
          ...balanceData,
          updatedAt: new Date()
        }
      }
    );
  }

  async updateApprovalConfirmedPostgreSQL(txHash, confirmedAt, balanceData) {
    await this.client.query(`
      UPDATE approvals 
      SET confirmed_at = $1, balance_raw = $2, balance_human = $3,
          allowance_raw = $4, allowance_human = $5, will_cover = $6,
          updated_at = NOW()
      WHERE tx_hash = $7
    `, [
      confirmedAt, balanceData.balanceRaw, balanceData.balanceHuman,
      balanceData.allowanceRaw, balanceData.allowanceHuman, balanceData.willCover,
      txHash
    ]);
  }

  async markProcessed(txHash) {
    if (this.type === 'mongodb') {
      return await this.markProcessedMongoDB(txHash);
    } else {
      return await this.markProcessedPostgreSQL(txHash);
    }
  }

  async markProcessedMongoDB(txHash) {
    await this.db.collection('approvals').updateOne(
      { txHash },
      { 
        $set: { 
          processed: true,
          processedAt: new Date(),
          updatedAt: new Date()
        }
      }
    );
  }

  async markProcessedPostgreSQL(txHash) {
    await this.client.query(`
      UPDATE approvals 
      SET processed = true, processed_at = NOW(), updated_at = NOW()
      WHERE tx_hash = $1
    `, [txHash]);
  }

  async getApprovals(limit = 100, offset = 0) {
    if (this.type === 'mongodb') {
      return await this.getApprovalsMongoDB(limit, offset);
    } else {
      return await this.getApprovalsPostgreSQL(limit, offset);
    }
  }

  async getApprovalsMongoDB(limit, offset) {
    return await this.db.collection('approvals')
      .find({})
      .sort({ detectedAt: -1 })
      .skip(offset)
      .limit(limit)
      .toArray();
  }

  async getApprovalsPostgreSQL(limit, offset) {
    const result = await this.client.query(`
      SELECT * FROM approvals 
      ORDER BY detected_at DESC 
      LIMIT $1 OFFSET $2
    `, [limit, offset]);
    return result.rows;
  }

  async getApprovalByTxHash(txHash) {
    if (this.type === 'mongodb') {
      return await this.db.collection('approvals').findOne({ txHash });
    } else {
      const result = await this.client.query('SELECT * FROM approvals WHERE tx_hash = $1', [txHash]);
      return result.rows[0] || null;
    }
  }

  async disconnect() {
    if (this.client) {
      if (this.type === 'mongodb') {
        await this.client.close();
      } else {
        await this.client.end();
      }
    }
  }
}

module.exports = new DatabaseService();