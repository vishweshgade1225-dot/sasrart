import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Img from './Img.jsx';
import { Reveal } from './Motion.jsx';
import { HeartIcon, ShareIcon, WhatsAppIcon, ZoomIcon, CloseIcon, ArrowIcon, ArrowLeftIcon } from './Icons.jsx';
import { formatINR, effectivePrice, paragraphs, STATUS_LABELS } from '../lib/format.js';
import { toggleFavorite, useFavorites } from '../lib/favorites.js';
import { productEnquiryMessage, waLink } from '../lib/whatsapp.js';
import { absoluteUrl } from '../lib/config.js';
import { imageUrl } from '../lib/api.js';
import { useSite } from '../context/SiteContext.jsx';

export function Price({ product, className = '' }) {
  const eff = effectivePrice(product);
  const hasDiscount = product.discount_price !== null && product.discount_price !== undefined && product.discount_price !== '' && product.price;
  if (eff === null) return <p className={`price ${className}`}>Price on request</p>;
  return (
    <p className={`price ${className}`}>
      <span className="price__now">{formatINR(eff)}</span>
      {hasDiscount && <s className="price__was" aria-label={`Regular price ${formatINR(product.price)}`}>{formatINR(product.price)}</s>}
    </p>
  );
}

export function StatusTag({ status }) {
  if (status === 'available') return null;
  return <span className={`tag tag--${status}`}>{STATUS_LABELS[status]}</span>;
}

export function FavoriteButton({ id, name, className = '', withLabel = false }) {
  const favs = useFavorites();
  const active = favs.includes(id);
  return (
    <button
      type="button"
      className={`fav-btn ${active ? 'is-active' : ''} ${className}`}
      aria-pressed={active}
      aria-label={active ? `Remove ${name} from favourites` : `Save ${name} to favourites`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFavorite(id); }}
    >
      <HeartIcon filled={active} />
      {withLabel && <span>{active ? 'Saved' : 'Save'}</span>}
    </button>
  );
}

export function ProductCard({ product, index = 0, ratio = '4 / 5', size = '' }) {
  const img = product.images?.[0];
  const second = product.images?.[1];
  return (
    <Reveal as="article" className={`card ${size}`} delay={(index % 4) * 70}>
      <Link to={`/product/${product.slug}`} className="card__link">
        <div className="card__media">
          <Img path={img?.path} alt={img?.alt || product.name} ratio={ratio} sizes="(max-width: 700px) 50vw, 25vw" />
          {second && <Img path={second.path} alt="" ratio={ratio} className="card__alt" />}
          <div className="card__tags">
            {product.is_demo && <span className="tag tag--demo">Demo</span>}
            <StatusTag status={product.status} />
          </div>
        </div>
        <div className="card__body">
          <h3 className="card__title">{product.name}</h3>
          <p className="card__meta">{product.category?.name}</p>
          <Price product={product} className="card__price" />
        </div>
      </Link>
      <FavoriteButton id={product.id} name={product.name} className="card__fav" />
    </Reveal>
  );
}

export function ProductGrid({ products, variant = 'grid' }) {
  if (variant === 'editorial') {
    return (
      <div className="grid-editorial">
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} ratio={i % 3 === 0 ? '3 / 4' : '4 / 5'} size={`card--e${i % 6}`} />
        ))}
      </div>
    );
  }
  return (
    <div className="grid-products">
      {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
    </div>
  );
}

export function SkeletonGrid({ count = 8 }) {
  return (
    <div className="grid-products" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card card--skeleton"><div className="img" style={{ aspectRatio: '4 / 5' }} /><div className="sk-line" /><div className="sk-line sk-line--short" /></div>
      ))}
    </div>
  );
}

// ----------------------------------------------------------------- gallery + zoom

function Lightbox({ images, index, onClose, onIndex, title }) {
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const ref = useRef(null);
  const touch = useRef(null);
  const count = images.length;
  const go = useCallback((d) => { setZoom(false); onIndex((index + d + count) % count); }, [index, count, onIndex]);

  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [go, onClose]);

  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${title} — image ${index + 1} of ${count}`} tabIndex={-1} ref={ref} data-lenis-prevent>
      <button type="button" className="lightbox__close" onClick={onClose} aria-label="Close image viewer"><CloseIcon width={28} height={28} /></button>
      <div
        className={`lightbox__stage ${zoom ? 'is-zoomed' : ''}`}
        onClick={(e) => { move(e); setZoom((z) => !z); }}
        onMouseMove={zoom ? move : undefined}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (zoom || touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        <img src={imageUrl(images[index].path)} alt={images[index].alt || title} style={{ transformOrigin: origin }} draggable="false" />
      </div>
      <p className="lightbox__hint">{zoom ? 'Click to zoom out' : 'Click image to zoom'} · {index + 1} / {count}</p>
      {count > 1 && (
        <>
          <button type="button" className="lightbox__nav lightbox__nav--prev" onClick={() => go(-1)} aria-label="Previous image"><ArrowLeftIcon width={28} height={28} /></button>
          <button type="button" className="lightbox__nav lightbox__nav--next" onClick={() => go(1)} aria-label="Next image"><ArrowIcon width={28} height={28} /></button>
        </>
      )}
    </div>
  );
}

export function Gallery({ images, title }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const list = images?.length ? images : [{ path: '', alt: title }];
  const current = list[Math.min(active, list.length - 1)];
  return (
    <div className="gallery">
      <button type="button" className="gallery__main" onClick={() => current.path && setOpen(true)} aria-label={`Open image ${active + 1} of ${list.length} in full screen`} disabled={!current.path}>
        <Img path={current.path} alt={current.alt || title} ratio="4 / 5" eager sizes="(max-width: 900px) 100vw, 55vw" />
        {current.path && <span className="gallery__zoom"><ZoomIcon /> Zoom</span>}
      </button>
      {list.length > 1 && (
        <ul className="gallery__thumbs" aria-label="Product images">
          {list.map((img, i) => (
            <li key={img.id || img.path || i}>
              <button type="button" className={i === active ? 'is-active' : ''} aria-label={`Show image ${i + 1}`} aria-current={i === active} onClick={() => setActive(i)}>
                <Img path={img.path} alt="" ratio="1 / 1" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <Lightbox images={list} index={active} onIndex={setActive} onClose={() => setOpen(false)} title={title} />}
    </div>
  );
}

export function ShareButton({ product }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = absoluteUrl(`/product/${product.slug}`);
    const data = { title: `${product.name} · SASRART`, text: `${product.name} by SASRART`, url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch { /* cancelled */ }
  };
  return (
    <button type="button" className="btn btn--ghost btn--icon" onClick={share}>
      <ShareIcon /> <span aria-live="polite">{copied ? 'Link copied' : 'Share'}</span>
    </button>
  );
}

/** The product detail layout. Used on the public page and for the admin "Preview". */
export function ProductView({ product, preview = false }) {
  const { settings } = useSite();
  const enquiry = waLink(settings.whatsapp_number, productEnquiryMessage(product));
  const details = [
    ['Materials', product.materials],
    ['Dimensions', product.dimensions],
    ['Category', product.category?.name],
    ['Availability', STATUS_LABELS[product.status]],
  ].filter(([, v]) => v);
  return (
    <article className="product">
      <div className="product__gallery"><Gallery images={product.images} title={product.name} /></div>
      <div className="product__info">
        <div className="product__sticky">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/collections">Collections</Link>
            {product.category && <> / <Link to={`/collections/${product.category.slug}`}>{product.category.name}</Link></>}
          </nav>
          <div className="product__tags">
            {product.is_demo && <span className="tag tag--demo">Demo product</span>}
            <span className={`tag tag--status-${product.status}`}>{STATUS_LABELS[product.status]}</span>
            {product.is_featured && <span className="tag">Featured</span>}
          </div>
          <h1 className="product__title">{product.name}</h1>
          <Price product={product} className="product__price" />
          <div className="product__actions">
            <a className={`btn btn--wa ${preview ? 'is-disabled' : ''}`} href={enquiry} target="_blank" rel="noopener noreferrer" onClick={preview ? (e) => e.preventDefault() : undefined}>
              <WhatsAppIcon /> {product.status === 'sold_out' ? 'Ask about similar pieces' : 'Enquire on WhatsApp'}
            </a>
            <div className="product__secondary">
              <FavoriteButton id={product.id} name={product.name} withLabel className="btn btn--ghost btn--icon" />
              {!preview && <ShareButton product={product} />}
            </div>
          </div>
          {product.description && (
            <div className="product__desc">{paragraphs(product.description).map((p, i) => <p key={i}>{p}</p>)}</div>
          )}
          {details.length > 0 && (
            <dl className="product__details">
              {details.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
            </dl>
          )}
          <p className="product__note">No online checkout — tap the WhatsApp button and we’ll reply with details.</p>
        </div>
      </div>
    </article>
  );
}
