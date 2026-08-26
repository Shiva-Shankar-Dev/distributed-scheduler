/**
 * Worker Engine & Execution Pool
 * Manages worker lifecycle, atomic polling, task execution, retry scheduling,
 * DLQ escalation, and heartbeat telemetry.
 */

const os = require('os');
const { db, claimNextJob } = require('../db');
const { calculateNextRetryTime } = require('./retryCalculator');
const { generateAiFailureSummary } = require('./aiSummarizer');
const { v4: uuidv4 } = require('uuid');
const EventEmitter = require('events');

class WorkerEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.workerId = options.workerId || `worker_${uuidv4().substring(0, 8)}`;
    this.workerName = options.workerName || `Worker-${os.hostname()}-${process.pid}`;
    this.hostname = os.hostname();
    this.ipAddress = options.ipAddress || '127.0.0.1';
    this.maxConcurrency = options.maxConcurrency || 5;
    this.pollIntervalMs = options.pollIntervalMs || 1000;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs || 5000;

    this.isRunning = false;
    this.isDraining = false;
    this.activeJobs = new Map(); // jobId -> executionContext
    this.pollTimer = null;
    this.heartbeatTimer = null;
  }

  /**
   * Register and start worker loop
   */
  async start() {
    if (this.isRunning) return;
    this.isRunning = true;

    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    // Upsert worker entry
    db.prepare(`
      INSERT INTO workers (id, name, hostname, ip_address, status, current_concurrency, max_concurrency, last_heartbeat_at, started_at)
      VALUES (?, ?, ?, ?, 'ACTIVE', 0, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = 'ACTIVE',
        last_heartbeat_at = excluded.last_heartbeat_at
    `).run(this.workerId, this.workerName, this.hostname, this.ipAddress, this.maxConcurrency, now, now);

    console.log(`🚀 [WorkerEngine] Worker "${this.workerName}" (${this.workerId}) started with max concurrency ${this.maxConcurrency}`);

    // Start Telemetry Heartbeat
    this.sendHeartbeat();
    this.heartbeatTimer = setInterval(() => this.sendHeartbeat(), this.heartbeatIntervalMs);

    // Start Polling Loop
    this.scheduleNextPoll(0);
  }

  /**
   * Heartbeat Telemetry Logger
   */
  sendHeartbeat() {
    if (!this.isRunning) return;

    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const cpuUsage = Math.min(100, Math.round(os.loadavg()[0] * 10 * 100) / 100);
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const memoryUsage = Math.round(((totalMem - freeMem) / totalMem) * 100 * 100) / 100;
    const activeCount = this.activeJobs.size;

    const status = this.isDraining ? 'DRAINING' : (activeCount > 0 ? 'ACTIVE' : 'IDLE');

    try {
      db.prepare(`
        UPDATE workers
        SET status = ?, current_concurrency = ?, last_heartbeat_at = ?
        WHERE id = ?
      `).run(status, activeCount, now, this.workerId);

      const heartbeatId = `hb_${uuidv4().substring(0, 8)}`;
      db.prepare(`
        INSERT INTO worker_heartbeats (id, worker_id, cpu_usage, memory_usage, active_jobs_count, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(heartbeatId, this.workerId, cpuUsage, memoryUsage, activeCount, now);

      this.emit('heartbeat', { workerId: this.workerId, status, activeCount, cpuUsage, memoryUsage });
    } catch (err) {
      console.error('[WorkerEngine] Error sending heartbeat:', err);
    }
  }

  /**
   * Polling Loop
   */
  scheduleNextPoll(delayMs = this.pollIntervalMs) {
    if (!this.isRunning || this.isDraining) return;
    this.pollTimer = setTimeout(async () => {
      await this.poll();
      this.scheduleNextPoll();
    }, delayMs);
  }

  async poll() {
    if (!this.isRunning || this.isDraining) return;
    if (this.activeJobs.size >= this.maxConcurrency) return;

    try {
      // Attempt atomic job claim
      const job = claimNextJob(this.workerId, this.maxConcurrency);
      if (job) {
        // Execute claimed job concurrently
        this.executeJob(job).catch(err => {
          console.error(`[WorkerEngine] Uncaught error during job ${job.id} execution:`, err);
        });
      }
    } catch (err) {
      console.error('[WorkerEngine] Error polling jobs:', err);
    }
  }

  /**
   * Execute Job
   */
  async executeJob(job) {
    const executionId = `exec_${uuidv4().substring(0, 8)}`;
    const attemptNumber = job.retry_count + 1;
    const startTime = Date.now();
    const startedAtIso = new Date(startTime).toISOString().replace('T', ' ').substring(0, 19);

    this.activeJobs.set(job.id, { executionId, startTime });
    this.emit('job:started', { jobId: job.id, workerId: this.workerId, attemptNumber });

    // 1. Record Execution Record & Update Job to RUNNING
    db.prepare(`
      UPDATE jobs SET status = 'RUNNING', updated_at = ? WHERE id = ?
    `).run(startedAtIso, job.id);

    db.prepare(`
      INSERT INTO job_executions (id, job_id, worker_id, attempt_number, status, started_at)
      VALUES (?, ?, ?, ?, 'RUNNING', ?)
    `).run(executionId, job.id, this.workerId, attemptNumber, startedAtIso);

    this.logJobEvent(executionId, job.id, 'INFO', `Execution attempt #${attemptNumber} initiated on ${this.workerName}`);

    // Parse payload
    let payload = {};
    try {
      payload = typeof job.payload === 'string' ? JSON.parse(job.payload) : (job.payload || {});
    } catch (e) {
      payload = {};
    }

    let success = false;
    let errorMessage = null;
    let errorStack = null;

    try {
      // Execute payload task logic
      await this.runTaskPayload(job, payload, executionId);
      success = true;
    } catch (err) {
      success = false;
      errorMessage = err.message || 'Task execution failed';
      errorStack = err.stack || '';
    }

    const durationMs = Date.now() - startTime;
    const completedAtIso = new Date().toISOString().replace('T', ' ').substring(0, 19);

    this.activeJobs.delete(job.id);

    if (success) {
      // --- SUCCESS LIFECYCLE ---
      db.prepare(`
        UPDATE job_executions
        SET status = 'COMPLETED', completed_at = ?, duration_ms = ?
        WHERE id = ?
      `).run(completedAtIso, durationMs, executionId);

      db.prepare(`
        UPDATE jobs
        SET status = 'COMPLETED', updated_at = ?
        WHERE id = ?
      `).run(completedAtIso, job.id);

      this.logJobEvent(executionId, job.id, 'INFO', `Execution completed successfully in ${durationMs}ms`);
      console.log(`✅ [WorkerEngine] Job "${job.name}" (${job.id}) COMPLETED in ${durationMs}ms`);
      this.emit('job:completed', { jobId: job.id, durationMs });
    } else {
      // --- FAILURE / RETRY LIFECYCLE ---
      db.prepare(`
        UPDATE job_executions
        SET status = 'FAILED', completed_at = ?, duration_ms = ?, error_message = ?, error_stack = ?
        WHERE id = ?
      `).run(completedAtIso, durationMs, errorMessage, errorStack, executionId);

      this.logJobEvent(executionId, job.id, 'ERROR', `Attempt failed: ${errorMessage}`);

      const currentRetries = job.retry_count + 1;
      const maxRetries = job.max_retries;

      if (currentRetries < maxRetries) {
        // Fetch queue retry policy
        const queuePolicy = db.prepare(`
          SELECT rp.* FROM queues q
          JOIN retry_policies rp ON q.retry_policy_id = rp.id
          WHERE q.id = ?
        `).get(job.queue_id);

        const retrySchedule = calculateNextRetryTime(currentRetries, queuePolicy);

        db.prepare(`
          UPDATE jobs
          SET status = 'SCHEDULED', retry_count = ?, run_at = ?, updated_at = ?
          WHERE id = ?
        `).run(currentRetries, retrySchedule.nextRunAt, completedAtIso, job.id);

        this.logJobEvent(
          executionId, job.id, 'WARN',
          `Retry #${currentRetries}/${maxRetries} scheduled for ${retrySchedule.nextRunAt} (delay: ${retrySchedule.delayMs}ms)`
        );

        console.warn(`🔄 [WorkerEngine] Job "${job.name}" FAILED. Scheduling retry #${currentRetries} in ${retrySchedule.delayMs}ms`);
        this.emit('job:retried', { jobId: job.id, nextRunAt: retrySchedule.nextRunAt });
      } else {
        // Max retries reached -> Route to DEAD LETTER QUEUE (DLQ)
        const aiSummary = generateAiFailureSummary(errorMessage, errorStack, currentRetries);

        db.prepare(`
          UPDATE jobs
          SET status = 'DEAD_LETTER', retry_count = ?, updated_at = ?
          WHERE id = ?
        `).run(currentRetries, completedAtIso, job.id);

        const dlqId = `dlq_${uuidv4().substring(0, 8)}`;
        db.prepare(`
          INSERT INTO dead_letter_queue (id, job_id, queue_id, failed_reason, retry_count, ai_failure_summary, moved_at, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')
          ON CONFLICT(job_id) DO UPDATE SET
            failed_reason = excluded.failed_reason,
            retry_count = excluded.retry_count,
            ai_failure_summary = excluded.ai_failure_summary,
            moved_at = excluded.moved_at,
            status = 'PENDING'
        `).run(dlqId, job.id, job.queue_id, errorMessage, currentRetries, aiSummary, completedAtIso);

        this.logJobEvent(executionId, job.id, 'ERROR', `Max retries exhausted (${currentRetries}/${maxRetries}). Moved to Dead Letter Queue.`);
        console.error(`💀 [WorkerEngine] Job "${job.name}" DEAD LETTER QUEUED. Exhausted ${maxRetries} retries.`);
        this.emit('job:dlq', { jobId: job.id, aiSummary });
      }
    }
  }

  /**
   * Task Runner Executor
   */
  async runTaskPayload(job, payload, executionId) {
    const taskType = payload.task || 'DEFAULT';

    // Simulate task processing work
    if (taskType === 'FAIL_SIMULATION' || payload.force_fail) {
      await new Promise(r => setTimeout(r, 400));
      throw new Error(payload.fail_message || 'Simulated execution error triggered by payload flag force_fail=true');
    }

    if (taskType === 'HTTP_REQUEST') {
      this.logJobEvent(executionId, job.id, 'INFO', `Sending HTTP request to ${payload.url || 'http://api.internal/webhook'}`);
      await new Promise(r => setTimeout(r, 600));
      if (payload.simulate_504) {
        throw new Error('HTTP 504 Gateway Timeout from target service');
      }
      return;
    }

    if (taskType === 'MATH_CALCULATION') {
      this.logJobEvent(executionId, job.id, 'INFO', 'Performing matrix sum calculation...');
      let sum = 0;
      for (let i = 0; i < 500000; i++) sum += i;
      this.logJobEvent(executionId, job.id, 'INFO', `Calculation result computed: ${sum}`);
      return;
    }

    // Default processing delay
    const latency = payload.latency_ms || Math.floor(Math.random() * 400) + 300;
    this.logJobEvent(executionId, job.id, 'INFO', `Executing task payload. Allocated compute budget ${latency}ms`);
    await new Promise(r => setTimeout(r, latency));
  }

  logJobEvent(executionId, jobId, level, message) {
    try {
      const logId = `log_${uuidv4().substring(0, 8)}`;
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
      db.prepare(`
        INSERT INTO job_logs (id, job_execution_id, job_id, level, message, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(logId, executionId, jobId, level, message, now);
    } catch (err) {
      console.error('[WorkerEngine] Error writing job log:', err);
    }
  }

  /**
   * Graceful Shutdown
   */
  async gracefulShutdown() {
    console.log(`🛑 [WorkerEngine] Graceful shutdown initiated for worker ${this.workerName}...`);
    this.isDraining = true;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);

    // Wait for active jobs to complete (timeout: 10s)
    const shutdownStart = Date.now();
    while (this.activeJobs.size > 0 && Date.now() - shutdownStart < 10000) {
      console.log(`⏳ Waiting for ${this.activeJobs.size} active jobs to complete...`);
      await new Promise(r => setTimeout(r, 500));
    }

    this.isRunning = false;
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    db.prepare(`UPDATE workers SET status = 'OFFLINE', last_heartbeat_at = ? WHERE id = ?`).run(now, this.workerId);
    console.log(`👋 [WorkerEngine] Worker ${this.workerName} offline.`);
  }
}

module.exports = WorkerEngine;
