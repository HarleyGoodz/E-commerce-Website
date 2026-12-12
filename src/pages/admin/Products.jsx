import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  deleteProduct, listAdminCategories, listAdminProducts, setProductActive,
} from '../../lib/adminApi';
import { formatPHP, toCents } from '../../lib/money';

// Displayed status: Out of Stock is derived (active + zero stock)
const statusOf = (p) => (!p.is_active ? 'Inactive' : p.stock < 1 ? 'Out of Stock' : 'Active');

export default function Products() {
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState(
    location.state?.flash ? { type: 'ok', text: location.state.flash } : null
  );
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = async () => {
    try {
      const [p, c] = await Promise.all([listAdminProducts(), listAdminCategories()]);
      setProducts(p);
      setCategories(c);
      setStatus('ready');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };
  useEffect(() => { load(); }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) =>
      (!term || p.name.toLowerCase().includes(term)) &&
      (!categoryId || String(p.category_id) === categoryId) &&
      (!statusFilter || statusOf(p) === statusFilter)
    );
  }, [products, q, categoryId, statusFilter]);

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    setMessage(null);
    try {
      await deleteProduct(p.id);
      setMessage({ type: 'ok', text: `"${p.name}" was deleted.` });
      await load();
    } catch (err) {
      if (err.code === '23503') {
        // Referenced by an order: hard delete is blocked, offer to deactivate
        if (!p.is_active) {
          setMessage({
            type: 'error',
            text: `"${p.name}" is part of existing orders, so it can't be deleted. It is already inactive and hidden from the store.`,
          });
          return;
        }
        const ok = window.confirm(
          `"${p.name}" is part of existing orders, so it can't be deleted (order history must be preserved).\n\nMark it as inactive instead? It will be hidden from the store.`
        );
        if (!ok) return;
        try {
          await setProductActive(p.id, false);
          setMessage({ type: 'ok', text: `"${p.name}" was marked inactive.` });
          await load();
        } catch (err2) {
          console.error(err2);
          setMessage({ type: 'error', text: 'Could not mark the product inactive. Please try again.' });
        }
      } else {
        console.error(err);
        setMessage({ type: 'error', text: 'Could not delete the product. Please try again.' });
      }
    }
  };

  return (
    <div>
      <div className="page-head">
        <h1>Products</h1>
        <Link className="btn" to="/admin/products/new">Add product</Link>
      </div>

      {message && (
        <p role={message.type === 'error' ? 'alert' : 'status'}
           className={message.type === 'error' ? 'alert' : 'notice'}>
          {message.text}
        </p>
      )}

      <div className="filters">
        <input type="search" placeholder="Search products…" aria-label="Search products"
               value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="Active">Active</option>
          <option value="Out of Stock">Out of Stock</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {status === 'loading' && <p>Loading…</p>}
      {status === 'error' && <p className="alert" role="alert">Could not load products.</p>}
      {status === 'ready' && visible.length === 0 && (
        <p className="empty">{products.length === 0 ? 'No products yet. Add your first one.' : 'No products match your filters.'}</p>
      )}
      {status === 'ready' && visible.length > 0 && (
        <table className="data-table">
          <thead>
            <tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td><img className="thumb" src={p.image_url} alt="" /></td>
                <td>{p.name}</td>
                <td>{p.categories?.name}</td>
                <td>{formatPHP(toCents(p.price))}</td>
                <td>{p.stock}</td>
                <td>{statusOf(p)}</td>
                <td className="actions">
                  <Link className="btn secondary" to={`/admin/products/${p.id}/edit`}>Edit</Link>
                  <button className="btn danger" onClick={() => handleDelete(p)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}