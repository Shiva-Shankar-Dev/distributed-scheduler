import React from 'react';
import { Zap, PlusCircle, LogOut } from 'lucide-react';

export default function Header({ isConnected, onOpenCreateModal, currentUser, onLogout }) {
  return (
    <header style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 32px',
      borderBottom: '1px solid #e2e8f0',
      background: '#ffffff',
      position: 'sticky',
      top: 0,
      zIndex: 100,
      boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{
          width: '36px',
          height: '36px',
          borderRadius: '10px',
          background: 'linear-gradient(135deg, #4f46e5, #0891b2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 2px 8px rgba(79, 70, 229, 0.3)'
        }}>
          <Zap size={20} color="white" />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a' }}>
              CODITY QUEUE
            </h1>
            <span style={{ fontSize: '0.675rem', padding: '2px 7px', borderRadius: '10px', background: '#eff6ff', color: '#2563eb', fontWeight: 600, border: '1px solid #bfdbfe' }}>
              v1.0 LIGHT
            </span>
          </div>
          <p style={{ fontSize: '0.725rem', color: '#64748b' }}>Distributed Job Scheduling Platform</p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        {/* SSE Live Status Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 12px', borderRadius: '20px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
          <span className={`pulse-dot ${isConnected ? 'green' : 'red'}`}></span>
          <span style={{ fontSize: '0.775rem', color: '#475569', fontWeight: 500 }}>
            {isConnected ? 'Live Stream Connected' : 'Connecting Stream...'}
          </span>
        </div>

        <button className="btn-primary" onClick={onOpenCreateModal}>
          <PlusCircle size={15} />
          Enqueue Job
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '14px', borderLeft: '1px solid #e2e8f0' }}>
          <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #c7d2fe', color: '#4338ca', fontWeight: 'bold', fontSize: '0.85rem' }}>
            {currentUser?.name ? currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'AD'}
          </div>
          <div>
            <div style={{ fontSize: '0.825rem', fontWeight: 600, color: '#0f172a' }}>
              {currentUser?.name || 'Admin Evaluator'}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
              {currentUser?.email || 'admin@codity.ai'}
            </div>
          </div>
          <button
            onClick={onLogout}
            style={{
              background: 'none',
              border: 'none',
              padding: '8px',
              cursor: 'pointer',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              transition: 'background 0.15s'
            }}
            onMouseEnter={(e) => e.target.style.background = '#f8fafc'}
            onMouseLeave={(e) => e.target.style.background = 'none'}
            title="Logout"
          >
            <LogOut size={18} color="#64748b" />
          </button>
        </div>
      </div>
    </header>
  );
}
