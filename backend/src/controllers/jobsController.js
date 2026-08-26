const { db } = require('../db');
const { v4: uuidv4 } = require('uuid');
const { broadcastEvent } = require('../middleware/events');

function getJobs(req, res) {
  const { queue_id, status, search, page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  let whereClauses = [];
  let params = [];

  if (queue_id) {
    whereClauses.push('j.queue_id = ?');
    params.push(queue_id);
  }

  if (status) {
    whereClauses.push('j.status = ?');
    params.push(status);
  }

  if (search) {
    whereClauses.push('(j.name LIKE ? OR j.id LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  const totalCount = db.prepare(`SELECT COUNT(*) as count FROM jobs j ${whereSql}`).get(...params).count;

  const jobs = db.prepare(`
    SELECT j.*, q.name as queue_name
    FROM jobs j
    JOIN queues q ON j.queue_id = q.id
    ${whereSql}
    ORDER BY j.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit, 10), offset);

  res.json({
    jobs,
    pagination: {
      total: totalCount,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      totalPages: Math.ceil(totalCount / parseInt(limit, 10))
    }
  });
}

function getJobById(req, res) {
  const { id } = req.params;

  const job = db.prepare(`
    SELECT j.*, q.name as queue_name
    FROM jobs j
    JOIN queues q ON j.queue_id = q.id
    WHERE j.id = ?
  `).get(id);

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  const executions = db.prepare(`
    SELECT je.*, w.name as worker_name
    FROM job_executions je
    LEFT JOIN workers w ON je.worker_id = w.id
    WHERE je.job_id = ?
    ORDER BY je.attempt_number ASC
  `).all(id);

  const logs = db.prepare(`
    SELECT * FROM job_logs
    WHERE job_id = ?
    ORDER BY timestamp ASC
  `).all(id);

  let dependency = null;
  if (job.depends_on_job_id) {
    dependency = db.prepare('SELECT id, name, status FROM jobs WHERE id = ?').get(job.depends_on_job_id);
  }

  res.json({
    job,
    executions,
    logs,
    dependency
  });
}

function createJob(req, res) {
  const {
    queue_id,
    name,
    payload = {},
    priority = 5,
    delay_ms,
    scheduled_at,
    max_retries = 3,
    idempotency_key,
    depends_on_job_id
  } = req.body;

  if (!queue_id || !name) {
    return res.status(400).json({ error: 'queue_id and name are required' });
  }

  // Idempotency check
  if (idempotency_key) {
    const existing = db.prepare('SELECT * FROM jobs WHERE idempotency_key = ?').get(idempotency_key);
    if (existing) {
      return res.status(200).json({ job: existing, idempotent_reused: true });
    }
  }

  const id = `job_${uuidv4().substring(0, 8)}`;
  const now = new Date();
  let runAtDate = now;

  if (delay_ms) {
    runAtDate = new Date(now.getTime() + parseInt(delay_ms, 10));
  } else if (scheduled_at) {
    runAtDate = new Date(scheduled_at);
  }

  const runAtIso = runAtDate.toISOString().replace('T', ' ').substring(0, 19);
  const nowIso = now.toISOString().replace('T', ' ').substring(0, 19);
  const status = runAtDate > now ? 'SCHEDULED' : 'QUEUED';
  const stringifiedPayload = typeof payload === 'string' ? payload : JSON.stringify(payload);

  try {
    db.prepare(`
      INSERT INTO jobs (id, queue_id, name, payload, status, priority, max_retries, run_at, scheduled_at, idempotency_key, depends_on_job_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, queue_id, name, stringifiedPayload, status, priority, max_retries,
      runAtIso, scheduled_at || null, idempotency_key || null, depends_on_job_id || null, nowIso, nowIso
    );

    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
    broadcastEvent('JOB_CREATED', job);
    res.status(201).json({ job });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function createBatchJobs(req, res) {
  const { batch_name, queue_id, jobs } = req.body;
  if (!queue_id || !Array.isArray(jobs) || jobs.length === 0) {
    return res.status(400).json({ error: 'queue_id and array of jobs are required' });
  }

  const batchId = `batch_${uuidv4().substring(0, 8)}`;
  const createdJobs = [];

  const insertStmt = db.prepare(`
    INSERT INTO jobs (id, queue_id, batch_id, name, payload, status, priority, max_retries, run_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'QUEUED', ?, ?, datetime('now'), datetime('now'), datetime('now'))
  `);

  const createBatchTx = db.transaction(() => {
    for (const item of jobs) {
      const jobId = `job_${uuidv4().substring(0, 8)}`;
      const payloadStr = typeof item.payload === 'string' ? item.payload : JSON.stringify(item.payload || {});
      insertStmt.run(jobId, queue_id, batchId, item.name || batch_name || 'Batch Task', payloadStr, item.priority || 5, item.max_retries || 3);
      createdJobs.push(jobId);
    }
  });

  try {
    createBatchTx();
    broadcastEvent('BATCH_CREATED', { batchId, count: createdJobs.length });
    res.status(201).json({ batch_id: batchId, count: createdJobs.length, job_ids: createdJobs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function cancelJob(req, res) {
  const { id } = req.params;

  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  if (job.status === 'RUNNING') {
    return res.status(400).json({ error: 'Cannot cancel a job that is currently RUNNING on a worker' });
  }

  db.prepare(`UPDATE jobs SET status = 'CANCELLED', updated_at = datetime('now') WHERE id = ?`).run(id);
  const updated = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);

  broadcastEvent('JOB_CANCELLED', updated);
  res.json({ job: updated });
}

function retryJob(req, res) {
  const { id } = req.params;

  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  db.prepare(`
    UPDATE jobs
    SET status = 'QUEUED', retry_count = 0, run_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(id);

  // If in DLQ, remove or mark resolved
  db.prepare(`UPDATE dead_letter_queue SET status = 'REPLAYED', resolved_at = datetime('now') WHERE job_id = ?`).run(id);

  const updated = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  broadcastEvent('JOB_RETRIED', updated);
  res.json({ job: updated });
}

module.exports = {
  getJobs,
  getJobById,
  createJob,
  createBatchJobs,
  cancelJob,
  retryJob
};
