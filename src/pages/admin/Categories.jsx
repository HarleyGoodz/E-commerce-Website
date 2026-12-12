import { useEffect, useState } from 'react';
import {
  createCategory, deleteCategory, listAdminCategories, renameCategory,
} from '../../lib/adminApi';

export default function Categories() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState(null);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setRows(await listAdminCategories());
      setStatus('ready');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };
  useEffect(() => { load(); }, []);

  // Same rule as the database: non-blank, unique ignoring case
  const nameProblem = (name, ignoreId = null) => {
    const n = name.trim();
    if (!n) return 'Category name is required.';
    if (rows.some((r) => r.id !== ignoreId && r.name.trim().toLowerCase() === n.toLowerCase())) {
      return `A category named "${n}" already exists (names are not case-sensitive).`;
    }
    return '';
  };

  const run = async (action, okText, fallbackText) => {
    if (busy) return false;
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ type: 'ok', text: okText });
      await load();
      return true;
    } catch (err) {
      console.error(err);
      if (err.code === '23505') {
        setMessage({ type: 'error', text: 'That category name already exists.' });
      } else if (err.code === '23503') {
        setMessage({ type: 'error', text: 'This category still has products assigned to it, so it can\'t be deleted.' });
      } else {
        setMessage({ type: 'error', text: fallbackText });
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const problem = nameProblem(newName);
    if (problem) { setMessage({ type: 'error', text: problem }); return; }
    const ok = await run(() => createCategory(newName), `Category "${newName.trim()}" added.`, 'Could not add the category.');
    if (ok) setNewName('');
  };

  const handleSaveEdit = async (row) => {
    const problem = nameProblem(editName, row.id);
    if (problem) { setMessage({ type: 'error', text: problem }); return; }
    const ok = await run(() => renameCategory(row.id, editName), 'Category renamed.', 'Could not rename the category.');
    if (ok) setEditingId(null);
  };

  const handleDelete = async (row) => {
    if (row.productCount > 0) {
      setMessage({
        type: 'error',
        text: `"${row.name}" can't be deleted because ${row.productCount} product${row.productCount === 1 ? ' is' : 's are'} still assigned to it. Move or delete those products first.`,
      });
      return;
    }
    if (!window.confirm(`Delete the category "${row.name}"?`)) return;
    await run(() => deleteCategory(row.id), `Category "${row.name}" deleted.`, 'Could not delete the category.');
  };

  return (
    <div>
      <h1>Categories</h1>

      <form onSubmit={handleAdd} className="inline-form">
        <input aria-label="New category name" placeholder="New category name" value={newName}
               onChange={(e) => setNewName(e.target.value)} />
        <button className="btn" type="submit" disabled={busy}>Add category</button>
      </form>

      {message && (
        <p role={message.type === 'error' ? 'alert' : 'status'}
           className={message.type === 'error' ? 'alert' : 'notice'}>
          {message.text}
        </p>
      )}

      {status === 'loading' && <p>Loading…</p>}
      {status === 'error' && <p className="alert" role="alert">Could not load categories.</p>}
      {status === 'ready' && rows.length === 0 && <p className="empty">No categories yet. Add one above.</p>}
      {status === 'ready' && rows.length > 0 && (
        <table className="data-table">
          <thead><tr><th>Name</th><th>Products</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  {editingId === r.id ? (
                    <input aria-label="Category name" value={editName} onChange={(e) => setEditName(e.target.value)} />
                  ) : r.name}
                </td>
                <td>{r.productCount}</td>
                <td className="actions">
                  {editingId === r.id ? (
                    <>
                      <button className="btn" disabled={busy} onClick={() => handleSaveEdit(r)}>Save</button>
                      <button className="btn secondary" onClick={() => setEditingId(null)}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <button className="btn secondary" onClick={() => { setEditingId(r.id); setEditName(r.name); setMessage(null); }}>Edit</button>
                      <button className="btn danger" disabled={busy} onClick={() => handleDelete(r)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}