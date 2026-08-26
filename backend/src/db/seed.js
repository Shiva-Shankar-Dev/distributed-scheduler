// Seed Script for Codity Queue Database
const { db } = require('./index');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

function seedDatabase() {
  console.log('🌱 Starting Database Seeding...');

  // 1. Create Default Organization
  const orgId = 'org_default_01';
  db.prepare(`
    INSERT OR IGNORE INTO organizations (id, name)
    VALUES (?, ?)
  `).run(orgId, 'Codity Core Tech Org');

  // 2. Create Admin & Developer Users
  const passwordHash = bcrypt.hashSync('admin123', 10);
  db.prepare(`
    INSERT OR IGNORE INTO users (id, org_id, name, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    'usr_admin_01', orgId, 'Placement Evaluator (Admin)', 'admin@codity.ai', passwordHash, 'ADMIN'
  );

  db.prepare(`
    INSERT OR IGNORE INTO users (id, org_id, name, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    'usr_dev_01', orgId, 'Lead Backend Engineer', 'dev@codity.ai', passwordHash, 'DEVELOPER'
  );

  // 3. Create Default Project
  const projectId = 'proj_codity_01';
  db.prepare(`
    INSERT OR IGNORE INTO projects (id, org_id, name, slug, api_key)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    projectId, orgId, 'E-Commerce Platform Scheduler', 'ecommerce-core', 'codity_live_sk_9f8a3b2c1d'
  );

  // 4. Create Retry Policies (Fixed, Linear, Exponential)
  const policyExpId = 'pol_exponential_01';
  db.prepare(`
    INSERT OR IGNORE INTO retry_policies (id, project_id, name, strategy, max_retries, initial_interval_ms, max_interval_ms, backoff_factor)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    policyExpId, projectId, 'Exponential Backoff (Default)', 'EXPONENTIAL', 3, 1000, 30000, 2.0
  );

  const policyLinearId = 'pol_linear_01';
  db.prepare(`
    INSERT OR IGNORE INTO retry_policies (id, project_id, name, strategy, max_retries, initial_interval_ms, max_interval_ms, backoff_factor)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    policyLinearId, projectId, 'Linear Backoff', 'LINEAR', 5, 2000, 20000, 1.0
  );

  const policyFixedId = 'pol_fixed_01';
  db.prepare(`
    INSERT OR IGNORE INTO retry_policies (id, project_id, name, strategy, max_retries, initial_interval_ms, max_interval_ms, backoff_factor)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    policyFixedId, projectId, 'Fixed Delay (30s)', 'FIXED', 3, 5000, 5000, 1.0
  );

  // 5. Create Queues
  const qHighId = 'q_high_priority';
  db.prepare(`
    INSERT OR IGNORE INTO queues (id, project_id, name, priority, concurrency_limit, status, retry_policy_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    qHighId, projectId, 'payments-high-priority', 10, 5, 'ACTIVE', policyExpId
  );

  const qNormalId = 'q_emails_normal';
  db.prepare(`
    INSERT OR IGNORE INTO queues (id, project_id, name, priority, concurrency_limit, status, retry_policy_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    qNormalId, projectId, 'email-notifications', 5, 10, 'ACTIVE', policyLinearId
  );

  const qReportsId = 'q_reports_low';
  db.prepare(`
    INSERT OR IGNORE INTO queues (id, project_id, name, priority, concurrency_limit, status, retry_policy_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    qReportsId, projectId, 'analytics-reports', 2, 2, 'ACTIVE', policyFixedId
  );

  // 6. Create Recurring Scheduled Jobs (Cron)
  db.prepare(`
    INSERT OR IGNORE INTO scheduled_jobs (id, queue_id, name, cron_expression, payload, status, next_run_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+1 minute'))
  `).run(
    'sch_hourly_cleanup', qReportsId, 'Hourly Cache Cleanup & Metrics Aggregation', '0 * * * *',
    JSON.stringify({ task: 'cache_cleanup', dry_run: false }), 'ACTIVE'
  );

  db.prepare(`
    INSERT OR IGNORE INTO scheduled_jobs (id, queue_id, name, cron_expression, payload, status, next_run_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+5 minutes'))
  `).run(
    'sch_daily_digest', qNormalId, 'Daily User Activity Email Digest', '0 8 * * *',
    JSON.stringify({ task: 'email_digest', template: 'daily_summary' }), 'ACTIVE'
  );

  // 7. Create Sample Jobs (Queued, Completed, Failed, DLQ)
  const sampleJobs = [
    {
      id: 'job_sample_payment_01',
      queue_id: qHighId,
      name: 'Process Stripe Payment #8492',
      payload: JSON.stringify({ amount: 149.99, currency: 'USD', customer: 'cust_9201' }),
      status: 'QUEUED',
      priority: 9,
      max_retries: 3
    },
    {
      id: 'job_sample_email_welcome',
      queue_id: qNormalId,
      name: 'Send Welcome Email to Sarah Jenkins',
      payload: JSON.stringify({ email: 'sarah@example.com', name: 'Sarah Jenkins' }),
      status: 'QUEUED',
      priority: 5,
      max_retries: 3
    },
    {
      id: 'job_sample_report_gen',
      queue_id: qReportsId,
      name: 'Generate Q3 Financial Summary PDF',
      payload: JSON.stringify({ quarter: 'Q3', year: 2026, format: 'PDF' }),
      status: 'QUEUED',
      priority: 3,
      max_retries: 2
    }
  ];

  for (const job of sampleJobs) {
    db.prepare(`
      INSERT OR IGNORE INTO jobs (id, queue_id, name, payload, status, priority, max_retries)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(job.id, job.queue_id, job.name, job.payload, job.status, job.priority, job.max_retries);
  }

  // 8. Create a Dead Letter Queue (DLQ) Entry for demonstration
  const dlqJobId = 'job_failed_webhook_99';
  db.prepare(`
    INSERT OR IGNORE INTO jobs (id, queue_id, name, payload, status, priority, retry_count, max_retries)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    dlqJobId, qHighId, 'Deliver Webhook Event order.refunded',
    JSON.stringify({ endpoint: 'https://api.partner.com/webhooks', event: 'order.refunded' }),
    'DEAD_LETTER', 8, 3, 3
  );

  db.prepare(`
    INSERT OR IGNORE INTO dead_letter_queue (id, job_id, queue_id, failed_reason, retry_count, ai_failure_summary, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    'dlq_entry_01', dlqJobId, qHighId,
    'HTTP 504 Gateway Timeout: Target endpoint api.partner.com failed to respond after 30000ms.',
    3,
    '🤖 AI Diagnostic: Connection timed out 3 consecutive times. Target server appears offline or rate-limiting incoming webhooks. Recommended action: Verify target server status or trigger manual replay when online.',
    'PENDING'
  );

  console.log('✅ Database Seeding Completed Successfully!');
}

if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;
