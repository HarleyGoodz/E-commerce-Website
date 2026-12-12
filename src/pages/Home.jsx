import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCategories, fetchProducts } from '../lib/api';
import ProductCard from '../components/ProductCard';

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([fetchCategories(), fetchProducts()])
      .then(([c, p]) => {
        setCategories(c);
        setFeatured(p.filter((x) => x.stock > 0).slice(0, 4));
        setStatus('ready');
      })
      .catch((err) => { console.error(err); setStatus('error'); });
  }, []);

  return (
    <div>
      <section className="banner">
        <h1>Freshly roasted, delivered to your door</h1>
        <p>Demo promo: shop our coffee beans, drinkware and brewing gear.</p>
        <Link className="btn" to="/shop">Shop now</Link>
      </section>

      <section>
        <h2>Shop by category</h2>
        <div className="category-links">
          {categories.map((c) => (
            <Link key={c.id} className="btn secondary" to={`/shop?category=${c.id}`}>{c.name}</Link>
          ))}
        </div>
      </section>

      <section>
        <h2>Featured products</h2>
        {message && <p role="status" className="notice">{message}</p>}
        {status === 'loading' && <p>Loading…</p>}
        {status === 'error' && <p role="alert">Could not load products. Please refresh.</p>}
        {status === 'ready' && (
          <div className="grid">
            {featured.map((p) => <ProductCard key={p.id} product={p} onMessage={setMessage} />)}
          </div>
        )}
      </section>
    </div>
  );
}