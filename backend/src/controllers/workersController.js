const { db } = require('../db');
const { broadcastEvent } = require('../middleware/events');

function getWorkers(req, res) {
  const workers = db.prepare(`
    SELECT w.*,
      (
        SELECT JSON_GROUP_ARRAY(
          JSON_OBJECT('id', hb.id, 'cpu', hb.cpu_usage, 'memory', hb.memory_usage, 'active_jobs', hb.active_jobs_count, 'time', hb.timestamp)
        )
        FROM (
          SELECT * FROM worker_heartbeats WHERE worker_id = w.id ORDER BY timestamp DESC LIMIT 10
        ) hb
      ) as recent_telemetry
    FROM workers w
    ORDER BY w.started_at DESC
  `).all();

  const formattedWorkers = workers.map(w => ({
    ...w,
    recent_telemetry: w.recent_telemetry ? JSON.parse(w.recent_telemetry) : []
  }));

  res.json({ workers: formattedWorkers });
}

function drainWorker(req, res) {
  const { id } = req.params;

  const worker = db.prepare('SELECT * FROM workers WHERE id = ?').get(id);
  if (!worker) {
    return res.status(404).json({ error: 'Worker not found' });
  }

  db.prepare(`UPDATE workers SET status = 'DRAINING' WHERE id = ?`).run(id);

  broadcastEvent('WORKER_DRAINING', { worker_id: id });
  res.json({ message: `Worker ${worker.name} set to DRAINING mode`, worker_id: id });
}

module.exports = {
  getWorkers,
  drainWorker
};
