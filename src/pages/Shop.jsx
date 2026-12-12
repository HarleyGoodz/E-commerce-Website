import { useEffect, useState } from 'react';
import { fetchProducts } from '../lib/api';
import { useCart } from '../context/CartContext';
import { formatPHP, toCents } from '../lib/money';

export default function Shop() {
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [message, setMessage] = useState('');
  const { addItem } = useCart();

  useEffect(() => {
    fetchProducts()
      .then((data) => { setProducts(data); setStatus('ready'); })
      .catch((err) => { console.error(err); setStatus('error'); });
  }, []);

  if (status === 'loading') return <p>Loading products…</p>;
  if (status === 'error') return <p>Could not load products. Please refresh.</p>;

  return (
    <div>
      <h1>Shop</h1>
      {message && <p role="status">{message}</p>}
      <div className="grid">
        {products.map((p) => (
          <div key={p.id} className="card">
            <img src={p.image_url} alt={p.name} />
            <h3>{p.name}</h3>
            <p>{p.categories?.name}</p>
            <p>{formatPHP(toCents(p.price))}</p>
            <p>{p.stock > 0 ? `${p.stock} in stock` : 'Out of Stock'}</p>
            <button
              disabled={p.stock < 1}
              onClick={() => {
                const r = addItem(p, 1);
                setMessage(r.ok ? `Added ${p.name} to cart.` : r.message);
              }}
            >
              Add to Cart
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}