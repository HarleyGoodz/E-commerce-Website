import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchProduct, fetchRelated } from '../lib/api';
import { useCart } from '../context/CartContext';
import { formatPHP, toCents } from '../lib/money';
import ProductCard from '../components/ProductCard';

export default function ProductDetail() {
  const { id } = useParams();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error
  const [qty, setQty] = useState('1');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setStatus('loading');
    setMessage('');
    setQty('1');

    // Reject anything that isn't a plain positive integer id
    if (!/^[0-9]{1,18}$/.test(id)) { setStatus('notfound'); return; }

    let cancelled = false;
    (async () => {
      try {
        const p = await fetchProduct(id);
        if (cancelled) return;
        if (!p) { setStatus('notfound'); return; }
        const rel = await fetchRelated(p.category_id, p.id);
        if (cancelled) return;
        setProduct(p);
        setRelated(rel);
        setStatus('ready');
      } catch (err) {
        console.error(err);
        if (!cancelled) setStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (status === 'loading') return <p>Loading…</p>;
  if (status === 'error') return <p role="alert">Could not load this product. Please refresh.</p>;
  if (status === 'notfound') {
    return (
      <div>
        <h1>Product not found</h1>
        <p>This product doesn't exist or is no longer available.</p>
        <Link to="/shop">Back to the shop</Link>
      </div>
    );
  }

  const out = product.stock < 1;

  const handleAdd = () => {
    const n = Number(qty);
    if (!Number.isInteger(n) || n < 1) { setMessage('Quantity must be a whole number of at least 1.'); return; }
    const r = addItem(product, n);
    setMessage(r.ok ? `Added ${n} × ${product.name} to cart.` : r.message);
  };

  return (
    <div>
      <p><Link to="/shop">← Back to shop</Link></p>
      <div className="detail">
        <img src={product.image_url} alt={product.name} />
        <div>
          <h1>{product.name}</h1>
          <p className="muted">{product.categories?.name}</p>
          <p className="price">{formatPHP(toCents(product.price))}</p>
          <p>{product.description}</p>
          <p className={out ? 'out' : 'in'}>{out ? 'Out of Stock' : `${product.stock} available`}</p>

          <div className="qty-row">
            <label htmlFor="qty">Quantity</label>
            <input
              id="qty" type="number" min="1" max={product.stock} step="1"
              value={qty} disabled={out}
              onChange={(e) => setQty(e.target.value)}
            />
            <button className="btn" disabled={out} onClick={handleAdd}>Add to Cart</button>
          </div>
          {message && <p role="status" className="notice">{message}</p>}
        </div>
      </div>

      {related.length > 0 && (
        <section>
          <h2>Related products</h2>
          <div className="grid">
            {related.map((p) => <ProductCard key={p.id} product={p} onMessage={setMessage} />)}
          </div>
        </section>
      )}
    </div>
  );
}