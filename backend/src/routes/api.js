const express = require('express');
const router = express.Router();

const { authenticateToken, requireRole } = require('../middleware/auth');
const { handleSseConnection } = require('../middleware/events');

const authController = require('../controllers/authController');
const projectsController = require('../controllers/projectsController');
const queuesController = require('../controllers/queuesController');
const jobsController = require('../controllers/jobsController');
const dlqController = require('../controllers/dlqController');
const workersController = require('../controllers/workersController');
const metricsController = require('../controllers/metricsController');

// 1. SSE Stream Route for Live Dashboard
router.get('/events', handleSseConnection);

// 2. Auth Routes
router.post('/auth/login', authController.login);
router.post('/auth/register', authController.register);
router.get('/auth/me', authenticateToken, authController.getCurrentUser);

// 3. Projects & Retry Policies
router.get('/projects', authenticateToken, projectsController.getProjects);
router.post('/projects', authenticateToken, requireRole(['ADMIN', 'DEVELOPER']), projectsController.createProject);
router.get('/retry-policies', authenticateToken, projectsController.getRetryPolicies);
router.post('/retry-policies', authenticateToken, requireRole(['ADMIN', 'DEVELOPER']), projectsController.createRetryPolicy);

// 4. Queues Routes
router.get('/queues', authenticateToken, queuesController.getQueues);
router.post('/queues', authenticateToken, requireRole(['ADMIN', 'DEVELOPER']), queuesController.createQueue);
router.patch('/queues/:id', authenticateToken, requireRole(['ADMIN', 'DEVELOPER']), queuesController.updateQueue);

// 5. Jobs Routes
router.get('/jobs', authenticateToken, jobsController.getJobs);
router.get('/jobs/:id', authenticateToken, jobsController.getJobById);
router.post('/jobs', authenticateToken, jobsController.createJob);
router.post('/jobs/batch', authenticateToken, jobsController.createBatchJobs);
router.post('/jobs/:id/cancel', authenticateToken, jobsController.cancelJob);
router.post('/jobs/:id/retry', authenticateToken, jobsController.retryJob);

// 6. Dead Letter Queue (DLQ) Routes
router.get('/dlq', authenticateToken, dlqController.getDlqEntries);
router.post('/dlq/:id/replay', authenticateToken, dlqController.replayDlqEntry);
router.post('/dlq/bulk-replay', authenticateToken, dlqController.bulkReplayDlq);
router.post('/dlq/:id/discard', authenticateToken, dlqController.discardDlqEntry);

// 7. Workers Routes
router.get('/workers', authenticateToken, workersController.getWorkers);
router.patch('/workers/:id/drain', authenticateToken, requireRole(['ADMIN']), workersController.drainWorker);

// 8. Metrics & Scheduled Jobs
router.get('/metrics/system', authenticateToken, metricsController.getSystemMetrics);
router.get('/scheduled-jobs', authenticateToken, metricsController.getScheduledJobs);
router.post('/scheduled-jobs', authenticateToken, requireRole(['ADMIN', 'DEVELOPER']), metricsController.createScheduledJob);

module.exports = router;
