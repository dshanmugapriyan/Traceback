const mongoose = require('mongoose');
const { isPlaceholder } = require('./env');

let isConnected = false;

async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;

  if (isPlaceholder(mongoUri)) {
    throw new Error(
      'MONGODB_URI is not configured. Provide a valid MongoDB Atlas connection string in Backend/.env.'
    );
  }

  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    isConnected = true;
  });

  mongoose.connection.on('error', (err) => {
    isConnected = false;
    if (process.env.NODE_ENV !== 'test') {
      console.error('[MongoDB] Connection error:', err.message);
    }
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
  });

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    family: 4,
  });

  isConnected = true;
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    connected: isConnected && mongoose.connection.readyState === 1,
    state: states[mongoose.connection.readyState] || 'unknown',
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
  };
}

module.exports = {
  connectDB,
  disconnectDB,
  getDBStatus,
};
