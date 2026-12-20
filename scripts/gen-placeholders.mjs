// Generates the monochrome PLACEHOLDER artwork used by demo products.
// Run: node scripts/gen-placeholders.mjs  (outputs to public/placeholders/)
import { mkdirSync, writeFileSync } from 'node:fs';

const out = new URL('../public/placeholders/', import.meta.url);
mkdirSync(out, { recursive: true });

const W = 1200, H = 1500;
const tones = ['#e9e8e5', '#dcdad6', '#d1cfcb', '#e3e1dd', '#cfccc7', '#e6e4e0'];

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const motifs = {
  earrings: (r) => {
    let g = '';
    for (const x of [470, 730]) {
      g += `<circle cx="${x}" cy="520" r="18" fill="none" stroke="#6b6966" stroke-width="5"/>`;
      g += `<line x1="${x}" y1="538" x2="${x}" y2="660" stroke="#6b6966" stroke-width="4"/>`;
      g += `<path d="M${x} 660 C ${x - 90} 780, ${x - 60} 920, ${x} 960 C ${x + 60} 920, ${x + 90} 780, ${x} 660Z" fill="#8f8c88" opacity="${0.55 + r() * 0.3}"/>`;
    }
    return g;
  },
  necklaces: (r) => {
    let g = `<path d="M330 380 C 360 900, 840 900, 870 380" fill="none" stroke="#6b6966" stroke-width="4"/>`;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, x = 330 + 540 * t, y = 380 + 520 * 4 * t * (1 - t) * 0.92;
      g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${10 + r() * 8}" fill="#8f8c88"/>`;
    }
    g += `<path d="M600 860 L 640 940 L 600 1020 L 560 940Z" fill="#5d5b58"/>`;
    return g;
  },
  bracelets: () =>
    [0, 1, 2].map((i) => `<ellipse cx="${520 + i * 80}" cy="${720 + i * 30}" rx="230" ry="150" fill="none" stroke="${['#5d5b58', '#8f8c88', '#a9a6a1'][i]}" stroke-width="${26 - i * 6}"/>`).join(''),
  rings: () =>
    `<circle cx="600" cy="800" r="190" fill="none" stroke="#7a7874" stroke-width="40"/>` +
    `<path d="M540 600 L 600 520 L 660 600 L 600 650Z" fill="#5d5b58"/>`,
  paintings: (r) => {
    let g = `<rect x="260" y="300" width="680" height="880" fill="#f4f3f1" stroke="#5d5b58" stroke-width="14"/>`;
    for (let i = 0; i < 7; i++) {
      g += `<path d="M${300 + r() * 200} ${380 + i * 110} C ${500 + r() * 120} ${330 + i * 110}, ${640 + r() * 100} ${460 + i * 110}, ${900 - r() * 120} ${400 + i * 110}" stroke="${['#7a7874', '#a9a6a1', '#5d5b58'][i % 3]}" stroke-width="${18 + r() * 30}" fill="none" stroke-linecap="round" opacity=".8"/>`;
    }
    return g;
  },
  artwork: (r) => {
    let g = '';
    for (let i = 0; i < 9; i++) g += `<circle cx="${300 + r() * 600}" cy="${380 + r() * 760}" r="${40 + r() * 150}" fill="${['#8f8c88', '#a9a6a1', '#6b6966'][i % 3]}" opacity="${0.25 + r() * 0.5}"/>`;
    return g;
  },
  gifts: () =>
    `<rect x="380" y="640" width="440" height="400" fill="#a9a6a1"/><rect x="350" y="560" width="500" height="100" fill="#8f8c88"/>` +
    `<rect x="580" y="560" width="40" height="480" fill="#5d5b58"/>` +
    `<path d="M600 560 C 520 440, 430 500, 600 560 C 770 500, 680 440, 600 560Z" fill="none" stroke="#5d5b58" stroke-width="16"/>`,
  custom: () =>
    `<path d="M380 1060 L 820 420" stroke="#5d5b58" stroke-width="28" stroke-linecap="round"/>` +
    `<path d="M820 420 L 860 360" stroke="#a9a6a1" stroke-width="28" stroke-linecap="round"/>` +
    `<path d="M330 1100 C 500 980, 640 1150, 880 1020" stroke="#8f8c88" stroke-width="10" fill="none" stroke-dasharray="4 18" stroke-linecap="round"/>`,
};

function svg(motif, variant, w = W, h = H) {
  const r = rand(motif.length * 97 + variant * 131 + 7);
  const bg = tones[(variant + motif.length) % tones.length];
  const scale = Math.min(w / W, h / H);
  const tx = (w - W * scale) / 2, ty = (h - H * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="${w}" height="${h}" fill="${bg}"/>
<g transform="translate(${tx} ${ty}) scale(${scale})">${motifs[motif](r)}</g>
<g font-family="Helvetica, Arial, sans-serif" fill="#55534f" letter-spacing="6">
<text x="${w / 2}" y="${h - 70}" font-size="${Math.round(26 * Math.max(scale, 0.8))}" text-anchor="middle">PLACEHOLDER IMAGE</text>
</g></svg>`;
}

const files = [];
for (const m of Object.keys(motifs)) {
  for (let v = 1; v <= 3; v++) {
    const name = `${m}-${v}.svg`;
    writeFileSync(new URL(name, out), svg(m, v));
    files.push(name);
  }
}
// Hero / about images
writeFileSync(new URL('hero-1.svg', out), svg('paintings', 4, 1200, 1500));
writeFileSync(new URL('hero-2.svg', out), svg('earrings', 5, 1200, 1500));
writeFileSync(new URL('hero-3.svg', out), svg('necklaces', 6, 1200, 1500));
writeFileSync(new URL('about.svg', out), svg('custom', 4, 1200, 1500));
console.log(`Wrote ${files.length + 4} placeholder images`);
