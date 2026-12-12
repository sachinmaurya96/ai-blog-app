/**
 * Renders newsletter previews from the real published-content manifest using
 * the Worker's own templates. Nothing is sent and no provider is contacted.
 *
 *   npm run newsletter:preview                 latest article + this week's digest
 *   npm run newsletter:preview -- --post slug  a specific article
 *   CONTENT_MODE=fixtures npm run newsletter:preview   (fixture previews, labelled)
 *
 * Output: reports/newsletter-preview/{post,digest,confirmation,welcome}.{html,txt} + index.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { parsePublicEnv } from '@promptlab/config';
import { buildReleaseManifest, loadContent, readMediaManifest } from '@promptlab/content';
import {
  confirmationEmail,
  isoWeek,
  postAnnouncement,
  weeklyDigest,
  welcomeEmail,
  type ManifestItem,
  type RenderedEmail,
} from '../apps/newsletter/src/templates.ts';
import { repoRoot } from './lib/util.ts';

const root = repoRoot();
const mode = process.env.CONTENT_MODE === 'fixtures' ? 'fixtures' : 'production';
const env = parsePublicEnv({ ...process.env, NEXT_PUBLIC_CONTENT_MODE: mode });
const index = loadContent({ root, mode });
const media = readMediaManifest(root);
const manifest = buildReleaseManifest(index, {
  siteUrl: env.siteUrl,
  deployEnv: env.deployEnv,
  commit: null,
  redirects: [],
  ogImage: (src) => media.entries[src]?.og.url,
});
const items = manifest.items as ManifestItem[];
const brand = {
  siteName: env.siteName,
  siteOrigin: env.siteUrl,
  postalAddress: process.env.SENDER_POSTAL_ADDRESS || '[SENDER_POSTAL_ADDRESS not set — required before sending]',
};

const outDir = path.join(root, 'reports', 'newsletter-preview');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const written: { name: string; subject: string; preheader: string }[] = [];
function write(name: string, mail: RenderedEmail) {
  fs.writeFileSync(path.join(outDir, `${name}.html`), mail.html);
  fs.writeFileSync(path.join(outDir, `${name}.txt`), `Subject: ${mail.subject}\nPreheader: ${mail.preheader}\n\n${mail.text}`);
  written.push({ name, subject: mail.subject, preheader: mail.preheader });
}

const slugArg = process.argv.indexOf('--post');
const wanted = slugArg > -1 ? process.argv[slugArg + 1] : undefined;
const post = wanted ? items.find((i) => i.slug === wanted) : items[0];
if (wanted && !post) {
  console.error(`No published, indexable resource with slug "${wanted}".`);
  process.exit(1);
}
if (post) write('post', postAnnouncement(brand, post));

const now = Date.now();
const week = items.filter((i) => now - Date.parse(i.publishedAt) <= 7 * 24 * 60 * 60 * 1000);
const digestItems = week.length > 0 ? week : items.slice(0, 3);
if (digestItems.length > 0) write('digest', weeklyDigest(brand, digestItems, isoWeek(new Date(now))));

write('confirmation', confirmationEmail(brand, `${env.siteUrl}/newsletter/confirm/#token=PREVIEW-TOKEN-NOT-VALID`));
write('welcome', welcomeEmail(brand, `${env.siteUrl}/newsletter/unsubscribe/#token=PREVIEW-TOKEN-NOT-VALID`));

const indexFile = {
  generatedAt: new Date().toISOString(),
  mode,
  note:
    mode === 'fixtures'
      ? 'Fixture previews: illustrative content only.'
      : 'Previews of real published content. Sending happens only through the Worker campaign flow or the Resend dashboard.',
  digestUsesFallback: week.length === 0 && digestItems.length > 0,
  emails: written,
};
fs.writeFileSync(path.join(outDir, 'index.json'), `${JSON.stringify(indexFile, null, 2)}\n`);
console.log(`newsletter:preview (${mode}) — ${written.map((w) => w.name).join(', ')} → reports/newsletter-preview/`);
if (!post) console.log('No published articles yet: only confirmation and welcome emails were rendered.');
