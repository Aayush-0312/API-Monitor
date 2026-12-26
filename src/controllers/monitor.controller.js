const {
  createMonitor,
  listMonitorsByUser,
  findMonitorByIdForUser,
  updateMonitor,
  setMonitorPaused,
  deleteMonitor,
} = require('../models/monitor.model');
const {
  WINDOW_INTERVALS,
  getDashboardMonitors,
  getMonitorStats,
  getRecentPingLogs,
} = require('../models/pingLog.model');
const { validateMonitorUrl } = require('../utils/ssrf');
const { scheduleMonitor, removeMonitorSchedule } = require('../services/scheduler.service');
const { getMonitorState, clearMonitorState } = require('../services/stateMachine.service');

async function create(req, res) {
  const { name, url, method, expected_status, interval_seconds } = req.body;

  try {
    const ssrfCheck = await validateMonitorUrl(url);
    if (!ssrfCheck.ok) {
      return res.status(400).json({ message: ssrfCheck.reason });
    }

    const monitor = await createMonitor({
      userId: req.user.id,
      name,
      url: ssrfCheck.url,
      method,
      expectedStatus: expected_status,
      intervalSeconds: interval_seconds,
    });

    await scheduleMonitor(monitor);

    return res.status(201).json({
      message: 'Monitor created successfully',
      monitor,
    });
  } catch (err) {
    console.error('Create monitor error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function list(req, res) {
  try {
    const monitors = await listMonitorsByUser(req.user.id);
    return res.json({ monitors });
  } catch (err) {
    console.error('List monitors error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getOne(req, res) {
  try {
    const monitor = await findMonitorByIdForUser(req.params.id, req.user.id);
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }
    return res.json({ monitor });
  } catch (err) {
    console.error('Get monitor error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function update(req, res) {
  const updates = { ...req.body };

  try {
    if (updates.url !== undefined) {
      const ssrfCheck = await validateMonitorUrl(updates.url);
      if (!ssrfCheck.ok) {
        return res.status(400).json({ message: ssrfCheck.reason });
      }
      updates.url = ssrfCheck.url;
    }

    const monitor = await updateMonitor(req.params.id, req.user.id, updates);
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }

    if (monitor.is_paused) {
      await removeMonitorSchedule(monitor.id);
    } else {
      await scheduleMonitor(monitor);
    }

    return res.json({
      message: 'Monitor updated successfully',
      monitor,
    });
  } catch (err) {
    console.error('Update monitor error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function pause(req, res) {
  try {
    const monitor = await setMonitorPaused(req.params.id, req.user.id, true);
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }
    await removeMonitorSchedule(monitor.id);
    return res.json({ message: 'Monitor paused', monitor });
  } catch (err) {
    console.error('Pause monitor error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function resume(req, res) {
  try {
    const monitor = await setMonitorPaused(req.params.id, req.user.id, false);
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }
    await scheduleMonitor(monitor);
    return res.json({ message: 'Monitor resumed', monitor });
  } catch (err) {
    console.error('Resume monitor error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function remove(req, res) {
  try {
    const deleted = await deleteMonitor(req.params.id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Monitor not found' });
    }
    await removeMonitorSchedule(deleted.id);
    await clearMonitorState(deleted.id);
    return res.json({ message: 'Monitor deleted successfully' });
  } catch (err) {
    console.error('Delete monitor error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function summary(req, res) {
  try {
    const rows = await getDashboardMonitors(req.user.id);
    const monitors = await Promise.all(
      rows.map(async (row) => {
        const state = await getMonitorState(row.id);
        return {
          ...row,
          liveStatus: state.status,
          consecutiveFailures: state.consecutiveFailures,
        };
      })
    );
    return res.json({ monitors });
  } catch (err) {
    console.error('Monitor summary error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function stats(req, res) {
  const windowKey = String(req.query.window || '24h');
  if (!WINDOW_INTERVALS[windowKey]) {
    return res.status(400).json({ message: 'Invalid window. Use 24h, 7d, or 30d' });
  }

  try {
    const monitor = await findMonitorByIdForUser(req.params.id, req.user.id);
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }
    const metrics = await getMonitorStats(monitor.id, windowKey);
    return res.json({ monitorId: monitor.id, window: windowKey, stats: metrics });
  } catch (err) {
    console.error('Monitor stats error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function logs(req, res) {
  const parsedLimit = Number.parseInt(String(req.query.limit || '20'), 10);
  const limit = Number.isInteger(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 20;

  try {
    const monitor = await findMonitorByIdForUser(req.params.id, req.user.id);
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }
    const pingLogs = await getRecentPingLogs(monitor.id, limit);
    return res.json({ monitorId: monitor.id, logs: pingLogs });
  } catch (err) {
    console.error('Monitor logs error:', err.message || err.code || String(err));
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  create,
  list,
  summary,
  stats,
  logs,
  getOne,
  update,
  pause,
  resume,
  remove,
};
