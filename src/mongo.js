import { MongoClient } from 'mongodb';
import { config } from './config.js';

let mongoClient;
let collections = {};

export async function initMongo() {
  if (!config.mongoUri) {
    console.log('[mongo] MONGO_URI not set, persistence disabled');
    return { db: null, detections: null };
  }
  mongoClient = new MongoClient(config.mongoUri);
  await mongoClient.connect();
  const db = mongoClient.db(config.mongoDb);
  collections.detections = db.collection('detections');
  await collections.detections.createIndex({ txHash: 1 }, { unique: true });
  await collections.detections.createIndex({ blockNumber: -1 });
  await collections.detections.createIndex({ processed: 1 });
  // Example document shape:
  // {
  //   txHash, owner, spender, value: string, decimals: number,
  //   blockNumber: number, detectedAt: Date, confirmedAt?: Date,
  //   processed: boolean,
  //   balanceRaw?: string, allowanceRaw?: string
  // }
  console.log('[mongo] connected');
  return { db, detections: collections.detections };
}

export function getCollections() {
  return collections;
}

export async function closeMongo() {
  if (mongoClient) {
    await mongoClient.close();
  }
}
