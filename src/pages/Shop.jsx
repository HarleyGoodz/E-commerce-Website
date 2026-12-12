import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchCategories, fetchProducts } from '../lib/api';
import ProductCard from '../components/ProductCard';

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || '';

  useEffect(() => {
    Promise.all([fetchProducts(), fetchCategories()])
      .then(([p, c]) => { setProducts(p); setCategories(c); setStatus('ready'); })
      .catch((err) => { console.error(err); setStatus('error'); });
  }, []);

  // Update one param, keep the others, drop it when empty
  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = products.filter((p) =>
      (!term || p.name.toLowerCase().includes(term)) &&
      (!category || String(p.category_id) === category)
    );
    if (sort === 'price-asc') list = [...list].sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === 'price-desc') list = [...list].sort((a, b) => Number(b.price) - Number(a.price));
    return list;
  }, [products, q, category, sort]);

  if (status === 'loading') return <p>Loading products…</p>;
  if (status === 'error') return <p role="alert">Could not load products. Please refresh the page.</p>;

  return (
    <div>
      <h1>Shop</h1>

      <div className="filters">
        <input
          type="search"
          placeholder="Search products…"
          aria-label="Search products"
          value={q}
          onChange={(e) => setParam('q', e.target.value)}
        />
        <select aria-label="Category" value={category} onChange={(e) => setParam('category', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setParam('sort', e.target.value)}>
          <option value="">Default order</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
        {(q || category || sort) && (
          <button className="btn secondary" onClick={() => setParams({}, { replace: true })}>Clear</button>
        )}
      </div>

      {message && <p role="status" className="notice">{message}</p>}

      {visible.length === 0 ? (
        <p className="empty">No products match your search. Try a different keyword or clear the filters.</p>
      ) : (
        <div className="grid">
          {visible.map((p) => <ProductCard key={p.id} product={p} onMessage={setMessage} />)}
        </div>
      )}
    </div>
  );
}