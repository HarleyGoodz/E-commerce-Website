import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatPHP } from '../lib/money';

export default function Cart() {
  const { items, setQty, removeItem, totalCents } = useCart();
  const [message, setMessage] = useState('');

  if (items.length === 0) {
    return (
      <div>
        <h1>Your cart</h1>
        <p>Your cart is empty.</p>
        <Link to="/shop">Continue shopping</Link>
      </div>
    );
  }

  return (
    <div>
      <h1>Your cart</h1>
      {message && <p role="alert">{message}</p>}
      <table className="cart-table">
        <thead>
          <tr><th>Product</th><th>Unit price</th><th>Qty</th><th>Line total</th><th></th></tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>{i.name}</td>
              <td>{formatPHP(i.priceCents)}</td>
              <td>
                <input
                  type="number" min="1" max={i.stock} step="1" value={i.qty}
                  onChange={(e) => {
                    const r = setQty(i.id, e.target.value);
                    setMessage(r.ok ? '' : r.message);
                  }}
                />
              </td>
              <td>{formatPHP(i.priceCents * i.qty)}</td>
              <td><button onClick={() => removeItem(i.id)}>Remove</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Subtotal: {formatPHP(totalCents)}</p>
      <p><strong>Total: {formatPHP(totalCents)}</strong></p>
      <Link to="/checkout">Proceed to checkout</Link>
    </div>
  );
}