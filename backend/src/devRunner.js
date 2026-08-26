const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Launching Codity Queue Full-Stack Workspace Environment...');

// 1. Launch Backend API Server (Port 5000)
const backend = spawn('node', ['backend/src/server.js'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PORT: 5000, EMBEDDED_WORKER: 'true' }
});

// 2. Launch Vite Frontend Dev Server (Port 5173)
const frontend = spawn('npx', ['vite'], {
  cwd: path.join(__dirname, '../../frontend'),
  stdio: 'inherit',
  shell: true
});

process.on('SIGINT', () => {
  backend.kill();
  frontend.kill();
  process.exit(0);
});
