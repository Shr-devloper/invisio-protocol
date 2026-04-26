import mongoose from 'mongoose';

/**
 * @param {string} uri
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDb(uri) {
  if (!uri) {
    throw new Error('MONGO_URI is not set. Add it to your .env file.');
  }

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri);
    // eslint-disable-next-line no-console
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('MongoDB connection error:', err.message);
    throw err;
  }
}

export function disconnectDb() {
  return mongoose.disconnect();
}
