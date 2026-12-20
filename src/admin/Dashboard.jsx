import { Link } from 'react-router-dom';
import { api, imageUrl } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { formatDate, priceLabel, STATUS_LABELS } from '../lib/format.js';

export default function Dashboard() {
  const { data, loading, error, reload } = useAsync(() => api.getStats(), []);
  const cards = data ? [
    ['Total products', data.total, '/admin/products'],
    ['Available', data.available, '/admin/products?status=available'],
    ['Sold out', data.soldOut, '/admin/products?status=sold_out'],
    ['Hidden', data.hidden, '/admin/products?status=hidden'],
    ['Categories', data.categories, '/admin/categories'],
  ] : [];
  return (
    <>
      <div className="a-pagehead">
        <div>
          <h1 className="a-title">Welcome back</h1>
          <p className="a-hint">Here’s an overview of your store.</p>
        </div>
        <Link to="/admin/products/new" className="a-btn">+ Add product</Link>
      </div>
      {error && <p className="a-error" role="alert">Could not load the overview. <button type="button" className="a-link" onClick={reload}>Try again</button></p>}
      <div className="a-stats" aria-busy={loading}>
        {loading ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="a-stat a-stat--loading" />) : cards.map(([label, n, to]) => (
          <Link key={label} to={to} className="a-stat">
            <span className="a-stat__n">{n}</span>
            <span className="a-stat__l">{label}</span>
          </Link>
        ))}
      </div>
      <section className="a-card">
        <div className="a-card__head">
          <h2>Recently added</h2>
          <Link to="/admin/products" className="a-link">All products →</Link>
        </div>
        {data?.recent?.length ? (
          <ul className="a-list">
            {data.recent.map((p) => (
              <li key={p.id}>
                <Link to={`/admin/products/${p.id}`} className="a-list__row">
                  <span className="a-thumb">{p.images?.[0] && <img src={imageUrl(p.images[0].path)} alt="" loading="lazy" />}</span>
                  <span className="a-list__main">
                    <strong>{p.name}</strong>
                    <small>{p.category?.name || 'No category'} · {priceLabel(p)} · added {formatDate(p.created_at)}</small>
                  </span>
                  <span className={`a-pill a-pill--${p.status}`}>{STATUS_LABELS[p.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : !loading && <p className="a-hint">No products yet. <Link to="/admin/products/new">Add your first product</Link>.</p>}
      </section>
      <section className="a-card a-quick">
        <h2>Quick actions</h2>
        <div className="a-quick__grid">
          <Link to="/admin/products/new">Add a product</Link>
          <Link to="/admin/categories">Manage categories</Link>
          <Link to="/admin/content">Edit homepage & about</Link>
          <Link to="/admin/faqs">Edit FAQs</Link>
        </div>
      </section>
    </>
  );
}
