const { db } = require('../db');
const { v4: uuidv4 } = require('uuid');

function getProjects(req, res) {
  const projects = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM queues q WHERE q.project_id = p.id) as queue_count
    FROM projects p
    ORDER BY p.created_at DESC
  `).all();
  res.json({ projects });
}

function createProject(req, res) {
  const { name, slug } = req.body;
  if (!name || !slug) {
    return res.status(400).json({ error: 'Name and slug are required' });
  }

  const id = `proj_${uuidv4().substring(0, 8)}`;
  const apiKey = `codity_live_sk_${uuidv4().substring(0, 16)}`;
  const orgId = req.user ? req.user.org_id : 'org_default_01';

  try {
    db.prepare(`
      INSERT INTO projects (id, org_id, name, slug, api_key)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, orgId, name, slug, apiKey);

    // Also create default exponential retry policy for new project
    const policyId = `pol_${uuidv4().substring(0, 8)}`;
    db.prepare(`
      INSERT INTO retry_policies (id, project_id, name, strategy, max_retries, initial_interval_ms, max_interval_ms, backoff_factor)
      VALUES (?, ?, 'Default Exponential', 'EXPONENTIAL', 3, 1000, 30000, 2.0)
    `).run(policyId, id);

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    res.status(201).json({ project });
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Project with this slug or API key already exists' });
    }
    res.status(500).json({ error: err.message });
  }
}

function getRetryPolicies(req, res) {
  const policies = db.prepare('SELECT * FROM retry_policies ORDER BY created_at DESC').all();
  res.json({ retry_policies: policies });
}

function createRetryPolicy(req, res) {
  const { project_id, name, strategy, max_retries, initial_interval_ms, max_interval_ms, backoff_factor } = req.body;
  if (!project_id || !name || !strategy) {
    return res.status(400).json({ error: 'project_id, name, and strategy are required' });
  }

  const id = `pol_${uuidv4().substring(0, 8)}`;
  db.prepare(`
    INSERT INTO retry_policies (id, project_id, name, strategy, max_retries, initial_interval_ms, max_interval_ms, backoff_factor)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, project_id, name, strategy, max_retries || 3, initial_interval_ms || 1000, max_interval_ms || 60000, backoff_factor || 2.0);

  const policy = db.prepare('SELECT * FROM retry_policies WHERE id = ?').get(id);
  res.status(201).json({ retry_policy: policy });
}

module.exports = {
  getProjects,
  createProject,
  getRetryPolicies,
  createRetryPolicy
};
