const { query } = require('../config/db');

const MONITOR_COLUMNS = `
  id, user_id, name, url, method, expected_status,
  interval_seconds, is_paused, created_at, updated_at
`;

async function createMonitor({
  userId,
  name,
  url,
  method = 'GET',
  expectedStatus = 200,
  intervalSeconds = 300,
}) {
  const result = await query(
    `INSERT INTO monitors (user_id, name, url, method, expected_status, interval_seconds)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${MONITOR_COLUMNS}`,
    [userId, name, url, method, expectedStatus, intervalSeconds]
  );
  return result.rows[0];
}

async function listMonitorsByUser(userId) {
  const result = await query(
    `SELECT ${MONITOR_COLUMNS}
     FROM monitors
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return result.rows;
}

async function listActiveMonitors() {
  const result = await query(
    `SELECT ${MONITOR_COLUMNS}
     FROM monitors
     WHERE is_paused = FALSE
     ORDER BY id ASC`
  );
  return result.rows;
}

async function findMonitorById(monitorId) {
  const result = await query(
    `SELECT ${MONITOR_COLUMNS}
     FROM monitors
     WHERE id = $1`,
    [monitorId]
  );
  return result.rows[0] || null;
}

async function findMonitorWithOwnerById(monitorId) {
  const result = await query(
    `SELECT m.id, m.user_id, m.name, m.url, m.method, m.expected_status,
            m.interval_seconds, m.is_paused, m.created_at, m.updated_at,
            u.email AS owner_email
     FROM monitors m
     JOIN users u ON u.id = m.user_id
     WHERE m.id = $1`,
    [monitorId]
  );
  return result.rows[0] || null;
}

async function findMonitorByIdForUser(monitorId, userId) {
  const result = await query(
    `SELECT ${MONITOR_COLUMNS}
     FROM monitors
     WHERE id = $1 AND user_id = $2`,
    [monitorId, userId]
  );
  return result.rows[0] || null;
}

const UPDATABLE_COLUMNS = {
  name: 'name',
  url: 'url',
  method: 'method',
  expected_status: 'expected_status',
  interval_seconds: 'interval_seconds',
  is_paused: 'is_paused',
};

async function updateMonitor(monitorId, userId, updates) {
  const setClauses = [];
  const values = [];

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (updates[key] !== undefined) {
      values.push(updates[key]);
      setClauses.push(`${column} = $${values.length}`);
    }
  }

  if (setClauses.length === 0) {
    return findMonitorByIdForUser(monitorId, userId);
  }

  setClauses.push('updated_at = NOW()');
  values.push(monitorId, userId);

  const result = await query(
    `UPDATE monitors
     SET ${setClauses.join(', ')}
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING ${MONITOR_COLUMNS}`,
    values
  );
  return result.rows[0] || null;
}

async function setMonitorPaused(monitorId, userId, isPaused) {
  return updateMonitor(monitorId, userId, { is_paused: isPaused });
}

async function deleteMonitor(monitorId, userId) {
  const result = await query(
    `DELETE FROM monitors
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [monitorId, userId]
  );
  return result.rows[0] || null;
}

module.exports = {
  createMonitor,
  listMonitorsByUser,
  listActiveMonitors,
  findMonitorById,
  findMonitorWithOwnerById,
  findMonitorByIdForUser,
  updateMonitor,
  setMonitorPaused,
  deleteMonitor,
};
