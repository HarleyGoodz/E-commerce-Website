import { useEffect, useState } from 'react';
import { getDashboardStats } from '../../lib/adminApi';
import { formatPHP, toCents } from '../../lib/money';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    getDashboardStats()
      .then(setStats)
      .catch((err) => { console.error(err); setError('Could not load the dashboard figures.'); });
  };
  useEffect(load, []);

  const cards = stats && [
    ['Total Products', stats.total_products],
    ['Total Orders', stats.total_orders],
    ['Pending Orders', stats.pending_orders],
    ['Completed Orders', stats.completed_orders],
    ['Total Customers', stats.total_customers],
    ['Total Sales', formatPHP(toCents(stats.total_sales))],
  ];

  return (
    <div>
      <h1>Dashboard</h1>
      <button className="btn secondary" onClick={load}>Refresh</button>
      {error && <p className="alert" role="alert">{error}</p>}
      {!stats && !error && <p>Loading…</p>}
      {cards && (
        <div className="stat-grid">
          {cards.map(([label, value]) => (
            <div className="stat" key={label}>
              <span className="muted">{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <p className="muted">Total Sales counts Completed orders only.</p>
    </div>
  );
}