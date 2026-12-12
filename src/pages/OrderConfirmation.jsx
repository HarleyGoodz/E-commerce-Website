import { Link, useLocation } from 'react-router-dom';
import { formatPHP, toCents } from '../lib/money';

function loadResult(state) {
  if (state?.order) return state;
  try { return JSON.parse(sessionStorage.getItem('last_order')); } catch { return null; }
}

export default function OrderConfirmation() {
  const { state } = useLocation();
  const result = loadResult(state);

  if (!result?.order) {
    return (
      <div>
        <h1>No recent order</h1>
        <p>We couldn't find an order to show. Start a new one below.</p>
        <Link to="/shop">Go to the shop</Link>
      </div>
    );
  }

  const { order, items } = result;

  return (
    <div>
      <h1>Thank you, your order is placed!</h1>
      <p className="notice">
        Order number: <strong>{order.order_number}</strong> · Status: <strong>{order.status}</strong>
      </p>

      <h2>Details</h2>
      <p>
        {order.customer_name}<br />
        {order.customer_email}<br />
        {order.contact_number}<br />
        {order.delivery_address}
      </p>
      <p>Payment method: <strong>{order.payment_method}</strong></p>
      {order.notes && <p>Notes: {order.notes}</p>}
      <p className="muted">Placed {new Date(order.created_at).toLocaleString('en-PH')}</p>

      <h2>Items</h2>
      <table className="cart-table">
        <thead>
          <tr><th>Product</th><th>Unit price</th><th>Qty</th><th>Line total</th></tr>
        </thead>
        <tbody>
          {items.map((i, idx) => (
            <tr key={idx}>
              <td>{i.product_name}</td>
              <td>{formatPHP(toCents(i.unit_price))}</td>
              <td>{i.quantity}</td>
              <td>{formatPHP(toCents(i.line_total))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p><strong>Total: {formatPHP(toCents(order.total))}</strong></p>

      <Link className="btn" to="/shop">Continue shopping</Link>
    </div>
  );
}