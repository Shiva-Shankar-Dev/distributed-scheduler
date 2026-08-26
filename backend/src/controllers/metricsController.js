const { db } = require('../db');

function getSystemMetrics(req, res) {
  // Counts by job status
  const statusCounts = db.prepare(`
    SELECT status, COUNT(*) as count
    FROM jobs
    GROUP BY status
  `).all();

  const statusMap = {
    QUEUED: 0,
    SCHEDULED: 0,
    CLAIMED: 0,
    RUNNING: 0,
    COMPLETED: 0,
    FAILED: 0,
    CANCELLED: 0,
    DEAD_LETTER: 0
  };

  for (const row of statusCounts) {
    statusMap[row.status] = row.count;
  }

  // Active workers count
  const activeWorkers = db.prepare("SELECT COUNT(*) as count FROM workers WHERE status IN ('ACTIVE', 'IDLE')").get().count;

  // Active queues count
  const activeQueues = db.prepare("SELECT COUNT(*) as count FROM queues WHERE status = 'ACTIVE'").get().count;

  // Average execution time in ms (completed jobs)
  const avgDuration = db.prepare(`
    SELECT AVG(duration_ms) as avg_duration
    FROM job_executions
    WHERE status = 'COMPLETED'
  `).get().avg_duration || 0;

  // Throughput over last 1 hour (grouped by 5 minute buckets)
  const throughputHistory = db.prepare(`
    SELECT
      strftime('%H:%M', started_at) as time_bucket,
      COUNT(*) as executed_count,
      SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) as completed_count,
      SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed_count
    FROM job_executions
    WHERE started_at >= datetime('now', '-1 hour')
    GROUP BY time_bucket
    ORDER BY time_bucket ASC
    LIMIT 20
  `).all();

  res.json({
    metrics: {
      status_counts: statusMap,
      active_workers: activeWorkers,
      active_queues: activeQueues,
      avg_duration_ms: Math.round(avgDuration),
      throughput_history: throughputHistory
    }
  });
}

function getScheduledJobs(req, res) {
  const scheduled = db.prepare(`
    SELECT sj.*, q.name as queue_name
    FROM scheduled_jobs sj
    JOIN queues q ON sj.queue_id = q.id
    ORDER BY sj.created_at DESC
  `).all();

  res.json({ scheduled_jobs: scheduled });
}

function createScheduledJob(req, res) {
  const { queue_id, name, cron_expression, payload = {} } = req.body;
  if (!queue_id || !name || !cron_expression) {
    return res.status(400).json({ error: 'queue_id, name, and cron_expression are required' });
  }

  const { v4: uuidv4 } = require('uuid');
  const cronParser = require('cron-parser');

  let nextRun = new Date().toISOString().replace('T', ' ').substring(0, 19);
  try {
    const interval = cronParser.parseExpression(cron_expression);
    nextRun = interval.next().toDate().toISOString().replace('T', ' ').substring(0, 19);
  } catch (err) {
    return res.status(400).json({ error: `Invalid cron expression: ${err.message}` });
  }

  const id = `sch_${uuidv4().substring(0, 8)}`;
  const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);

  db.prepare(`
    INSERT INTO scheduled_jobs (id, queue_id, name, cron_expression, payload, status, next_run_at)
    VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?)
  `).run(id, queue_id, name, cron_expression, payloadStr, nextRun);

  const job = db.prepare('SELECT * FROM scheduled_jobs WHERE id = ?').get(id);
  res.status(201).json({ scheduled_job: job });
}

module.exports = {
  getSystemMetrics,
  getScheduledJobs,
  createScheduledJob
};
