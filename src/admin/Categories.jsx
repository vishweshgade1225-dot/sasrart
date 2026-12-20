import { useState } from 'react';
import { api, imageUrl } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useUi } from '../context/UiContext.jsx';
import ImageManager, { toItems, uploadPending } from './ImageManager.jsx';
import { UpIcon, DownIcon } from '../components/Icons.jsx';

function CategoryForm({ initial, onCancel, onSaved }) {
  const { toast } = useUi();
  const [form, setForm] = useState({ name: initial?.name || '', description: initial?.description || '', is_visible: initial?.is_visible !== false });
  const [images, setImages] = useState(toItems(initial?.image_path ? [initial.image_path] : []));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Please enter a category name.');
    if (form.name.trim().length > 60) return setError('Keep the name under 60 characters.');
    if (form.description.length > 500) return setError('Keep the description under 500 characters.');
    setError('');
    try {
      setBusy('Saving…');
      const [img] = await uploadPending(images, 'categories', setBusy);
      await api.saveCategory({ ...form, id: initial?.id, image_path: img?.path || null });
      if (initial?.image_path && initial.image_path !== img?.path) await api.removeImages([initial.image_path]);
      toast(initial ? 'Category updated.' : 'Category created.');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally { setBusy(''); }
  };

  return (
    <form className="a-card a-form" onSubmit={submit} noValidate>
      <h2>{initial ? `Edit “${initial.name}”` : 'New category'}</h2>
      <div className="a-row">
        <div className="a-field">
          <label htmlFor="c-name">Name *</label>
          <input id="c-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} autoFocus />
        </div>
        <label className="a-check a-check--inline">
          <input type="checkbox" checked={form.is_visible} onChange={(e) => setForm({ ...form, is_visible: e.target.checked })} /> Visible on website
        </label>
      </div>
      <div className="a-field">
        <label htmlFor="c-desc">Short description</label>
        <textarea id="c-desc" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
      </div>
      <ImageManager id="cat-image" items={images} onChange={setImages} max={1} label="Category image" />
      {error && <p className="a-error" role="alert">{error}</p>}
      <div className="a-actions">
        <button type="button" className="a-btn a-btn--ghost" onClick={onCancel}>Cancel</button>
        <button className="a-btn" disabled={!!busy}>{busy || 'Save category'}</button>
      </div>
    </form>
  );
}

export default function Categories() {
  const { toast, confirm } = useUi();
  const { data, loading, error, reload } = useAsync(() => api.listCategories({ includeHidden: true }), []);
  const [editing, setEditing] = useState(null); // null | 'new' | category

  const move = async (i, d) => {
    const list = [...data];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    try { await api.reorder('categories', list.map((c) => c.id)); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  const toggle = async (c) => {
    try {
      await api.saveCategory({ ...c, is_visible: !c.is_visible });
      toast(c.is_visible ? `“${c.name}” is now hidden. Its products are hidden from the website too.` : `“${c.name}” is visible again.`);
      reload();
    } catch (e) { toast(e.message, 'error'); }
  };

  const remove = async (c) => {
    if (c.product_count > 0) {
      toast(`“${c.name}” still has ${c.product_count} product(s). Move or delete them first, or hide the category.`, 'error');
      return;
    }
    const ok = await confirm({ title: `Delete “${c.name}”?`, message: 'This category has no products. Deleting it cannot be undone.', confirmLabel: 'Delete category', danger: true });
    if (!ok) return;
    try { await api.deleteCategory(c.id); toast('Category deleted.'); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <div className="a-pagehead">
        <div>
          <h1 className="a-title">Categories</h1>
          <p className="a-hint">Use the arrows to change the order shown on the website.</p>
        </div>
        {editing === null && <button type="button" className="a-btn" onClick={() => setEditing('new')}>+ New category</button>}
      </div>
      {editing === 'new' && <CategoryForm onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {error && <p className="a-error">{error.message}</p>}
      {loading ? <p className="a-hint">Loading…</p> : (
        <ul className="a-cats">
          {data.map((c, i) => (
            <li key={c.id}>
              {editing?.id === c.id ? (
                <CategoryForm initial={c} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
              ) : (
                <div className={`a-cat ${c.is_visible ? '' : 'is-hidden'}`}>
                  <div className="a-order">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${c.name} up`}><UpIcon width={16} height={16} /></button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === data.length - 1} aria-label={`Move ${c.name} down`}><DownIcon width={16} height={16} /></button>
                  </div>
                  <span className="a-thumb">{c.image_path && <img src={imageUrl(c.image_path)} alt="" loading="lazy" />}</span>
                  <div className="a-cat__main">
                    <strong>{c.name}</strong>
                    <small>{c.product_count} product{c.product_count === 1 ? '' : 's'}{c.is_visible ? '' : ' · Hidden'}</small>
                  </div>
                  <div className="a-cat__actions">
                    <button type="button" className="a-btn a-btn--small a-btn--ghost" onClick={() => toggle(c)}>{c.is_visible ? 'Hide' : 'Show'}</button>
                    <button type="button" className="a-btn a-btn--small a-btn--ghost" onClick={() => setEditing(c)}>Edit</button>
                    <button type="button" className="a-btn a-btn--small a-btn--danger-ghost" onClick={() => remove(c)} title={c.product_count ? 'Only empty categories can be deleted' : undefined}>Delete</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
