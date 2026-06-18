import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';
import { config } from './index.js';

export const connectDB = async () => {
  try {
    if (!config.mongodbUri) {
      throw new Error('MONGODB_URI is not configured in environment variables');
    }

    const conn = await mongoose.connect(config.mongodbUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 10000
    });
    
    logger.info(`✅ MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    logger.error(`❌ MongoDB Connection Error: ${error.message}`);
    logger.error('Make sure MongoDB is running and MONGODB_URI is correctly configured');
    // Continue without database - data will be stored in memory only
    logger.warn('⚠️  Continuing without database - data will be stored in memory only');
    return null;
  }
};

export default connectDB;
