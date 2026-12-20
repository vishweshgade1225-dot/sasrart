import { useParams } from 'react-router-dom';
import { api, imageUrl } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useSeo } from '../lib/seo.js';
import { effectivePrice, priceLabel } from '../lib/format.js';
import { absoluteUrl } from '../lib/config.js';
import { ProductView, ProductCard } from '../components/Product.jsx';
import { SectionHead } from './Home.jsx';
import NotFound from './NotFound.jsx';

export default function ProductPage() {
  const { slug } = useParams();
  const { data: product, loading, error } = useAsync(() => api.getProduct({ slug }), [slug]);
  const related = useAsync(
    () => (product?.category_id ? api.listProducts({ categoryId: product.category_id, limit: 5 }) : Promise.resolve([])),
    [product?.id],
  );

  const img = product?.images?.[0]?.path;
  const price = product ? effectivePrice(product) : null;
  useSeo(product ? {
    title: product.name,
    description: `${product.name} — ${product.category?.name || 'handmade'} by SASRART. ${priceLabel(product)}. ${(product.description || '').slice(0, 110)}`.trim(),
    image: img ? imageUrl(img) : undefined,
    path: `/product/${product.slug}`,
    type: 'product',
    noindex: product.status === 'hidden',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description || undefined,
      image: (product.images || []).map((i) => new URL(imageUrl(i.path), window.location.href).href),
      category: product.category?.name,
      material: product.materials || undefined,
      brand: { '@type': 'Brand', name: 'SASRART' },
      offers: price !== null ? {
        '@type': 'Offer', priceCurrency: 'INR', price: String(price), url: absoluteUrl(`/product/${product.slug}`),
        availability: product.status === 'available' ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
      } : undefined,
    },
  } : { title: loading ? 'Loading' : 'Not found', noindex: true });

  if (loading) return <div className="page container"><div className="product product--loading" aria-busy="true"><div className="img" style={{ aspectRatio: '4 / 5' }} /><div><div className="sk-line" /><div className="sk-line sk-line--short" /></div></div></div>;
  if (error) return <div className="page container"><p className="form-error" role="alert">Could not load this piece. Please refresh the page.</p></div>;
  if (!product) return <NotFound what="piece" />;

  const others = (related.data || []).filter((p) => p.id !== product.id).slice(0, 4);
  return (
    <div className="page container">
      <ProductView product={product} />
      {others.length > 0 && (
        <section className="section">
          <SectionHead num="+" label="More like this" title={<>More from <em>{product.category?.name}</em></>} link={{ to: `/collections/${product.category.slug}`, label: 'View collection' }} />
          <div className="grid-products">{others.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
        </section>
      )}
    </div>
  );
}
