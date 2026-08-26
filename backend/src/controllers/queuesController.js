const { db } = require('../db');
const { v4: uuidv4 } = require('uuid');
const { broadcastEvent } = require('../middleware/events');

function getQueues(req, res) {
  const queues = db.prepare(`
    SELECT q.*, rp.name as retry_policy_name, rp.strategy as retry_strategy,
      (SELECT COUNT(*) FROM jobs j WHERE j.queue_id = q.id AND j.status = 'QUEUED') as queued_jobs,
      (SELECT COUNT(*) FROM jobs j WHERE j.queue_id = q.id AND j.status = 'RUNNING') as running_jobs,
      (SELECT COUNT(*) FROM jobs j WHERE j.queue_id = q.id AND j.status = 'COMPLETED') as completed_jobs,
      (SELECT COUNT(*) FROM jobs j WHERE j.queue_id = q.id AND j.status = 'FAILED') as failed_jobs,
      (SELECT COUNT(*) FROM jobs j WHERE j.queue_id = q.id AND j.status = 'DEAD_LETTER') as dlq_jobs
    FROM queues q
    LEFT JOIN retry_policies rp ON q.retry_policy_id = rp.id
    ORDER BY q.priority DESC, q.created_at ASC
  `).all();

  res.json({ queues });
}

function createQueue(req, res) {
  const { project_id, name, priority, concurrency_limit, retry_policy_id } = req.body;
  if (!project_id || !name) {
    return res.status(400).json({ error: 'project_id and name are required' });
  }

  const id = `q_${name.toLowerCase().replace(/[^a-z0-9_]/g, '_')}_${uuidv4().substring(0, 4)}`;
  try {
    db.prepare(`
      INSERT INTO queues (id, project_id, name, priority, concurrency_limit, retry_policy_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, project_id, name, priority || 5, concurrency_limit || 10, retry_policy_id || null);

    const queue = db.prepare('SELECT * FROM queues WHERE id = ?').get(id);
    broadcastEvent('QUEUE_CREATED', queue);
    res.status(201).json({ queue });
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'A queue with this name already exists in the project' });
    }
    res.status(500).json({ error: err.message });
  }
}

function updateQueue(req, res) {
  const { id } = req.params;
  const { priority, concurrency_limit, status, retry_policy_id } = req.body;

  const existing = db.prepare('SELECT * FROM queues WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Queue not found' });
  }

  const newPriority = priority !== undefined ? priority : existing.priority;
  const newConcurrency = concurrency_limit !== undefined ? concurrency_limit : existing.concurrency_limit;
  const newStatus = status !== undefined ? status : existing.status;
  const newPolicy = retry_policy_id !== undefined ? retry_policy_id : existing.retry_policy_id;

  db.prepare(`
    UPDATE queues
    SET priority = ?, concurrency_limit = ?, status = ?, retry_policy_id = ?
    WHERE id = ?
  `).run(newPriority, newConcurrency, newStatus, newPolicy, id);

  const updatedQueue = db.prepare('SELECT * FROM queues WHERE id = ?').get(id);
  broadcastEvent('QUEUE_UPDATED', updatedQueue);
  res.json({ queue: updatedQueue });
}

module.exports = {
  getQueues,
  createQueue,
  updateQueue
};
