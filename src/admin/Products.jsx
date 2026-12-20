import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, imageUrl } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { priceLabel, STATUS_LABELS } from '../lib/format.js';
import { useUi } from '../context/UiContext.jsx';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const { toast, confirm } = useUi();
  const products = useAsync(() => api.listProducts({ includeHidden: true, sort: 'newest' }), []);
  const cats = useAsync(() => api.listCategories({ includeHidden: true }), []);

  const rows = useMemo(() => (products.data || []).filter((p) =>
    (!status || p.status === status)
    && (!cat || p.category_id === cat)
    && (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))), [products.data, status, cat, q]);

  const patch = async (p, fields, msg) => {
    try {
      await api.updateProductFields(p.id, fields);
      toast(msg);
      products.reload();
    } catch (e) { toast(e.message, 'error'); }
  };

  const remove = async (p) => {
    const ok = await confirm({
      title: `Delete “${p.name}”?`,
      message: 'This permanently deletes the product and its photos. This cannot be undone. (To take it off the website temporarily, set it to Hidden instead.)',
      confirmLabel: 'Delete product', danger: true,
    });
    if (!ok) return;
    try { await api.deleteProduct(p.id); toast('Product deleted.'); products.reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <div className="a-pagehead">
        <div>
          <h1 className="a-title">Products</h1>
          <p className="a-hint">{products.data ? `${products.data.length} in total` : 'Loading…'}</p>
        </div>
        <Link to="/admin/products/new" className="a-btn">+ Add product</Link>
      </div>
      <div className="a-toolbar">
        <input type="search" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
        <select value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})} aria-label="Filter by status">
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {products.error && <p className="a-error" role="alert">{products.error.message}</p>}
      {products.loading ? <p className="a-hint">Loading products…</p> : rows.length === 0 ? (
        <div className="a-card"><p>No products found. <Link to="/admin/products/new">Add a product</Link>.</p></div>
      ) : (
        <ul className="a-products">
          {rows.map((p) => (
            <li key={p.id} className="a-product">
              <Link to={`/admin/products/${p.id}`} className="a-thumb a-thumb--lg" aria-label={`Edit ${p.name}`}>
                {p.images?.[0] ? <img src={imageUrl(p.images[0].path)} alt="" loading="lazy" /> : <span>No photo</span>}
              </Link>
              <div className="a-product__main">
                <Link to={`/admin/products/${p.id}`} className="a-product__name">{p.name}</Link>
                <p className="a-hint">
                  {p.category?.name || 'No category'} · {priceLabel(p)} · {p.images?.length || 0} photo{p.images?.length === 1 ? '' : 's'}
                  {p.is_demo && <span className="a-pill a-pill--demo">Demo</span>}
                </p>
              </div>
              <div className="a-product__controls">
                <label className="a-inline">
                  <span className="sr-only">Status of {p.name}</span>
                  <select className={`a-pill-select a-pill--${p.status}`} value={p.status} onChange={(e) => patch(p, { status: e.target.value }, `“${p.name}” is now ${STATUS_LABELS[e.target.value].toLowerCase()}.`)}>
                    {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label className="a-check">
                  <input type="checkbox" checked={p.is_featured} onChange={(e) => patch(p, { is_featured: e.target.checked }, e.target.checked ? 'Marked as featured.' : 'Removed from featured.')} />
                  Featured
                </label>
                <Link to={`/admin/products/${p.id}`} className="a-btn a-btn--small a-btn--ghost">Edit</Link>
                <button type="button" className="a-btn a-btn--small a-btn--danger-ghost" onClick={() => remove(p)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
