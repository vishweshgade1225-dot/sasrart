import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useSite } from '../context/SiteContext.jsx';
import { api, imageUrl } from '../lib/api.js';
import { useAsync, useDebounced } from '../lib/hooks.js';
import { useSeo } from '../lib/seo.js';
import { ProductGrid, SkeletonGrid } from '../components/Product.jsx';
import { Reveal } from '../components/Motion.jsx';
import { SearchIcon, CloseIcon } from '../components/Icons.jsx';
import NotFound from './NotFound.jsx';

const SORTS = [
  ['newest', 'Newest'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
];

export default function Collections() {
  const { slug } = useParams();
  const { categories, loaded } = useSite();
  const [params, setParams] = useSearchParams();
  const category = slug ? categories.find((c) => c.slug === slug) : null;

  const q = params.get('q') || '';
  const sort = params.get('sort') || 'newest';
  const availability = params.get('availability') || 'all';
  const min = params.get('min') || '';
  const max = params.get('max') || '';
  const [search, setSearch] = useState(q);
  const debounced = useDebounced(search, 300);
  const [minInput, setMinInput] = useState(min);
  const [maxInput, setMaxInput] = useState(max);
  const dMin = useDebounced(minInput, 500);
  const dMax = useDebounced(maxInput, 500);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' && !(k === 'sort' && v === 'newest') ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  useEffect(() => { if (debounced !== q) update({ q: debounced.trim() }); }, [debounced]); // eslint-disable-line
  useEffect(() => { if (dMin !== min || dMax !== max) update({ min: dMin, max: dMax }); }, [dMin, dMax]); // eslint-disable-line
  useEffect(() => { setSearch(q); }, [slug]); // eslint-disable-line

  const priceError = min && max && Number(min) > Number(max) ? 'Minimum price is higher than maximum.' : '';
  const result = useAsync(
    () => (slug && !category ? Promise.resolve([]) : api.listProducts({
      search: q, categoryId: category?.id, availability, sort,
      minPrice: priceError ? undefined : min, maxPrice: priceError ? undefined : max,
    })),
    [q, category?.id, availability, sort, min, max, slug, priceError],
  );

  const title = category ? category.name : 'Collections';
  useSeo({
    title,
    description: category?.description || 'Browse handmade earrings, necklaces, bracelets, rings, paintings, artwork and gifts by SASRART.',
    image: category?.image_path ? imageUrl(category.image_path) : undefined,
    path: category ? `/collections/${category.slug}` : '/collections',
  });

  const active = useMemo(() => [q, availability !== 'all', min, max].filter(Boolean).length, [q, availability, min, max]);

  if (slug && loaded && !category) return <NotFound what="collection" />;

  return (
    <div className="page container">
      <header className="page-head">
        <Reveal as="p" className="eyebrow">{category ? 'Collection' : 'Shop the studio'}</Reveal>
        <Reveal as="h1" className="page-title">{category ? category.name : <>All <em>collections</em></>}</Reveal>
        {category?.description && <Reveal as="p" className="page-lede">{category.description}</Reveal>}
      </header>

      <nav className="chips" aria-label="Categories">
        <Link to={{ pathname: '/collections', search: params.toString() }} className={`chip ${!category ? 'is-active' : ''}`} aria-current={!category ? 'page' : undefined}>All</Link>
        {categories.map((c) => (
          <Link key={c.id} to={{ pathname: `/collections/${c.slug}`, search: params.toString() }} className={`chip ${category?.id === c.id ? 'is-active' : ''}`} aria-current={category?.id === c.id ? 'page' : undefined}>
            {c.name}
          </Link>
        ))}
      </nav>

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()} aria-label="Search and filter products">
        <label className="filters__search">
          <span className="sr-only">Search products by name</span>
          <SearchIcon />
          <input type="search" placeholder="Search by name…" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={80} />
        </label>
        <label className="filters__field">
          <span>Availability</span>
          <select value={availability} onChange={(e) => update({ availability: e.target.value })}>
            <option value="all">All</option>
            <option value="available">Available</option>
            <option value="sold_out">Sold out</option>
          </select>
        </label>
        <fieldset className="filters__field filters__price">
          <legend>Price (₹)</legend>
          <input type="number" inputMode="numeric" min="0" placeholder="Min" aria-label="Minimum price" value={minInput} onChange={(e) => setMinInput(e.target.value)} />
          <span aria-hidden="true">–</span>
          <input type="number" inputMode="numeric" min="0" placeholder="Max" aria-label="Maximum price" value={maxInput} onChange={(e) => setMaxInput(e.target.value)} />
        </fieldset>
        <label className="filters__field">
          <span>Sort by</span>
          <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        {active > 0 && (
          <button type="button" className="filters__clear" onClick={() => { setSearch(''); setMinInput(''); setMaxInput(''); setParams({}, { replace: true }); }}>
            <CloseIcon width={16} height={16} /> Clear filters
          </button>
        )}
      </form>
      {priceError && <p className="form-error" role="alert">{priceError}</p>}
      {(min || max) && <p className="hint">Price filters show only pieces with a listed price.</p>}

      <p className="results-count" aria-live="polite">
        {result.loading ? 'Loading…' : `${result.data?.length || 0} piece${result.data?.length === 1 ? '' : 's'}`}
      </p>
      {result.error && <p className="form-error" role="alert">Could not load products. Please refresh the page.</p>}
      {result.loading ? <SkeletonGrid /> : result.data?.length ? <ProductGrid products={result.data} /> : (
        <div className="empty-state">
          <p>No pieces match your search.</p>
          <Link to="/custom-order" className="link-arrow">Looking for something specific? Request a custom piece</Link>
        </div>
      )}
    </div>
  );
}
