import { useEffect, useState } from 'react';
import { listCustomers } from '../../lib/adminApi';
import { formatPHP, toCents } from '../../lib/money';

export default function Customers() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    listCustomers()
      .then((data) => { setRows(data); setStatus('ready'); })
      .catch((err) => { console.error(err); setStatus('error'); });
  }, []);

  return (
    <div>
      <h1>Customers</h1>
      <p className="muted">
        Derived from orders (one row per email). Order count includes all statuses; the total counts Completed orders only.
      </p>
      {status === 'loading' && <p>Loading…</p>}
      {status === 'error' && <p className="alert" role="alert">Could not load customers.</p>}
      {status === 'ready' && rows.length === 0 && <p className="empty">No customers yet.</p>}
      {status === 'ready' && rows.length > 0 && (
        <table className="data-table">
          <thead><tr><th>Name</th><th>Email</th><th>Contact</th><th>Orders</th><th>Completed total</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.customer_email}>
                <td>{c.customer_name}</td>
                <td>{c.customer_email}</td>
                <td>{c.contact_number}</td>
                <td>{c.order_count}</td>
                <td>{formatPHP(toCents(c.completed_total))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}