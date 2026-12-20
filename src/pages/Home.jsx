import { Link } from 'react-router-dom';
import { useSite } from '../context/SiteContext.jsx';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useSeo } from '../lib/seo.js';
import { waLink } from '../lib/whatsapp.js';
import Img from '../components/Img.jsx';
import { Parallax, Reveal } from '../components/Motion.jsx';
import { ProductGrid, ProductCard, SkeletonGrid } from '../components/Product.jsx';
import { ArrowIcon, InstagramIcon, WhatsAppIcon } from '../components/Icons.jsx';
import { instaHandle } from '../components/Layout.jsx';
import { imageUrl } from '../lib/api.js';

function splitHeading(text) {
  // "Art to admire. Jewelry to treasure." → two lines, second in italics
  const parts = String(text || '').split(/(?<=\.)\s+/).filter(Boolean);
  return parts.length ? parts : [text];
}

export function SectionHead({ num, label, title, link }) {
  return (
    <div className="section-head">
      <p className="section-head__label"><span>({num})</span> {label}</p>
      <h2 className="section-head__title">{title}</h2>
      {link && <Link to={link.to} className="link-arrow">{link.label} <ArrowIcon /></Link>}
    </div>
  );
}

export default function Home() {
  const { settings, categories } = useSite();
  const featured = useAsync(() => api.listProducts({ featured: true, limit: 6 }), []);
  const latest = useAsync(() => api.listProducts({ sort: 'newest', limit: 8 }), []);
  const hero = settings.hero_images?.length ? settings.hero_images : [];
  useSeo({
    title: null,
    description: settings.hero_subheading || 'Original art and handmade jewelry by Sahasra Upparapally.',
    image: hero[0] ? imageUrl(hero[0]) : undefined,
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org', '@type': 'Store', name: 'SASRART',
      description: 'Art and handmade jewelry by Sahasra Upparapally', currenciesAccepted: 'INR',
      sameAs: [settings.instagram_url],
    },
  });

  const featuredCats = (settings.featured_category_ids?.length
    ? settings.featured_category_ids.map((id) => categories.find((c) => c.id === id)).filter(Boolean)
    : categories.slice(0, 4));
  const lines = splitHeading(settings.hero_heading);

  return (
    <>
      <section className="hero">
        <div className="hero__text">
          <p className="eyebrow hero__eyebrow">Art & handmade jewelry — by Sahasra Upparapally</p>
          <h1 className="hero__title">
            {lines.map((l, i) => (
              <span key={i} className="hero__line" style={{ '--d': `${i * 120}ms` }}>
                <span>{i % 2 ? <em>{l}</em> : l}</span>
              </span>
            ))}
          </h1>
          {settings.hero_subheading && <p className="hero__sub">{settings.hero_subheading}</p>}
          <div className="hero__ctas">
            <Link to="/collections" className="btn">Explore Collections <ArrowIcon /></Link>
            <Link to="/custom-order" className="btn btn--ghost">Custom Order</Link>
          </div>
        </div>
        <div className={`hero__collage hero__collage--${Math.min(hero.length, 3)}`}>
          {hero.slice(0, 3).map((path, i) => (
            <div key={path + i} className={`hero__img hero__img--${i + 1}`}>
              <Parallax speed={[0, -0.12, 0.08][i]}>
                <Img path={path} alt={`SASRART handmade creation ${i + 1}`} ratio={i === 0 ? '4 / 5' : '3 / 4'} eager={i === 0} sizes="(max-width: 900px) 70vw, 30vw" />
              </Parallax>
            </div>
          ))}
        </div>
        <p className="hero__scroll" aria-hidden="true">Scroll</p>
      </section>

      {categories.length > 0 && (
        <div className="marquee" aria-hidden="true">
          <div className="marquee__track">
            {[0, 1].map((k) => (
              <span key={k}>{categories.map((c) => <span key={c.id + k}>{c.name}<i>✦</i></span>)}</span>
            ))}
          </div>
        </div>
      )}

      {(settings.intro_heading || settings.intro_body) && (
        <section className="intro container">
          <Reveal as="p" className="section-head__label"><span>(00)</span> The studio</Reveal>
          <Reveal as="h2" className="intro__title">{settings.intro_heading}</Reveal>
          <Reveal as="p" className="intro__body" delay={120}>{settings.intro_body}</Reveal>
        </section>
      )}

      <section className="section container">
        <SectionHead num="01" label="Featured" title={<>Featured <em>pieces</em></>} link={{ to: '/collections', label: 'View all' }} />
        {featured.loading ? <SkeletonGrid count={6} /> : featured.data?.length ? (
          <ProductGrid products={featured.data} variant="editorial" />
        ) : <p className="empty">Featured pieces will appear here soon.</p>}
      </section>

      {featuredCats.length > 0 && (
        <section className="section container">
          <SectionHead num="02" label="Collections" title={<>Browse the <em>collections</em></>} link={{ to: '/collections', label: 'All collections' }} />
          <div className="cat-tiles">
            {featuredCats.map((c, i) => (
              <Reveal key={c.id} className={`cat-tile cat-tile--${i % 4}`} delay={i * 80}>
                <Link to={`/collections/${c.slug}`}>
                  <Parallax speed={i % 2 ? -0.05 : 0.05}>
                    <Img path={c.image_path} alt={c.name} ratio={i % 4 === 0 ? '4 / 5' : '1 / 1'} sizes="(max-width: 700px) 100vw, 40vw" />
                  </Parallax>
                  <span className="cat-tile__name"><span className="cat-tile__num">{String(i + 1).padStart(2, '0')}</span>{c.name}<ArrowIcon /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <section className="section container">
        <SectionHead num="03" label="Latest" title={<>Latest <em>creations</em></>} link={{ to: '/collections?sort=newest', label: 'See what’s new' }} />
        {latest.loading ? <SkeletonGrid count={4} /> : latest.data?.length ? (
          <div className="rail" data-lenis-prevent-wheel>
            {latest.data.map((p, i) => <div className="rail__item" key={p.id}><ProductCard product={p} index={i} /></div>)}
          </div>
        ) : <p className="empty">New pieces are on their way.</p>}
      </section>

      <section className="band">
        <div className="band__inner container">
          <Reveal as="p" className="eyebrow">Custom orders</Reveal>
          <Reveal as="h2" className="band__title">Something made <em>just for you.</em></Reveal>
          <Reveal as="p" className="band__body" delay={100}>Tell us what you have in mind — a painting, a pair of earrings, a gift — and your budget. Your request is sent to us on WhatsApp.</Reveal>
          <div className="band__ctas">
            <Link to="/custom-order" className="btn btn--light">Request a custom piece <ArrowIcon /></Link>
            <a href={waLink(settings.whatsapp_number, 'Hi SASRART! I have a question.')} target="_blank" rel="noopener noreferrer" className="btn btn--ghost-light"><WhatsAppIcon /> WhatsApp</a>
          </div>
        </div>
      </section>

      <section className="insta container">
        <Reveal as="p" className="eyebrow">Follow the studio</Reveal>
        <Reveal as="a" className="insta__link" href={settings.instagram_url} target="_blank" rel="noopener noreferrer">
          <InstagramIcon width={42} height={42} /> @{instaHandle(settings.instagram_url)}
        </Reveal>
      </section>
    </>
  );
}
