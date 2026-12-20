import { Link } from 'react-router-dom';
import { useSite } from '../context/SiteContext.jsx';
import { useSeo } from '../lib/seo.js';
import { paragraphs } from '../lib/format.js';
import { imageUrl } from '../lib/api.js';
import Img from '../components/Img.jsx';
import { Parallax, Reveal } from '../components/Motion.jsx';
import { ArrowIcon, InstagramIcon } from '../components/Icons.jsx';
import { instaHandle } from '../components/Layout.jsx';

function steps(text) {
  return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const [title, ...rest] = line.split(/\s+[—–-]\s+/);
    return rest.length ? { title, body: rest.join(' — ') } : { title: '', body: line };
  });
}

export default function About() {
  const { settings } = useSite();
  useSeo({
    title: 'About the Artist',
    description: 'Meet Sahasra Upparapally, the artist behind SASRART — original art and handmade jewelry.',
    image: settings.about_image ? imageUrl(settings.about_image) : undefined,
    path: '/about',
  });
  const process = steps(settings.about_process);
  return (
    <div className="page container">
      <header className="page-head">
        <Reveal as="p" className="eyebrow">About the artist</Reveal>
        <Reveal as="h1" className="page-title page-title--xl">{settings.about_heading || 'Sahasra Upparapally'}</Reveal>
      </header>
      <section className="about">
        {settings.about_image && (
          <div className="about__media"><Parallax speed={-0.06}><Img path={settings.about_image} alt="Sahasra Upparapally — SASRART" ratio="4 / 5" eager /></Parallax></div>
        )}
        <div className="about__body">
          {paragraphs(settings.about_body).map((p, i) => <Reveal as="p" key={i} delay={i * 80}>{p}</Reveal>)}
          <div className="about__links">
            <Link to="/collections" className="link-arrow">See her work <ArrowIcon /></Link>
            <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" className="link-arrow"><InstagramIcon /> @{instaHandle(settings.instagram_url)}</a>
          </div>
        </div>
      </section>
      {process.length > 0 && (
        <section className="section">
          <div className="section-head">
            <p className="section-head__label"><span>(✦)</span> Process</p>
            <h2 className="section-head__title">The creative <em>process</em></h2>
          </div>
          <ol className="process">
            {process.map((s, i) => (
              <Reveal as="li" key={i} delay={i * 100}>
                <span className="process__num">{String(i + 1).padStart(2, '0')}</span>
                {s.title && <h3>{s.title}</h3>}
                <p>{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
