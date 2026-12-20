import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useSeo } from '../lib/seo.js';
import { useFavorites } from '../lib/favorites.js';
import { ProductGrid, SkeletonGrid } from '../components/Product.jsx';
import { Reveal } from '../components/Motion.jsx';

export default function Favorites() {
  const favs = useFavorites();
  const key = favs.join(',');
  const { data, loading } = useAsync(() => (favs.length ? api.listProducts({ ids: favs }) : Promise.resolve([])), [key]);
  useSeo({ title: 'Favourites', description: 'Pieces you saved on this device.', path: '/favorites', noindex: true });
  return (
    <div className="page container">
      <header className="page-head">
        <Reveal as="p" className="eyebrow">Saved on this device</Reveal>
        <Reveal as="h1" className="page-title">Your <em>favourites</em></Reveal>
        <Reveal as="p" className="page-lede">Tap the heart on any piece to save it here. No account needed — favourites stay in this browser.</Reveal>
      </header>
      {loading && favs.length ? <SkeletonGrid count={Math.min(favs.length, 8)} /> : data?.length ? <ProductGrid products={data} /> : (
        <div className="empty-state">
          <p>{favs.length ? 'Your saved pieces are no longer available.' : 'You haven’t saved anything yet.'}</p>
          <Link to="/collections" className="btn">Browse collections</Link>
        </div>
      )}
    </div>
  );
}
