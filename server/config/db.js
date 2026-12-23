import mongoose from 'mongoose';
import { config } from './env.js';

/**
 * Connect to MongoDB. Accepts an explicit URI so scripts/tests can override it.
 */
export async function connectDB(uri = config.mongoUri, options = {}) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    ...options,
  });
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export default connectDB;
