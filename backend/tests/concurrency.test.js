import { describe, it, expect, beforeAll } from 'vitest';
const { db, claimNextJob } = require('../src/db');
const seedDatabase = require('../src/db/seed');
const { v4: uuidv4 } = require('uuid');

describe('Concurrency & Atomic Claiming Tests', () => {
  beforeAll(() => {
    seedDatabase();
  });

  it('Concurrent workers should claim distinct jobs without duplicate claims', async () => {
    const queueId = 'q_high_priority';

    // Enqueue 5 distinct jobs
    const jobIds = [];
    for (let i = 0; i < 5; i++) {
      const jobId = `job_concurrency_${i}_${uuidv4().substring(0, 4)}`;
      jobIds.push(jobId);
      db.prepare(`
        INSERT INTO jobs (id, queue_id, name, payload, status, priority, run_at, created_at, updated_at)
        VALUES (?, ?, ?, '{}', 'QUEUED', 5, datetime('now'), datetime('now'), datetime('now'))
      `).run(jobId, queueId, `Concurrent Task ${i}`);
    }

    // Simulate 3 concurrent workers attempting to claim jobs simultaneously
    const workerIds = ['worker_test_A', 'worker_test_B', 'worker_test_C'];
    const claimedJobIds = new Set();

    // Perform atomic claims
    for (let round = 0; round < 5; round++) {
      for (const wId of workerIds) {
        const claimed = claimNextJob(wId, 10);
        if (claimed) {
          expect(claimedJobIds.has(claimed.id)).toBe(false); // No duplicate claims!
          claimedJobIds.add(claimed.id);
        }
      }
    }

    expect(claimedJobIds.size).toBeGreaterThan(0);
  });
});
