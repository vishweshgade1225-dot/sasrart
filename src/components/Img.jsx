import { useState } from 'react';
import { imageUrl } from '../lib/api.js';

/**
 * Lazy-loaded image inside a fixed aspect-ratio box (prevents layout shift).
 * Original colours are preserved (no filters).
 */
export default function Img({ path, alt = '', ratio = '4 / 5', className = '', eager = false, sizes, fit = 'cover' }) {
  const [loaded, setLoaded] = useState(false);
  const src = imageUrl(path);
  return (
    <div className={`img ${loaded ? 'is-loaded' : ''} ${className}`} style={{ aspectRatio: ratio }}>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchpriority={eager ? 'high' : undefined}
          decoding="async"
          sizes={sizes}
          style={{ objectFit: fit }}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
        />
      ) : (
        <span className="img__empty">No image yet</span>
      )}
    </div>
  );
}
