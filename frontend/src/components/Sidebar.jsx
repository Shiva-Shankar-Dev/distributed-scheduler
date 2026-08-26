import React from 'react';
import { LayoutDashboard, Layers, ListTodo, Cpu, AlertTriangle, Calendar } from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab, dlqCount = 0 }) {
  const menuItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'queues', label: 'Queues', icon: Layers },
    { id: 'jobs', label: 'Job Explorer', icon: ListTodo },
    { id: 'workers', label: 'Workers', icon: Cpu },
    { id: 'dlq', label: 'Dead Letter Queue', icon: AlertTriangle, badge: dlqCount },
    { id: 'scheduled', label: 'Scheduled Cron', icon: Calendar }
  ];

  return (
    <aside style={{
      width: '230px',
      padding: '20px 14px',
      borderRight: '1px solid #e2e8f0',
      background: '#ffffff',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px'
    }}>
      <div style={{ padding: '0 10px 10px', fontSize: '0.675rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        Navigation
      </div>

      {menuItems.map(item => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid transparent',
              background: isActive ? '#e0e7ff' : 'transparent',
              color: isActive ? '#3730a3' : '#475569',
              fontWeight: isActive ? 600 : 500,
              fontSize: '0.875rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Icon size={17} color={isActive ? '#4f46e5' : '#64748b'} />
              <span>{item.label}</span>
            </div>
            {item.badge > 0 && (
              <span style={{
                background: '#db2777',
                color: 'white',
                fontSize: '0.675rem',
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: '10px'
              }}>
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </aside>
  );
}
