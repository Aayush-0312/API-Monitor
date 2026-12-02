// Use to validate env variables
const dotenv = require('dotenv');
dotenv.config();

const REQUIRED_VARS = ['DATABASE_URL', 'REDIS_URL', 'JWT_SECRET'];

// Fail fast at startup so misconfiguration never surfaces mid-request.
const missing = REQUIRED_VARS.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const VALID_ENVS = ['development', 'production', 'test'];
const nodeEnv = process.env.NODE_ENV || 'development';
if (!VALID_ENVS.includes(nodeEnv)) {
  console.error(`Invalid NODE_ENV "${nodeEnv}". Expected one of: ${VALID_ENVS.join(', ')}`);
  process.exit(1);
}

function parsePositiveInt(value, fallback, name) {
  if (value === undefined || value === '') return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    console.error(`Invalid ${name} "${value}". Must be a positive integer.`);
    process.exit(1);
  }
  return parsed;
}

const port = parsePositiveInt(process.env.PORT, 3000, 'PORT');
if (port > 65535) {
  console.error(`Invalid PORT "${port}". Must be between 1 and 65535.`);
  process.exit(1);
}

// Freeze config to prevent accidental runtime mutation across modules.
const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port,
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL,
  jwt: Object.freeze({
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  }),
  worker: Object.freeze({
    concurrency: parsePositiveInt(process.env.WORKER_CONCURRENCY, 10, 'WORKER_CONCURRENCY'),
    probeTimeoutMs: parsePositiveInt(process.env.PROBE_TIMEOUT_MS, 5000, 'PROBE_TIMEOUT_MS'),
    failureThreshold: parsePositiveInt(process.env.FAILURE_THRESHOLD, 3, 'FAILURE_THRESHOLD'),
  }),
  smtp: Object.freeze({
    host: process.env.SMTP_HOST || '',
    port: parsePositiveInt(process.env.SMTP_PORT, 587, 'SMTP_PORT'),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.ALERT_FROM_EMAIL || '',
  }),
});

module.exports = env;
