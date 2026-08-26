import React, { useState, useEffect } from 'react';
import { Search, RefreshCw, XCircle, Eye, Terminal } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function JobsTab({ onRefresh }) {
  const [jobs, setJobs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [jobDetail, setJobDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      let queryParams = [];
      if (statusFilter) queryParams.push(`status=${statusFilter}`);
      if (searchQuery) queryParams.push(`search=${encodeURIComponent(searchQuery)}`);
      const qs = queryParams.length ? `?${queryParams.join('&')}` : '';

      const res = await apiFetch(`/jobs${qs}`);
      setJobs(res.jobs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [statusFilter, searchQuery]);

  const inspectJob = async (jobId) => {
    setSelectedJobId(jobId);
    try {
      const detail = await apiFetch(`/jobs/${jobId}`);
      setJobDetail(detail);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRetryJob = async (jobId) => {
    try {
      await apiFetch(`/jobs/${jobId}/retry`, { method: 'POST' });
      fetchJobs();
      if (selectedJobId === jobId) inspectJob(jobId);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCancelJob = async (jobId) => {
    try {
      await apiFetch(`/jobs/${jobId}/cancel`, { method: 'POST' });
      fetchJobs();
      if (selectedJobId === jobId) inspectJob(jobId);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header & Filter Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>Job Explorer & Lifecycle Telemetry</h2>
          <p style={{ fontSize: '0.825rem', color: '#64748b' }}>Inspect background jobs, execution logs, payload states, and retry history.</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Search Box */}
          <div style={{ position: 'relative' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search by Job ID or Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: 'var(--radius-md)',
                padding: '7px 12px 7px 36px',
                color: '#0f172a',
                fontSize: '0.825rem',
                outline: 'none',
                width: '230px'
              }}
            />
          </div>

          {/* Status Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: 'var(--radius-md)',
              padding: '7px 12px',
              color: '#0f172a',
              fontSize: '0.825rem',
              outline: 'none'
            }}
          >
            <option value="">All Statuses</option>
            <option value="QUEUED">QUEUED</option>
            <option value="RUNNING">RUNNING</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="FAILED">FAILED</option>
            <option value="SCHEDULED">SCHEDULED</option>
            <option value="DEAD_LETTER">DEAD LETTER</option>
          </select>

          <button className="btn-secondary" onClick={fetchJobs}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Jobs Table */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              <th style={{ padding: '12px 18px' }}>JOB NAME / ID</th>
              <th style={{ padding: '12px 18px' }}>QUEUE</th>
              <th style={{ padding: '12px 18px' }}>STATUS</th>
              <th style={{ padding: '12px 18px' }}>PRIORITY</th>
              <th style={{ padding: '12px 18px' }}>RETRIES</th>
              <th style={{ padding: '12px 18px' }}>RUN AT / CREATED</th>
              <th style={{ padding: '12px 18px', textAlign: 'right' }}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No jobs found matching your filters.
                </td>
              </tr>
            ) : (
              jobs.map(j => (
                <tr key={j.id} style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s' }}>
                  <td style={{ padding: '12px 18px' }}>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{j.name}</div>
                    <div style={{ fontSize: '0.725rem', fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>{j.id}</div>
                  </td>
                  <td style={{ padding: '12px 18px', color: '#475569' }}>{j.queue_name}</td>
                  <td style={{ padding: '12px 18px' }}>
                    <span className={`badge badge-${j.status.toLowerCase()}`}>{j.status}</span>
                  </td>
                  <td style={{ padding: '12px 18px', fontWeight: 600, color: '#0f172a' }}>P{j.priority}</td>
                  <td style={{ padding: '12px 18px', color: '#475569' }}>{j.retry_count} / {j.max_retries}</td>
                  <td style={{ padding: '12px 18px', fontSize: '0.775rem', color: '#64748b' }}>{j.run_at}</td>
                  <td style={{ padding: '12px 18px', textAlign: 'right' }}>
                    <button className="btn-secondary" style={{ padding: '5px 10px', fontSize: '0.75rem' }} onClick={() => inspectJob(j.id)}>
                      <Eye size={13} />
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Detailed Job Inspector Modal */}
      {selectedJobId && jobDetail && (
        <div className="modal-overlay" onClick={() => setSelectedJobId(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', borderBottom: '1px solid #e2e8f0', paddingBottom: '14px' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>{jobDetail.job.name}</h3>
                <span style={{ fontSize: '0.775rem', fontFamily: 'var(--font-mono)', color: '#64748b' }}>{jobDetail.job.id}</span>
              </div>
              <button style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }} onClick={() => setSelectedJobId(null)}>
                <XCircle size={22} />
              </button>
            </div>

            {/* Actions Toolbar */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '18px' }}>
              <button className="btn-primary" onClick={() => handleRetryJob(jobDetail.job.id)}>
                <RefreshCw size={14} />
                Trigger Retry
              </button>
              {jobDetail.job.status !== 'RUNNING' && jobDetail.job.status !== 'CANCELLED' && (
                <button className="btn-danger" onClick={() => handleCancelJob(jobDetail.job.id)}>
                  Cancel Job
                </button>
              )}
            </div>

            {/* Payload Section */}
            <div style={{ marginBottom: '18px' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>TASK PAYLOAD (JSON)</div>
              <pre style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '0.775rem', fontFamily: 'var(--font-mono)', border: '1px solid #e2e8f0', color: '#0f172a', overflowX: 'auto' }}>
                {JSON.stringify(JSON.parse(jobDetail.job.payload || '{}'), null, 2)}
              </pre>
            </div>

            {/* Executions Timeline */}
            <div style={{ marginBottom: '18px' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>EXECUTION ATTEMPTS HISTORY</div>
              {jobDetail.executions.length === 0 ? (
                <div style={{ fontSize: '0.775rem', color: '#94a3b8' }}>No execution attempts yet.</div>
              ) : (
                jobDetail.executions.map((exec) => (
                  <div key={exec.id} style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.825rem', color: '#0f172a' }}>Attempt #{exec.attempt_number} (Worker: {exec.worker_name || exec.worker_id})</span>
                      <span className={`badge badge-${exec.status.toLowerCase()}`}>{exec.status}</span>
                    </div>
                    <div style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '3px' }}>
                      Duration: {exec.duration_ms || 0}ms | Started: {exec.started_at}
                    </div>
                    {exec.error_message && (
                      <div style={{ marginTop: '6px', color: '#dc2626', fontSize: '0.775rem', background: '#fef2f2', border: '1px solid #fecaca', padding: '6px 10px', borderRadius: '6px' }}>
                        ⚠️ {exec.error_message}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Execution Logs Stream */}
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Terminal size={15} /> LOG OUTPUT
              </div>
              <div style={{ background: '#0f172a', color: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '0.725rem', fontFamily: 'var(--font-mono)', maxHeight: '160px', overflowY: 'auto' }}>
                {jobDetail.logs.map(log => (
                  <div key={log.id} style={{ color: log.level === 'ERROR' ? '#fca5a5' : (log.level === 'WARN' ? '#fde047' : '#93c5fd'), marginBottom: '3px' }}>
                    [{log.timestamp}] [{log.level}] {log.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
