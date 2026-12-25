const Redis = require('ioredis');
const env = require('./env');

function createRedisClient() {
  const client = new Redis(env.redisUrl, {
    // BullMQ requires null so blocking commands wait instead of failing after 20 retries.
    maxRetriesPerRequest: null,
    retryStrategy(times) {
      return Math.min(times * 200, 5000);
    },
  });

  // ioredis emits unhandled 'error' events that crash Node if no listener is attached.
  client.on('error', (err) => {
    console.error('Redis connection error:', err.message || err.code || String(err));
  });

  client.on('ready', () => {
    console.log('Redis connected and ready.');
  });

  return client;
}

const redis = createRedisClient();
module.exports = {
  redis,
  createRedisClient,
};
