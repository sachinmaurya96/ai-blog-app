/**
 * Generates abstract placeholder images for fixture content. They are not AI
 * results and fixture captions say so. Output: fixtures/media/generated/.
 * Deterministic: the same SVG always produces the same JPEG.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { repoRoot } from './lib/util.ts';

const W = 1200;
const H = 800;

const grain = `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.06 0"/><feBlend in="SourceGraphic" mode="multiply"/></filter>`;

function svg(body: string, defs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${grain}${defs}</defs><g filter="url(#grain)">${body}</g></svg>`;
}

const IMAGES: Record<string, string> = {
  'portrait-window-light.jpg': svg(
    `<rect width="1200" height="800" fill="url(#bg)"/>
     <polygon points="0,0 520,0 900,800 0,800" fill="url(#beam)"/>
     <ellipse cx="640" cy="330" rx="118" ry="150" fill="url(#skin)"/>
     <path d="M440 800 C 470 600, 560 520, 640 520 C 720 520, 810 600, 840 800 Z" fill="#2c2420"/>
     <rect x="70" y="90" width="210" height="300" fill="none" stroke="#f3e3cf" stroke-opacity="0.35" stroke-width="10"/>`,
    `<linearGradient id="bg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#4a3a31"/><stop offset="1" stop-color="#1d1714"/></linearGradient>
     <linearGradient id="beam" x1="0" x2="1"><stop offset="0" stop-color="#f6dcb8" stop-opacity="0.55"/><stop offset="1" stop-color="#f6dcb8" stop-opacity="0"/></linearGradient>
     <radialGradient id="skin" cx="0.35" cy="0.4" r="0.8"><stop offset="0" stop-color="#e9c3a0"/><stop offset="1" stop-color="#7a5642"/></radialGradient>`,
  ),
  'photo-restoration.jpg': svg(
    `<rect width="1200" height="800" fill="#e8e1d4"/>
     <rect x="170" y="110" width="400" height="560" fill="#b89f7e" transform="rotate(-4 370 390)"/>
     <rect x="200" y="140" width="340" height="420" fill="url(#sepia)" transform="rotate(-4 370 390)"/>
     <rect x="640" y="110" width="400" height="560" fill="#fbf8f2" transform="rotate(3 840 390)"/>
     <rect x="670" y="140" width="340" height="420" fill="url(#clean)" transform="rotate(3 840 390)"/>
     <path d="M230 200 L 330 330 L 300 420" stroke="#f3eadb" stroke-width="5" fill="none" transform="rotate(-4 370 390)"/>`,
    `<linearGradient id="sepia" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8d7356"/><stop offset="1" stop-color="#4b3b2a"/></linearGradient>
     <linearGradient id="clean" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8e9aa0"/><stop offset="1" stop-color="#3d4549"/></linearGradient>`,
  ),
  'perfume-glass.jpg': svg(
    `<rect width="1200" height="800" fill="url(#bg)"/>
     <ellipse cx="600" cy="690" rx="250" ry="26" fill="#000" opacity="0.18"/>
     <rect x="470" y="300" width="260" height="390" rx="34" fill="url(#glass)"/>
     <rect x="490" y="440" width="220" height="230" rx="22" fill="#c89b5a" opacity="0.55"/>
     <rect x="555" y="210" width="90" height="100" rx="10" fill="#2a2a2a"/>
     <rect x="500" y="320" width="26" height="340" rx="13" fill="#fff" opacity="0.45"/>`,
    `<linearGradient id="bg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e9e6df"/><stop offset="1" stop-color="#c9c3b6"/></linearGradient>
     <linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="0.5" stop-color="#d9d4c8" stop-opacity="0.45"/><stop offset="1" stop-color="#9c958a" stop-opacity="0.65"/></linearGradient>`,
  ),
  'white-background-product.jpg': svg(
    `<rect width="1200" height="800" fill="#fbfbfa"/>
     <ellipse cx="600" cy="640" rx="230" ry="22" fill="#000" opacity="0.10"/>
     <path d="M420 330 L 600 250 L 780 330 L 780 600 L 600 680 L 420 600 Z" fill="#d7d2c8"/>
     <path d="M420 330 L 600 410 L 780 330 L 600 250 Z" fill="#ece8e0"/>
     <path d="M600 410 L 600 680 L 780 600 L 780 330 Z" fill="#bfb8ab"/>
     <rect x="470" y="440" width="90" height="16" fill="#346859" transform="skewY(24) translate(0 -200)"/>`,
  ),
  'thumbnail-layout.jpg': svg(
    `<rect width="1200" height="800" fill="#f4efe6"/>
     <rect x="60" y="60" width="1080" height="680" rx="24" fill="#202124"/>
     <circle cx="860" cy="400" r="220" fill="#e3b23c"/>
     <rect x="120" y="190" width="520" height="70" rx="8" fill="#faf9f6"/>
     <rect x="120" y="290" width="420" height="70" rx="8" fill="#faf9f6"/>
     <rect x="120" y="420" width="240" height="56" rx="28" fill="#346859"/>
     <rect x="760" y="250" width="200" height="300" rx="100" fill="#3b3125"/>`,
  ),
  'miniature-diorama.jpg': svg(
    `<rect width="1200" height="800" fill="url(#sky)"/>
     <ellipse cx="600" cy="560" rx="420" ry="150" fill="#6f8f5e"/>
     <ellipse cx="600" cy="585" rx="420" ry="150" fill="#4f6a43" opacity="0.4"/>
     <rect x="470" y="380" width="120" height="120" fill="#e9dcc7"/><polygon points="460,380 530,320 600,380" fill="#9b4a35"/>
     <rect x="640" y="420" width="90" height="90" fill="#f1e6d4"/><polygon points="632,420 685,374 738,420" fill="#7c3f2f"/>
     <circle cx="380" cy="470" r="46" fill="#3f5f39"/><rect x="374" y="500" width="12" height="40" fill="#5a4030"/>
     <circle cx="820" cy="480" r="38" fill="#3f5f39"/><rect x="815" y="505" width="10" height="34" fill="#5a4030"/>`,
    `<linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#cfd9d6"/><stop offset="1" stop-color="#f2eee6"/></linearGradient>`,
  ),
  'isometric-light.jpg': svg(
    `<rect width="1200" height="800" fill="#eef3f0"/>
     ${[0, 1, 2]
       .map((i) => {
         const x = 360 + i * 170;
         const y = 300 + (i % 2) * 90;
         return `<path d="M${x} ${y} l120 -60 l120 60 l-120 60 Z" fill="#faf9f6"/><path d="M${x} ${y} l120 60 v140 l-120 -60 Z" fill="#9db8ad"/><path d="M${x + 120} ${y + 60} l120 -60 v140 l-120 60 Z" fill="#346859"/>`;
       })
       .join('')}`,
  ),
  'skill-md-anatomy.jpg': svg(
    `<rect width="1200" height="800" fill="#f3f1eb"/>
     <rect x="330" y="80" width="540" height="640" rx="14" fill="#ffffff" stroke="#e5e3dd" stroke-width="2"/>
     <rect x="380" y="130" width="60" height="14" rx="4" fill="#346859"/>
     <rect x="380" y="160" width="300" height="14" rx="4" fill="#cfd5cf"/>
     <rect x="380" y="190" width="360" height="14" rx="4" fill="#cfd5cf"/>
     <rect x="380" y="220" width="60" height="14" rx="4" fill="#346859"/>
     ${Array.from({ length: 12 }, (_, i) => `<rect x="380" y="${280 + i * 32}" width="${420 - (i % 4) * 70}" height="12" rx="4" fill="#e1ded6"/>`).join('')}`,
  ),
  'skill-product-photo.jpg': svg(
    `<rect width="1200" height="800" fill="#1f2421"/>
     <circle cx="600" cy="400" r="250" fill="url(#spot)"/>
     <rect x="540" y="290" width="120" height="230" rx="20" fill="#d8d2c4"/>
     <rect x="560" y="250" width="80" height="50" rx="8" fill="#346859"/>`,
    `<radialGradient id="spot"><stop offset="0" stop-color="#f1ece2" stop-opacity="0.9"/><stop offset="1" stop-color="#1f2421" stop-opacity="0"/></radialGradient>`,
  ),
  'skill-cinematic.jpg': svg(
    `<rect width="1200" height="800" fill="#101418"/>
     <rect y="0" width="1200" height="90" fill="#000"/><rect y="710" width="1200" height="90" fill="#000"/>
     <rect y="90" width="1200" height="620" fill="url(#dusk)"/>
     <circle cx="820" cy="470" r="70" fill="#f2b469" opacity="0.85"/>
     <path d="M0 610 L 300 520 L 520 580 L 760 500 L 1200 600 L 1200 710 L 0 710 Z" fill="#1c2128"/>`,
    `<linearGradient id="dusk" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#22324a"/><stop offset="1" stop-color="#b86b4b"/></linearGradient>`,
  ),
  'draft-only.jpg': svg(
    `<rect width="1200" height="800" fill="#a32929"/><rect x="200" y="200" width="800" height="400" fill="#faf9f6" opacity="0.2"/>`,
  ),
  'author-fixture.jpg': svg(
    `<rect width="1200" height="800" fill="#cfdcd5"/><circle cx="600" cy="330" r="150" fill="#9db8ad"/><path d="M330 800 C 360 580, 480 500, 600 500 C 720 500, 840 580, 870 800 Z" fill="#346859"/>`,
  ),
};

export async function generateFixtureMedia(root = repoRoot()): Promise<string[]> {
  const out = path.join(root, 'fixtures', 'media', 'generated');
  fs.mkdirSync(out, { recursive: true });
  const written: string[] = [];
  for (const [name, markup] of Object.entries(IMAGES)) {
    const file = path.join(out, name);
    if (fs.existsSync(file)) continue; // deterministic output: generate once per checkout
    await sharp(Buffer.from(markup), { density: 144 })
      .resize(2400, 1600)
      .jpeg({ quality: 82, mozjpeg: true })
      .withMetadata({})
      .toFile(file);
    written.push(path.relative(root, file));
  }
  return written;
}

if (import.meta.main) {
  const files = await generateFixtureMedia();
  console.log(`Generated ${files.length} fixture images in fixtures/media/generated/`);
}
