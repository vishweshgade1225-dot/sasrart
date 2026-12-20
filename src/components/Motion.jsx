import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import { prefersReducedMotion } from '../lib/hooks.js';

const LenisContext = createContext(null);
export const useLenis = () => useContext(LenisContext);

/** Lenis smooth scrolling for the public site (skipped when reduced motion is preferred). */
export function SmoothScroll({ children }) {
  const [lenis, setLenis] = useState(null);
  const { pathname } = useLocation();

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const l = new Lenis({ duration: 1.1, smoothWheel: true, autoRaf: true });
    setLenis(l);
    return () => { l.destroy(); setLenis(null); };
  }, []);

  useEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
  }, [pathname, lenis]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

const io = typeof window !== 'undefined' && 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 })
  : null;

/** Fades/slides children in once when they scroll into view. */
export function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!io || prefersReducedMotion()) { el.classList.add('is-in'); return undefined; }
    io.observe(el);
    return () => io.unobserve(el);
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={delay ? { '--reveal-delay': `${delay}ms` } : undefined} {...rest}>
      {children}
    </Tag>
  );
}

// One shared rAF loop drives every parallax element.
const parallaxEls = new Set();
let ticking = false;
function updateParallax() {
  ticking = false;
  const vh = window.innerHeight;
  parallaxEls.forEach(({ el, speed }) => {
    const r = el.parentElement.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200) return;
    const offset = (r.top + r.height / 2 - vh / 2) * speed;
    el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
  });
}
function requestUpdate() { if (!ticking) { ticking = true; requestAnimationFrame(updateParallax); } }

/** Subtle vertical parallax on desktop. speed ≈ -0.15 … 0.15 */
export function Parallax({ speed = 0.1, className = '', children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !window.matchMedia('(min-width: 900px)').matches) return undefined;
    const item = { el, speed };
    parallaxEls.add(item);
    if (parallaxEls.size === 1) {
      window.addEventListener('scroll', requestUpdate, { passive: true });
      window.addEventListener('resize', requestUpdate);
    }
    requestUpdate();
    return () => {
      parallaxEls.delete(item);
      el.style.transform = '';
      if (!parallaxEls.size) {
        window.removeEventListener('scroll', requestUpdate);
        window.removeEventListener('resize', requestUpdate);
      }
    };
  }, [speed]);
  return <div ref={ref} className={`parallax ${className}`}>{children}</div>;
}
