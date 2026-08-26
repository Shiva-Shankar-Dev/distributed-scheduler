import { describe, it, expect, beforeAll } from 'vitest';
const request = require('supertest');
const { app } = require('../src/server');
const seedDatabase = require('../src/db/seed');

describe('REST API Endpoint Tests', () => {
  beforeAll(() => {
    seedDatabase();
  });

  it('GET /api/v1/health should return HEALTHY status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('HEALTHY');
  });

  it('GET /api/v1/queues should return active queues list', async () => {
    const res = await request(app).get('/api/v1/queues');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.queues)).toBe(true);
    expect(res.body.queues.length).toBeGreaterThan(0);
  });

  it('POST /api/v1/jobs should enqueue a job with idempotency support', async () => {
    const queueRes = await request(app).get('/api/v1/queues');
    const queueId = queueRes.body.queues[0].id;
    const idempotencyKey = `idem_test_${Date.now()}`;

    const res1 = await request(app).post('/api/v1/jobs').send({
      queue_id: queueId,
      name: 'Integration Test Task',
      idempotency_key: idempotencyKey,
      payload: { task: 'DEFAULT' }
    });

    expect(res1.status).toBe(201);
    expect(res1.body.job.idempotency_key).toBe(idempotencyKey);

    // Duplicate request with same idempotency key
    const res2 = await request(app).post('/api/v1/jobs').send({
      queue_id: queueId,
      name: 'Integration Test Task',
      idempotency_key: idempotencyKey,
      payload: { task: 'DEFAULT' }
    });

    expect(res2.status).toBe(200);
    expect(res2.body.idempotent_reused).toBe(true);
    expect(res2.body.job.id).toBe(res1.body.job.id);
  });
});
