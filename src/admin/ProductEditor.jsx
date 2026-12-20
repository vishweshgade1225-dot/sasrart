import { useEffect, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { uuid, STATUS_LABELS } from '../lib/format.js';
import { USE_HASH_ROUTER } from '../lib/config.js';
import { useUi } from '../context/UiContext.jsx';
import ImageManager, { toItems, uploadPending } from './ImageManager.jsx';
import { ProductView } from '../components/Product.jsx';
import { CloseIcon } from '../components/Icons.jsx';

const EMPTY = { name: '', description: '', price: '', discount_price: '', materials: '', dimensions: '', category_id: '', status: 'hidden', is_featured: false, is_demo: false };

function validate(f, images) {
  const e = {};
  if (!f.name.trim()) e.name = 'Please enter a product name.';
  else if (f.name.trim().length > 120) e.name = 'Keep the name under 120 characters.';
  if (f.price !== '' && (Number.isNaN(Number(f.price)) || Number(f.price) < 0)) e.price = 'Enter a valid price (numbers only).';
  if (f.price !== '' && Number(f.price) > 10000000) e.price = 'This price is too high.';
  if (f.discount_price !== '') {
    if (f.price === '') e.discount_price = 'Add a regular price before adding a discount price.';
    else if (Number.isNaN(Number(f.discount_price)) || Number(f.discount_price) < 0) e.discount_price = 'Enter a valid discount price.';
    else if (Number(f.discount_price) >= Number(f.price)) e.discount_price = 'The discount price must be lower than the regular price.';
  }
  if (f.description.length > 5000) e.description = 'Keep the description under 5000 characters.';
  if (f.materials.length > 300) e.materials = 'Keep this under 300 characters.';
  if (f.dimensions.length > 200) e.dimensions = 'Keep this under 200 characters.';
  if (f.status !== 'hidden' && images.length === 0) e.images = 'Add at least one photo before publishing (or keep the product Hidden).';
  return e;
}

export default function ProductEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { toast, confirm } = useUi();
  const cats = useAsync(() => api.listCategories({ includeHidden: true }), []);
  const existing = useAsync(() => (isNew ? Promise.resolve(null) : api.getProduct({ id })), [id]);
  const [form, setForm] = useState(EMPTY);
  const [images, setImages] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [newId] = useState(uuid);

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setForm({
      name: p.name, description: p.description || '', price: p.price ?? '', discount_price: p.discount_price ?? '',
      materials: p.materials || '', dimensions: p.dimensions || '', category_id: p.category_id || '',
      status: p.status, is_featured: p.is_featured, is_demo: p.is_demo,
    });
    setImages(toItems(p.images));
    setDirty(false);
  }, [existing.data]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !busy && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    confirm({ title: 'Leave without saving?', message: 'Your changes to this product will be lost.', confirmLabel: 'Leave', danger: true })
      .then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker, confirm]);
  useEffect(() => {
    const onUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };
  const setImgs = (v) => { setImages(v); setDirty(true); };

  const save = async (e) => {
    e?.preventDefault();
    const errs = validate(form, images);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast('Please fix the highlighted fields.', 'error');
      document.querySelector(`[name="${Object.keys(errs)[0]}"]`)?.focus();
      return;
    }
    const productId = isNew ? newId : id;
    try {
      setBusy('Saving…');
      const uploaded = await uploadPending(images, `products/${productId}`, setBusy);
      setBusy('Saving product…');
      const saved = await api.saveProduct({ ...form, id: productId, exists: !isNew }, uploaded);
      setDirty(false);
      setImages(toItems(saved.images));
      toast(form.status === 'hidden' ? 'Saved as hidden (not visible on the website).' : 'Saved and published on the website.');
      if (isNew) setTimeout(() => navigate(`/admin/products/${saved.id}`, { replace: true }), 0);
    } catch (err) {
      toast(err.message || 'Could not save the product.', 'error');
    } finally {
      setBusy('');
    }
  };

  const remove = async () => {
    const ok = await confirm({ title: `Delete “${form.name}”?`, message: 'This permanently deletes the product and its photos. This cannot be undone.', confirmLabel: 'Delete product', danger: true });
    if (!ok) return;
    try {
      setDirty(false);
      await api.deleteProduct(id);
      toast('Product deleted.');
      navigate('/admin/products', { replace: true });
    } catch (err) { toast(err.message, 'error'); }
  };

  if (!isNew && existing.loading) return <p className="a-hint">Loading product…</p>;
  if (!isNew && !existing.data) return <div className="a-card"><p>Product not found.</p><Link to="/admin/products">Back to products</Link></div>;

  const category = (cats.data || []).find((c) => c.id === form.category_id);
  const draft = {
    ...form, id: isNew ? newId : id, slug: existing.data?.slug || 'preview',
    price: form.price === '' ? null : Number(form.price), discount_price: form.discount_price === '' ? null : Number(form.discount_price),
    category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
    images: images.map((i, n) => ({ id: i.key, path: i.preview || i.path, alt: form.name, sort_order: n })),
  };
  const err = (k) => errors[k] && <p className="a-error" id={`${k}-err`}>{errors[k]}</p>;
  const publicLink = existing.data && existing.data.status !== 'hidden'
    ? `${import.meta.env.BASE_URL}${USE_HASH_ROUTER ? '#/' : ''}product/${existing.data.slug}` : null;

  return (
    <form onSubmit={save} noValidate className="a-editor">
      <div className="a-pagehead">
        <div>
          <Link to="/admin/products" className="a-link">← Products</Link>
          <h1 className="a-title">{isNew ? 'Add product' : 'Edit product'}</h1>
        </div>
        <div className="a-pagehead__actions">
          <button type="button" className="a-btn a-btn--ghost" onClick={() => setPreview(true)}>Preview</button>
          <button type="submit" className="a-btn" disabled={!!busy}>{busy || 'Save'}</button>
        </div>
      </div>

      <div className="a-editor__grid">
        <div className="a-editor__main">
          <section className="a-card">
            <h2>Details</h2>
            <div className="a-field">
              <label htmlFor="p-name">Product name *</label>
              <input id="p-name" name="name" value={form.name} onChange={set('name')} maxLength={120} aria-invalid={!!errors.name} aria-describedby="name-err" />
              {err('name')}
            </div>
            <div className="a-field">
              <label htmlFor="p-desc">Description</label>
              <textarea id="p-desc" name="description" rows={6} value={form.description} onChange={set('description')} maxLength={5000} aria-invalid={!!errors.description} />
              <p className="a-hint">Leave an empty line between paragraphs. {form.description.length}/5000</p>
              {err('description')}
            </div>
            <div className="a-row">
              <div className="a-field">
                <label htmlFor="p-materials">Materials</label>
                <input id="p-materials" name="materials" value={form.materials} onChange={set('materials')} maxLength={300} placeholder="e.g. Acrylic on canvas" />
                {err('materials')}
              </div>
              <div className="a-field">
                <label htmlFor="p-dimensions">Dimensions</label>
                <input id="p-dimensions" name="dimensions" value={form.dimensions} onChange={set('dimensions')} maxLength={200} placeholder="e.g. 30 × 40 cm" />
                {err('dimensions')}
              </div>
            </div>
          </section>

          <section className="a-card" name="images" tabIndex={-1}>
            <h2>Photos</h2>
            <ImageManager id="product-images" items={images} onChange={setImgs} max={10} label="Product photos"
              help="Upload from your phone or computer. Photos are resized and optimised automatically when you save." />
            {err('images')}
          </section>
        </div>

        <aside className="a-editor__side">
          <section className="a-card">
            <h2>Visibility</h2>
            <fieldset className="a-radios">
              <legend className="sr-only">Status</legend>
              {[
                ['available', 'Available', 'Shown on the website and can be enquired about.'],
                ['sold_out', 'Sold out', 'Shown on the website, marked as sold out.'],
                ['hidden', 'Hidden', 'Not shown on the website (draft).'],
              ].map(([v, l, h]) => (
                <label key={v} className={`a-radio ${form.status === v ? 'is-checked' : ''}`}>
                  <input type="radio" name="status" value={v} checked={form.status === v} onChange={set('status')} />
                  <span><strong>{l}</strong><small>{h}</small></span>
                </label>
              ))}
            </fieldset>
            <label className="a-check">
              <input type="checkbox" checked={form.is_featured} onChange={set('is_featured')} /> Featured on the homepage
            </label>
            <label className="a-check">
              <input type="checkbox" checked={form.is_demo} onChange={set('is_demo')} /> Demo product (shows a “Demo” badge)
            </label>
            {publicLink && <a className="a-link" href={publicLink} target="_blank" rel="noopener noreferrer">View on website ↗</a>}
          </section>

          <section className="a-card">
            <h2>Price</h2>
            <div className="a-field">
              <label htmlFor="p-price">Price (₹)</label>
              <input id="p-price" name="price" type="number" inputMode="decimal" min="0" step="0.01" value={form.price} onChange={set('price')} aria-invalid={!!errors.price} placeholder="Leave empty for “Price on request”" />
              {err('price')}
            </div>
            <div className="a-field">
              <label htmlFor="p-discount">Discount price (₹) — optional</label>
              <input id="p-discount" name="discount_price" type="number" inputMode="decimal" min="0" step="0.01" value={form.discount_price} onChange={set('discount_price')} aria-invalid={!!errors.discount_price} />
              <p className="a-hint">If set, customers see this price with the regular price crossed out.</p>
              {err('discount_price')}
            </div>
          </section>

          <section className="a-card">
            <h2>Category</h2>
            <div className="a-field">
              <label htmlFor="p-cat">Category</label>
              <select id="p-cat" name="category_id" value={form.category_id} onChange={set('category_id')}>
                <option value="">No category</option>
                {(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_visible ? '' : ' (hidden)'}</option>)}
              </select>
              <p className="a-hint"><Link to="/admin/categories">Manage categories</Link></p>
            </div>
          </section>

          {!isNew && (
            <section className="a-card a-card--danger">
              <h2>Delete</h2>
              <p className="a-hint">Permanently remove this product and its photos.</p>
              <button type="button" className="a-btn a-btn--danger-ghost" onClick={remove}>Delete product</button>
            </section>
          )}
        </aside>
      </div>

      <div className="a-savebar">
        <span className="a-hint">{dirty ? 'You have unsaved changes' : 'All changes saved'}</span>
        <button type="submit" className="a-btn" disabled={!!busy}>{busy || 'Save'}</button>
      </div>

      {preview && (
        <div className="preview-modal" role="dialog" aria-modal="true" aria-label="Product preview">
          <div className="preview-modal__bar">
            <strong>Preview — this is how the product page will look</strong>
            <span className="a-hint">{STATUS_LABELS[form.status]}{dirty ? ' · not saved yet' : ''}</span>
            <button type="button" className="a-btn a-btn--ghost a-btn--small" onClick={() => setPreview(false)} autoFocus><CloseIcon width={16} height={16} /> Close preview</button>
          </div>
          <div className="preview-modal__body public-scope">
            <div className="container"><ProductView product={draft} preview /></div>
          </div>
        </div>
      )}
    </form>
  );
}
