import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { changeOrderStatus, getOrder, NEXT_STATUSES } from '../../lib/adminApi';
import { formatPHP, toCents } from '../../lib/money';
import StatusBadge from '../../components/StatusBadge';

export default function OrderDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error
  const [feedback, setFeedback] = useState(null);  // { type: 'ok' | 'error', text }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!/^[0-9]{1,18}$/.test(id)) { setStatus('notfound'); return; }
    try {
      const result = await getOrder(id);
      if (!result) { setStatus('notfound'); return; }
      setData(result);
      setStatus('ready');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (status === 'loading') return <p>Loading…</p>;
  if (status === 'error') return <p className="alert" role="alert">Could not load this order.</p>;
  if (status === 'notfound') {
    return (<div><h1>Order not found</h1><Link to="/admin/orders">Back to orders</Link></div>);
  }

  const { order, items } = data;
  const nextOptions = NEXT_STATUSES[order.status] || [];

  const change = async (next) => {
    if (busy) return;
    if (next === 'Cancelled' && !window.confirm('Cancel this order? The stock will be returned to inventory.')) return;
    setBusy(true);
    setFeedback(null);
    try {
      const r = await changeOrderStatus(order.id, next);
      setFeedback(r.ok
        ? { type: 'ok', text: `Status updated to ${r.status}.` }
        : { type: 'error', text: r.error });
      await load(); // always refresh so a stale screen corrects itself
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', text: 'Could not save the status change. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p><Link to="/admin/orders">← Back to orders</Link></p>
      <h1>{order.order_number}</h1>
      <p>Status: <StatusBadge status={order.status} /></p>

      {feedback && (
        <p role={feedback.type === 'error' ? 'alert' : 'status'} className={feedback.type === 'error' ? 'alert' : 'notice'}>
          {feedback.text}
        </p>
      )}

      <div className="status-actions">
        {nextOptions.length === 0
          ? <p className="muted">This is a final status. No further changes are allowed.</p>
          : nextOptions.map((s) => (
              <button
                key={s}
                className={s === 'Cancelled' ? 'btn danger' : 'btn'}
                disabled={busy}
                onClick={() => change(s)}
              >
                {s === 'Cancelled' ? 'Cancel order' : `Mark as ${s}`}
              </button>
            ))}
      </div>

      <h2>Customer</h2>
      <p>
        {order.customer_name}<br />
        {order.customer_email}<br />
        {order.contact_number}
      </p>
      <p><strong>Delivery address:</strong><br />{order.delivery_address}</p>
      <p><strong>Payment method:</strong> {order.payment_method}</p>
      <p><strong>Notes:</strong> {order.notes || '—'}</p>
      <p className="muted">Placed {new Date(order.created_at).toLocaleString('en-PH')}</p>

      <h2>Items</h2>
      <table className="data-table">
        <thead><tr><th>Product</th><th>Unit price</th><th>Qty</th><th>Line total</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>{i.product_name}</td>
              <td>{formatPHP(toCents(i.unit_price))}</td>
              <td>{i.quantity}</td>
              <td>{formatPHP(toCents(i.line_total))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Subtotal: {formatPHP(toCents(order.total))}</p>
      <p><strong>Total: {formatPHP(toCents(order.total))}</strong></p>
    </div>
  );
}