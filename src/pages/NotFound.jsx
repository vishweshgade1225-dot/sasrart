import { Link } from 'react-router-dom';
import { useSeo } from '../lib/seo.js';

export default function NotFound({ what = 'page' }) {
  useSeo({ title: 'Not found', noindex: true });
  return (
    <div className="page container notfound">
      <p className="eyebrow">404</p>
      <h1 className="page-title">This {what} <em>isn’t here.</em></h1>
      <p className="page-lede">It may have been sold, renamed or removed.</p>
      <div className="hero__ctas">
        <Link to="/collections" className="btn">Browse collections</Link>
        <Link to="/" className="btn btn--ghost">Go home</Link>
      </div>
    </div>
  );
}
