import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createProduct, getAdminProduct, listAdminCategories, updateProduct,
} from '../../lib/adminApi';

const EMPTY = { name: '', category_id: '', description: '', image_url: '', price: '', stock: '0', is_active: true };

function validate(f) {
  const e = {};
  if (!f.name.trim()) e.name = 'Name is required.';
  if (!f.category_id) e.category_id = 'Choose a category.';

  const price = f.price.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(price) || Number(price) <= 0 || Number(price) > 99999999.99) {
    e.price = 'Enter a price greater than 0 with up to 2 decimal places.';
  }

  const stock = f.stock.trim();
  if (!/^\d+$/.test(stock) || Number(stock) > 1000000) {
    e.stock = 'Stock must be a whole number, 0 or more.';
  }

  const img = f.image_url.trim();
  if (!img) e.image_url = 'Image URL is required.';
  else if (!/^(https?:\/\/\S+|\/\S+)$/i.test(img)) {
    e.image_url = 'Enter a valid image URL (https://…) or a path starting with /.';
  }
  return e;
}

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (isEdit && !/^[0-9]{1,18}$/.test(id)) { setStatus('notfound'); return; }
        const cats = await listAdminCategories();
        let product = null;
        if (isEdit) {
          product = await getAdminProduct(id);
          if (!product) { if (!cancelled) setStatus('notfound'); return; }
        }
        if (cancelled) return;
        setCategories(cats);
        if (product) {
          setForm({
            name: product.name,
            category_id: String(product.category_id),
            description: product.description || '',
            image_url: product.image_url || '',
            price: Number(product.price).toFixed(2),
            stock: String(product.stock),
            is_active: product.is_active,
          });
        }
        setStatus('ready');
      } catch (err) {
        console.error(err);
        if (!cancelled) setStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [id, isEdit]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length > 0) return;

    const values = {
      name: form.name.trim(),
      category_id: Number(form.category_id),
      description: form.description.trim() || null,
      image_url: form.image_url.trim(),
      price: form.price.trim(),          // sent as text so the database stores it exactly
      stock: Number(form.stock.trim()),
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      if (isEdit) await updateProduct(id, values);
      else await createProduct(values);
      navigate('/admin/products', {
        state: { flash: isEdit ? `"${values.name}" was updated.` : `"${values.name}" was added.` },
      });
    } catch (err) {
      console.error(err);
      setFormError('Could not save the product. Please check the details and try again.');
      setSaving(false);
    }
  };

  if (status === 'loading') return <p>Loading…</p>;
  if (status === 'error') return <p className="alert" role="alert">Could not load this form. Please refresh.</p>;
  if (status === 'notfound') {
    return (<div><h1>Product not found</h1><Link to="/admin/products">Back to products</Link></div>);
  }
  if (categories.length === 0) {
    return (
      <div>
        <h1>Add product</h1>
        <p>You need at least one category first.</p>
        <Link className="btn" to="/admin/categories">Create a category</Link>
      </div>
    );
  }

  return (
    <div>
      <p><Link to="/admin/products">← Back to products</Link></p>
      <h1>{isEdit ? 'Edit product' : 'Add product'}</h1>

      <form onSubmit={handleSubmit} noValidate className="form">
        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" value={form.name} onChange={setField('name')} aria-invalid={!!errors.name} />
          {errors.name && <span className="error">{errors.name}</span>}
        </div>

        <div className="field">
          <label htmlFor="category">Category</label>
          <select id="category" value={form.category_id} onChange={setField('category_id')} aria-invalid={!!errors.category_id}>
            <option value="">Select a category…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {errors.category_id && <span className="error">{errors.category_id}</span>}
        </div>

        <div className="field">
          <label htmlFor="price">Price (PHP)</label>
          <input id="price" inputMode="decimal" value={form.price} onChange={setField('price')} placeholder="e.g. 85.50" aria-invalid={!!errors.price} />
          {errors.price && <span className="error">{errors.price}</span>}
        </div>

        <div className="field">
          <label htmlFor="stock">Stock quantity</label>
          <input id="stock" inputMode="numeric" value={form.stock} onChange={setField('stock')} aria-invalid={!!errors.stock} />
          {errors.stock && <span className="error">{errors.stock}</span>}
        </div>

        <div className="field">
          <label htmlFor="image">Image URL</label>
          <input id="image" value={form.image_url} onChange={setField('image_url')} placeholder="https://…" aria-invalid={!!errors.image_url} />
          {errors.image_url && <span className="error">{errors.image_url}</span>}
        </div>

        <div className="field">
          <label htmlFor="description">Description (optional)</label>
          <textarea id="description" rows="3" value={form.description} onChange={setField('description')} />
        </div>

        <label className="radio">
          <input type="checkbox" checked={form.is_active}
                 onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
          Active (visible on the store)
        </label>
        <p className="muted">An active product with 0 stock shows as Out of Stock on the store.</p>

        {formError && <p className="alert" role="alert">{formError}</p>}

        <button type="submit" className="btn" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add product'}
        </button>
      </form>
    </div>
  );
}