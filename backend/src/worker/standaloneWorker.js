/**
 * Standalone Worker Process Launcher
 * Runs worker engine + orphan job recovery loop + cron processor loop.
 */

const WorkerEngine = require('./workerEngine');
const { recoverOrphanJobs } = require('./orphanRecovery');
const { processCronSchedules } = require('../services/cronService');

const workerId = process.env.WORKER_ID || `worker_node_${Math.floor(Math.random() * 9000) + 1000}`;
const concurrency = parseInt(process.env.WORKER_CONCURRENCY || '5', 10);

const worker = new WorkerEngine({
  workerId,
  workerName: `WorkerCluster-${workerId}`,
  maxConcurrency: concurrency
});

worker.start();

// Run orphan recovery check every 10 seconds
setInterval(() => recoverOrphanJobs(), 10000);

// Run cron schedule check every 15 seconds
setInterval(() => processCronSchedules(), 15000);

// Handle graceful shutdown signals
process.on('SIGINT', async () => {
  await worker.gracefulShutdown();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await worker.gracefulShutdown();
  process.exit(0);
});
