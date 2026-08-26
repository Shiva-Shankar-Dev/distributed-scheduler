/**
 * Stale Worker Telemetry & Orphan Job Recovery Subsystem
 * Monitors worker heartbeats. If a worker stops sending heartbeats for >15 seconds,
 * marks worker as OFFLINE and resets all stuck CLAIMED/RUNNING jobs back to QUEUED.
 */

const { db } = require('../db');

function recoverOrphanJobs() {
  const HEARTBEAT_TIMEOUT_SECONDS = 15;

  try {
    // 1. Identify stale workers
    const staleWorkers = db.prepare(`
      SELECT id, name FROM workers
      WHERE status IN ('ACTIVE', 'IDLE')
        AND last_heartbeat_at < datetime('now', '-${HEARTBEAT_TIMEOUT_SECONDS} seconds')
    `).all();

    for (const worker of staleWorkers) {
      console.warn(`[OrphanRecovery] Worker ${worker.name} (${worker.id}) missed heartbeats. Marking OFFLINE.`);

      db.prepare(`
        UPDATE workers SET status = 'OFFLINE' WHERE id = ?
      `).run(worker.id);

      // Reclaim stuck jobs assigned to this worker
      const stuckExecutions = db.prepare(`
        SELECT je.job_id, je.id as execution_id
        FROM job_executions je
        WHERE je.worker_id = ? AND je.status = 'RUNNING'
      `).all();

      for (const exec of stuckExecutions) {
        db.prepare(`
          UPDATE job_executions
          SET status = 'FAILED', error_message = 'Worker crashed / lost heartbeat', completed_at = datetime('now')
          WHERE id = ?
        `).run(exec.execution_id);

        db.prepare(`
          UPDATE jobs
          SET status = 'QUEUED', updated_at = datetime('now')
          WHERE id = ? AND status IN ('CLAIMED', 'RUNNING')
        `).run(exec.job_id);

        console.log(`[OrphanRecovery] Requeued orphaned job ${exec.job_id}`);
      }
    }
  } catch (err) {
    console.error('[OrphanRecovery] Error during recovery check:', err);
  }
}

module.exports = {
  recoverOrphanJobs
};
