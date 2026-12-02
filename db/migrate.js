const fs = require('node:fs');
const path = require('node:path');
const { pool } = require('../src/config/db');

async function migrate() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  await pool.query(sql);
  console.log('Database schema applied successfully.');
}

migrate()
  .catch((err) => {
    const details = err.errors
      ? err.errors.map((e) => e.message).join('; ')
      : err.message || err.code || String(err);
    console.error('Migration failed:', details);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
