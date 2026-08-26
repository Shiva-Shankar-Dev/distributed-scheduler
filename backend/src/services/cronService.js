/**
 * Cron Scheduled Jobs Service
 * Periodically checks scheduled_jobs table and enqueues jobs when cron schedule triggers.
 */

const { db } = require('../db');
const cronParser = require('cron-parser');
const { v4: uuidv4 } = require('uuid');

function processCronSchedules() {
  try {
    const dueSchedules = db.prepare(`
      SELECT * FROM scheduled_jobs
      WHERE status = 'ACTIVE' AND next_run_at <= datetime('now')
    `).all();

    for (const schedule of dueSchedules) {
      const jobId = `job_cron_${uuidv4().substring(0, 8)}`;
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

      // 1. Enqueue Job
      db.prepare(`
        INSERT INTO jobs (id, queue_id, name, payload, status, priority, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'QUEUED', 5, ?, ?)
      `).run(jobId, schedule.queue_id, schedule.name, schedule.payload, now, now);

      // 2. Calculate Next Run Time
      let nextRun = now;
      try {
        const interval = cronParser.parseExpression(schedule.cron_expression);
        nextRun = interval.next().toDate().toISOString().replace('T', ' ').substring(0, 19);
      } catch (err) {
        // Fallback: 1 hour if parse error
        const fallback = new Date(Date.now() + 3600000);
        nextRun = fallback.toISOString().replace('T', ' ').substring(0, 19);
      }

      // 3. Update Scheduled Job record
      db.prepare(`
        UPDATE scheduled_jobs
        SET last_run_at = ?, next_run_at = ?
        WHERE id = ?
      `).run(now, nextRun, schedule.id);

      console.log(`[CronService] Triggered cron job "${schedule.name}" -> Enqueued job ${jobId}. Next run: ${nextRun}`);
    }
  } catch (err) {
    console.error('[CronService] Error processing cron schedules:', err);
  }
}

module.exports = {
  processCronSchedules
};
