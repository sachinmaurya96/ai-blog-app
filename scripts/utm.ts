/**
 * Prints UTM-tagged links for a published article or skill.
 * Usage: node scripts/utm.ts <slug> [variant]
 */
import { parsePublicEnv } from '@promptlab/config';
import { loadContent } from '@promptlab/content';

const [slug, variant] = process.argv.slice(2);
if (!slug) {
  console.error('Usage: node scripts/utm.ts <slug> [variant]');
  process.exit(1);
}
const env = parsePublicEnv(process.env);
const index = loadContent({ mode: 'production' });
const doc = [...index.posts, ...index.skills].find((d) => d.slug === slug);
if (!doc) {
  console.error(`"${slug}" is not a published article or skill. Promote only live pages.`);
  process.exit(1);
}
const path = doc.collection === 'posts' ? `/blog/${slug}/` : `/skills/${slug}/`;
const channels: [string, string][] = [
  ['pinterest', 'social'],
  ['linkedin', 'social'],
  ['medium', 'referral'],
  ['github', 'referral'],
  ['x', 'social'],
];
for (const [source, medium] of channels) {
  const u = new URL(path, `${env.siteUrl}/`);
  u.searchParams.set('utm_source', source);
  u.searchParams.set('utm_medium', medium);
  u.searchParams.set('utm_campaign', slug);
  if (variant) u.searchParams.set('utm_content', variant);
  console.log(`${source.padEnd(10)} ${u.toString()}`);
}
