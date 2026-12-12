import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listOrders } from '../../lib/adminApi';
import { formatPHP, toCents } from '../../lib/money';
import StatusBadge from '../../components/StatusBadge';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState('loading');

  const load = () => {
    setStatus('loading');
    listOrders()
      .then((data) => { setOrders(data); setStatus('ready'); })
      .catch((err) => { console.error(err); setStatus('error'); });
  };
  useEffect(load, []);

  return (
    <div>
      <h1>Orders</h1>
      <button className="btn secondary" onClick={load}>Refresh</button>

      {status === 'loading' && <p>Loading…</p>}
      {status === 'error' && <p className="alert" role="alert">Could not load orders.</p>}
      {status === 'ready' && orders.length === 0 && (
        <p className="empty">No orders yet. Orders placed on the store will appear here.</p>
      )}
      {status === 'ready' && orders.length > 0 && (
        <table className="data-table">
          <thead>
            <tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>{o.order_number}</td>
                <td>{o.customer_name}</td>
                <td>{new Date(o.created_at).toLocaleString('en-PH')}</td>
                <td>{formatPHP(toCents(o.total))}</td>
                <td>{o.payment_method}</td>
                <td><StatusBadge status={o.status} /></td>
                <td><Link className="btn secondary" to={`/admin/orders/${o.id}`}>View Details</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}