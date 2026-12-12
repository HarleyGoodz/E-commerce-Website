import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { fetchProductsByIds } from '../lib/api';
import { useCart } from '../context/CartContext';
import { formatPHP, toCents } from '../lib/money';

const PAYMENT_METHODS = ['Cash on Delivery', 'E-Wallet', 'Bank Transfer'];
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Mirrors the server rules in place_order (the server is still the authority)
function validate(f) {
  const e = {};
  if (!f.name.trim()) e.name = 'Name is required.';
  if (!EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email address.';
  const phone = f.phone.trim();
  const digits = phone.replace(/\D/g, '');
  if (!/^[0-9+ ()./-]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
    e.phone = 'Enter a valid contact number (7–15 digits).';
  }
  if (!f.address.trim()) e.address = 'Delivery address is required.';
  if (!PAYMENT_METHODS.includes(f.payment)) e.payment = 'Choose a payment method.';
  return e;
}

function describeChange(c, items) {
  const name = c.name || items.find((i) => i.id === c.product_id)?.name || 'An item';
  switch (c.issue) {
    case 'unavailable':
      return `"${name}" is no longer available.`;
    case 'price_changed':
      return `The price of "${name}" changed from ${formatPHP(toCents(c.old_price))} to ${formatPHP(toCents(c.new_price))}.`;
    case 'insufficient_stock':
      return `Only ${c.available} of "${name}" left (you asked for ${c.requested}).`;
    default:
      return `"${name}" has changed.`;
  }
}

export default function Checkout() {
  const { items, totalCents, clearCart, syncWithProducts } = useCart();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', payment: '', notes: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [reviewNotes, setReviewNotes] = useState([]);

  const refreshCart = async () => {
    const fresh = await fetchProductsByIds(items.map((i) => i.id));
    return syncWithProducts(fresh);
  };

  // On arrival, show CURRENT prices and stock, and flag anything that changed
  useEffect(() => {
    if (items.length === 0) return;
    refreshCart()
      .then((notes) => { if (notes.length) setReviewNotes(notes); })
      .catch((err) => console.error('Could not refresh cart', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');

    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length > 0) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc('place_order', {
        p_name: form.name,
        p_email: form.email,
        p_phone: form.phone,
        p_address: form.address,
        p_payment: form.payment,
        p_notes: form.notes,
        p_items: items.map((i) => ({
          product_id: i.id,
          quantity: i.qty,
          unit_price: i.priceCents / 100,
        })),
      });
      if (error) throw error;

      if (data.ok) {
        // The order is saved. From here on, nothing may make this look like a failure.
        try { sessionStorage.setItem('last_order', JSON.stringify(data)); } catch { /* ignore */ }
        clearCart();
        navigate('/order-confirmation', { replace: true, state: data });
        return;
      }

      if (data.code === 'VALIDATION') {
        const { items: itemsError, ...fieldErrors } = data.errors;
        setErrors(fieldErrors);
        if (itemsError) setFormError(itemsError);
      } else if (data.code === 'CHANGED') {
        setReviewNotes(data.changes.map((c) => describeChange(c, items)));
        try { await refreshCart(); } catch (err) { console.error(err); }
      } else {
        setFormError('Something went wrong. Please try again.');
      }
    } catch (err) {
      console.error(err);
      setFormError('We could not save your order. Your cart has been kept. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div>
        <h1>Checkout</h1>
        <p>Your cart is empty, so there's nothing to check out.</p>
        <Link to="/shop">Continue shopping</Link>
      </div>
    );
  }

  const needsReview = reviewNotes.length > 0;

  return (
    <div>
      <h1>Checkout</h1>

      {needsReview && (
        <div className="alert" role="alert">
          <strong>Your order changed. Please review it before continuing:</strong>
          <ul>{reviewNotes.map((n, idx) => <li key={idx}>{n}</li>)}</ul>
          <p>The order summary below shows the updated details.</p>
          <button type="button" className="btn" onClick={() => setReviewNotes([])}>
            I've reviewed the changes
          </button>
        </div>
      )}

      <h2>Order summary</h2>
      <table className="cart-table">
        <thead>
          <tr><th>Product</th><th>Unit price</th><th>Qty</th><th>Line total</th></tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>{i.name}</td>
              <td>{formatPHP(i.priceCents)}</td>
              <td>{i.qty}</td>
              <td>{formatPHP(i.priceCents * i.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p><strong>Total: {formatPHP(totalCents)}</strong></p>
      <p><Link to="/cart">Edit cart</Link></p>

      <h2>Your details</h2>
      <form onSubmit={handleSubmit} noValidate className="form">
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" value={form.name} onChange={setField('name')} autoComplete="name" aria-invalid={!!errors.name} />
          {errors.name && <span className="error">{errors.name}</span>}
        </div>

        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={form.email} onChange={setField('email')} autoComplete="email" aria-invalid={!!errors.email} />
          {errors.email && <span className="error">{errors.email}</span>}
        </div>

        <div className="field">
          <label htmlFor="phone">Contact number</label>
          <input id="phone" type="tel" value={form.phone} onChange={setField('phone')} autoComplete="tel" aria-invalid={!!errors.phone} />
          {errors.phone && <span className="error">{errors.phone}</span>}
        </div>

        <div className="field">
          <label htmlFor="address">Delivery address</label>
          <textarea id="address" rows="3" value={form.address} onChange={setField('address')} autoComplete="street-address" aria-invalid={!!errors.address} />
          {errors.address && <span className="error">{errors.address}</span>}
        </div>

        <fieldset className="field">
          <legend>Payment method</legend>
          {PAYMENT_METHODS.map((m) => (
            <label key={m} className="radio">
              <input type="radio" name="payment" value={m} checked={form.payment === m} onChange={setField('payment')} />
              {m}
            </label>
          ))}
          {errors.payment && <span className="error">{errors.payment}</span>}
          <small className="muted">Selection only. No payment is collected in this demo.</small>
        </fieldset>

        <div className="field">
          <label htmlFor="notes">Order notes (optional)</label>
          <textarea id="notes" rows="2" value={form.notes} onChange={setField('notes')} />
        </div>

        {formError && <p className="alert" role="alert">{formError}</p>}

        <button type="submit" className="btn" disabled={submitting || needsReview}>
          {submitting ? 'Placing order…' : `Place order · ${formatPHP(totalCents)}`}
        </button>
        {needsReview && <p className="muted">Review the changes above to continue.</p>}
      </form>
    </div>
  );
}