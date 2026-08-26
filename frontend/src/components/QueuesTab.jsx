import React, { useState, useEffect } from 'react';
import { Layers, Pause, Play, PlusCircle, X } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function QueuesTab({ queues, onRefresh }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [projects, setProjects] = useState([]);
  const [retryPolicies, setRetryPolicies] = useState([]);
  const [formData, setFormData] = useState({
    project_id: '',
    name: '',
    priority: 5,
    concurrency_limit: 10,
    retry_policy_id: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (showCreateModal) {
      fetchProjectsAndPolicies();
    }
  }, [showCreateModal]);

  const fetchProjectsAndPolicies = async () => {
    try {
      const [projRes, polRes] = await Promise.all([
        apiFetch('/projects'),
        apiFetch('/retry-policies')
      ]);
      setProjects(projRes.projects || []);
      setRetryPolicies(polRes.retry_policies || []);

      // Set default project if available
      if (projRes.projects?.length > 0 && !formData.project_id) {
        setFormData(prev => ({ ...prev, project_id: projRes.projects[0].id }));
      }
    } catch (err) {
      console.error('Error fetching projects/policies:', err);
    }
  };

  const handleCreateQueue = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.project_id || !formData.name) {
      setError('Project and queue name are required');
      return;
    }

    setIsLoading(true);

    try {
      await apiFetch('/queues', {
        method: 'POST',
        body: JSON.stringify({
          project_id: formData.project_id,
          name: formData.name,
          priority: parseInt(formData.priority, 10),
          concurrency_limit: parseInt(formData.concurrency_limit, 10),
          retry_policy_id: formData.retry_policy_id || null
        })
      });

      // Reset form and close modal
      setFormData({
        project_id: projects[0]?.id || '',
        name: '',
        priority: 5,
        concurrency_limit: 10,
        retry_policy_id: ''
      });
      setShowCreateModal(false);
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const togglePauseResume = async (queue) => {
    const newStatus = queue.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await apiFetch(`/queues/${queue.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus })
      });
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const updateConcurrency = async (queue, newLimit) => {
    try {
      await apiFetch(`/queues/${queue.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ concurrency_limit: parseInt(newLimit, 10) })
      });
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>Queue Control & Configuration</h2>
          <p style={{ fontSize: '0.825rem', color: '#64748b' }}>Configure queue priorities, per-queue concurrency limits, and retry policies.</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setShowCreateModal(true)}
        >
          <PlusCircle size={16} />
          Create Queue
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        {queues.map(queue => (
          <div key={queue.id} className="glass-card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Layers size={20} color="#4f46e5" />
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>{queue.name}</h3>
                </div>
                <span className={`badge badge-${queue.status.toLowerCase()}`}>{queue.status}</span>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                <span style={{ fontSize: '0.725rem', background: '#e0e7ff', color: '#3730a3', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                  Priority: P{queue.priority}
                </span>
                <span style={{ fontSize: '0.725rem', background: '#f3e8ff', color: '#6b21a8', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                  Policy: {queue.retry_policy_name || 'Exponential'}
                </span>
              </div>

              {/* Stat Counters */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.675rem', color: '#64748b' }}>Queued</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#2563eb' }}>{queue.queued_jobs || 0}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.675rem', color: '#64748b' }}>Running</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#d97706' }}>{queue.running_jobs || 0}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.675rem', color: '#64748b' }}>Done</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#16a34a' }}>{queue.completed_jobs || 0}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.675rem', color: '#64748b' }}>DLQ</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#db2777' }}>{queue.dlq_jobs || 0}</div>
                </div>
              </div>
            </div>

            {/* Concurrency Limit Control Slider */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.775rem', color: '#475569', marginBottom: '6px' }}>
                <span>Concurrency Limit</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{queue.concurrency_limit} concurrent workers</span>
              </div>
              <input
                type="range"
                min="1"
                max="25"
                value={queue.concurrency_limit}
                onChange={(e) => updateConcurrency(queue, e.target.value)}
                style={{ width: '100%', accentColor: '#4f46e5', cursor: 'pointer' }}
              />
            </div>

            {/* Pause / Resume Controls */}
            <div style={{ display: 'flex', gap: '10px', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
              <button
                className={queue.status === 'ACTIVE' ? 'btn-secondary' : 'btn-primary'}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => togglePauseResume(queue)}
              >
                {queue.status === 'ACTIVE' ? (
                  <>
                    <Pause size={15} color="#d97706" />
                    Pause Processing
                  </>
                ) : (
                  <>
                    <Play size={15} color="#16a34a" />
                    Resume Processing
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Queue Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                  Create New Queue
                </h2>
                <p style={{ fontSize: '0.825rem', color: '#64748b' }}>
                  Add a new job queue with custom configuration
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '8px',
                  cursor: 'pointer',
                  borderRadius: '6px',
                  display: 'flex'
                }}
              >
                <X size={20} color="#64748b" />
              </button>
            </div>

            {error && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                padding: '12px',
                marginBottom: '20px',
                fontSize: '0.875rem',
                color: '#dc2626'
              }}>
                {error}
              </div>
            )}

            <form onSubmit={handleCreateQueue}>
              {/* Project Selection */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', marginBottom: '8px' }}>
                  Project
                </label>
                <select
                  value={formData.project_id}
                  onChange={(e) => setFormData({ ...formData, project_id: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '0.875rem',
                    fontFamily: 'var(--font-main)',
                    outline: 'none'
                  }}
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Queue Name */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', marginBottom: '8px' }}>
                  Queue Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., email-notifications, data-processing"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '0.875rem',
                    fontFamily: 'var(--font-main)',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Priority */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', marginBottom: '8px' }}>
                  Priority (1-10)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    style={{ flex: 1, accentColor: '#4f46e5' }}
                  />
                  <span style={{ fontSize: '1rem', fontWeight: 700, color: '#4f46e5', minWidth: '30px' }}>
                    {formData.priority}
                  </span>
                </div>
              </div>

              {/* Concurrency Limit */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', marginBottom: '8px' }}>
                  Concurrency Limit (1-50)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="range"
                    min="1"
                    max="50"
                    value={formData.concurrency_limit}
                    onChange={(e) => setFormData({ ...formData, concurrency_limit: e.target.value })}
                    style={{ flex: 1, accentColor: '#4f46e5' }}
                  />
                  <span style={{ fontSize: '1rem', fontWeight: 700, color: '#4f46e5', minWidth: '30px' }}>
                    {formData.concurrency_limit}
                  </span>
                </div>
              </div>

              {/* Retry Policy */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', marginBottom: '8px' }}>
                  Retry Policy (Optional)
                </label>
                <select
                  value={formData.retry_policy_id}
                  onChange={(e) => setFormData({ ...formData, retry_policy_id: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '0.875rem',
                    fontFamily: 'var(--font-main)',
                    outline: 'none'
                  }}
                >
                  <option value="">Default Policy</option>
                  {retryPolicies.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.strategy})
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '12px', paddingTop: '20px', borderTop: '1px solid #e2e8f0' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isLoading}
                  style={{ flex: 1, justifyContent: 'center', opacity: isLoading ? 0.7 : 1 }}
                >
                  {isLoading ? 'Creating...' : 'Create Queue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
