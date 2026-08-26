// Database Connection & Helper Functions with Atomic Concurrency
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const schemaSQL = require('./schema');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../../data/codity_queue.db');

// Ensure directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Connect SQLite with WAL mode & high-concurrency PRAGMAs
const db = new Database(DB_PATH, { verbose: process.env.NODE_ENV === 'test' ? null : null });
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');
db.pragma('foreign_keys = ON');

// Initialize Schema
db.exec(schemaSQL);

/**
 * Atomically claim the next queued/scheduled job for a specific worker
 * Respects queue priorities, per-queue concurrency limits, and job dependencies.
 */
const claimNextJob = db.transaction((workerId, maxWorkerConcurrency) => {
  // Check current active jobs count for this worker
  const activeWorkerJobs = db.prepare(`
    SELECT COUNT(*) as count FROM jobs j
    JOIN job_executions je ON j.id = je.job_id
    WHERE je.worker_id = ? AND je.status = 'RUNNING'
  `).get(workerId).count;

  if (activeWorkerJobs >= maxWorkerConcurrency) {
    return null; // Worker full
  }

  // Find eligible candidate job from an active queue that hasn't hit its concurrency limit
  const candidate = db.prepare(`
    SELECT j.*, q.concurrency_limit as q_concurrency_limit
    FROM jobs j
    JOIN queues q ON j.queue_id = q.id
    WHERE q.status = 'ACTIVE'
      AND (j.status = 'QUEUED' OR (j.status = 'SCHEDULED' AND j.run_at <= datetime('now')))
      AND (
        j.depends_on_job_id IS NULL OR
        (SELECT status FROM jobs WHERE id = j.depends_on_job_id) = 'COMPLETED'
      )
      AND (
        SELECT COUNT(*) FROM jobs active_j
        WHERE active_j.queue_id = q.id AND active_j.status IN ('CLAIMED', 'RUNNING')
      ) < q.concurrency_limit
    ORDER BY q.priority DESC, j.priority DESC, j.created_at ASC
    LIMIT 1
  `).get();

  if (!candidate) {
    return null;
  }

  // Atomic update to claim job
  const result = db.prepare(`
    UPDATE jobs
    SET status = 'CLAIMED', updated_at = datetime('now')
    WHERE id = ? AND status IN ('QUEUED', 'SCHEDULED')
  `).run(candidate.id);

  if (result.changes === 1) {
    return candidate;
  }

  return null;
});

module.exports = {
  db,
  claimNextJob
};
