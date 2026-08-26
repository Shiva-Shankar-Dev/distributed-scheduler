const express = require('express');
const cors = require('cors');
const path = require('path');
const { db } = require('./db');
const seedDatabase = require('./db/seed');
const apiRoutes = require('./routes/api');
const WorkerEngine = require('./worker/workerEngine');
const { recoverOrphanJobs } = require('./worker/orphanRecovery');
const { processCronSchedules } = require('./services/cronService');

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS & JSON Body Parsing
app.use(cors());
app.use(express.json());

// Seed initial database if empty
seedDatabase();

// Mount API routes
app.use('/api/v1', apiRoutes);

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'HEALTHY', timestamp: new Date().toISOString(), database: 'SQLite (WAL Mode)' });
});

// Start Server
const server = app.listen(PORT, () => {
  console.log(`🌐 [Backend Server] Codity Queue API listening on http://localhost:${PORT}`);

  // Auto-start embedded worker pool for single-process ease of use
  if (process.env.EMBEDDED_WORKER !== 'false') {
    const embeddedWorker = new WorkerEngine({
      workerId: 'worker_embedded_primary',
      workerName: 'Embedded Worker Pool (Primary)',
      maxConcurrency: 5
    });

    embeddedWorker.start();

    // Background interval checks
    setInterval(() => recoverOrphanJobs(), 10000);
    setInterval(() => processCronSchedules(), 15000);
  }
});

module.exports = { app, server };
