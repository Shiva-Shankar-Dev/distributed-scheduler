import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import OverviewTab from './components/OverviewTab';
import QueuesTab from './components/QueuesTab';
import JobsTab from './components/JobsTab';
import WorkersTab from './components/WorkersTab';
import DlqTab from './components/DlqTab';
import ScheduledTab from './components/ScheduledTab';
import CreateJobModal from './components/CreateJobModal';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import { apiFetch, subscribeToSse } from './api/client';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [authView, setAuthView] = useState('login'); // 'login' or 'register'
  const [activeTab, setActiveTab] = useState('overview');
  const [isConnected, setIsConnected] = useState(false);
  const [metrics, setMetrics] = useState(null);
  const [queues, setQueues] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [dlqCount, setDlqCount] = useState(0);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const fetchDashboardData = async () => {
    try {
      const [mRes, qRes, wRes, dlqRes] = await Promise.all([
        apiFetch('/metrics/system'),
        apiFetch('/queues'),
        apiFetch('/workers'),
        apiFetch('/dlq?status=PENDING')
      ]);

      setMetrics(mRes.metrics);
      setQueues(qRes.queues || []);
      setWorkers(wRes.workers || []);
      setDlqCount(dlqRes.pagination?.total || 0);
    } catch (err) {
      console.error('Error fetching dashboard telemetry:', err);
    }
  };

  // Check for existing authentication on mount
  useEffect(() => {
    const token = localStorage.getItem('codity_token');
    const user = localStorage.getItem('codity_user');

    if (token && user) {
      try {
        setCurrentUser(JSON.parse(user));
        setIsAuthenticated(true);
      } catch (err) {
        // Invalid stored data, clear it
        localStorage.removeItem('codity_token');
        localStorage.removeItem('codity_user');
      }
    }
  }, []);

  // Fetch dashboard data when authenticated
  useEffect(() => {
    // Only fetch dashboard data if authenticated
    if (!isAuthenticated) return;

    fetchDashboardData();

    // Subscribe to real-time SSE stream
    const unsubscribe = subscribeToSse((event) => {
      setIsConnected(true);
      fetchDashboardData();
    });

    // Fallback polling interval
    const interval = setInterval(() => fetchDashboardData(), 3000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [isAuthenticated]);

  const handleLoginSuccess = (user, token) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
  };

  const handleRegisterSuccess = (user, token) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('codity_token');
    localStorage.removeItem('codity_user');
    setCurrentUser(null);
    setIsAuthenticated(false);
  };

  const handleQuickTrigger = async (type) => {
    const defaultQueue = queues[0]?.id;
    if (!defaultQueue) return alert('No queue available');

    try {
      if (type === 'SAMPLE_SUCCESS') {
        await apiFetch('/jobs', {
          method: 'POST',
          body: JSON.stringify({
            queue_id: defaultQueue,
            name: `Instant Task #${Math.floor(Math.random() * 9000) + 1000}`,
            priority: 9,
            payload: { task: 'HTTP_REQUEST', url: 'https://api.stripe.com/v1/charges' }
          })
        });
      } else if (type === 'TRIGGER_FAIL_DLQ') {
        await apiFetch('/jobs', {
          method: 'POST',
          body: JSON.stringify({
            queue_id: defaultQueue,
            name: `Failing Test Job #${Math.floor(Math.random() * 9000) + 1000}`,
            max_retries: 2,
            payload: { task: 'FAIL_SIMULATION', force_fail: true, fail_message: 'HTTP 504 Gateway Timeout: Partner endpoint failed to respond' }
          })
        });
      } else if (type === 'TRIGGER_BATCH') {
        const batchJobs = Array.from({ length: 10 }).map((_, i) => ({
          name: `Batch Item #${i + 1}`,
          priority: Math.floor(Math.random() * 9) + 1,
          payload: { task: 'MATH_CALCULATION' }
        }));
        await apiFetch('/jobs/batch', {
          method: 'POST',
          body: JSON.stringify({
            queue_id: defaultQueue,
            batch_name: 'High-Throughput Analytics Batch',
            jobs: batchJobs
          })
        });
      }
      fetchDashboardData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Show auth pages if not authenticated
  if (!isAuthenticated) {
    if (authView === 'login') {
      return (
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          onSwitchToRegister={() => setAuthView('register')}
        />
      );
    } else {
      return (
        <RegisterPage
          onRegisterSuccess={handleRegisterSuccess}
          onSwitchToLogin={() => setAuthView('login')}
        />
      );
    }
  }

  // Main dashboard - only shown when authenticated
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header
        isConnected={isConnected}
        onOpenCreateModal={() => setShowCreateModal(true)}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <div style={{ display: 'flex', flex: 1 }}>
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} dlqCount={dlqCount} />

        <main style={{ flex: 1, padding: '32px', maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
          {activeTab === 'overview' && (
            <OverviewTab
              metrics={metrics}
              queues={queues}
              workers={workers}
              onTriggerJob={handleQuickTrigger}
              onRefresh={fetchDashboardData}
            />
          )}

          {activeTab === 'queues' && (
            <QueuesTab queues={queues} onRefresh={fetchDashboardData} />
          )}

          {activeTab === 'jobs' && (
            <JobsTab onRefresh={fetchDashboardData} />
          )}

          {activeTab === 'workers' && (
            <WorkersTab workers={workers} onRefresh={fetchDashboardData} />
          )}

          {activeTab === 'dlq' && (
            <DlqTab onRefresh={fetchDashboardData} />
          )}

          {activeTab === 'scheduled' && (
            <ScheduledTab queues={queues} onRefresh={fetchDashboardData} />
          )}
        </main>
      </div>

      {showCreateModal && (
        <CreateJobModal
          queues={queues}
          onClose={() => setShowCreateModal(false)}
          onSuccess={fetchDashboardData}
        />
      )}
    </div>
  );
}
