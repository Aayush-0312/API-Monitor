const { Pool } = require('pg');
const env = require('./env');

function shouldUseSsl(connectionString) {
  const { hostname, searchParams } = new URL(connectionString);
  if (searchParams.get('sslmode') === 'disable') return false;
  return hostname !== 'localhost' && hostname !== '127.0.0.1';
}

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl: shouldUseSsl(env.databaseUrl) ? { rejectUnauthorized: false } : false,
});

// Idle client errors emit on the pool; without a listener Node crashes.
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

function query(text, params) {
  return pool.query(text, params);
}

module.exports = {
  pool,
  query,
};
