/**
 * Email templates. All dynamic values are HTML-escaped; no arbitrary HTML from
 * content is injected. Every email has a plain-text part, the sender's postal
 * address, and (for marketing email) an unsubscribe link. Broadcasts use
 * Resend's {{{RESEND_UNSUBSCRIBE_URL}}} placeholder.
 */

export interface ManifestItem {
  id: string;
  kind: 'post' | 'skill';
  slug: string;
  url: string;
  title: string;
  description: string;
  publishedAt: string;
  category: string;
  image?: string;
}

export interface Brand {
  siteName: string;
  siteOrigin: string;
  postalAddress: string;
}

export interface RenderedEmail {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

export const RESEND_UNSUBSCRIBE = '{{{RESEND_UNSUBSCRIBE_URL}}}';

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function withUtm(url: string, campaign: string, content?: string): string {
  const u = new URL(url);
  u.searchParams.set('utm_source', 'newsletter');
  u.searchParams.set('utm_medium', 'email');
  u.searchParams.set('utm_campaign', campaign);
  if (content) u.searchParams.set('utm_content', content);
  return u.toString();
}

function layout(brand: Brand, preheader: string, body: string, footerLink: { href: string; label: string } | null): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${esc(brand.siteName)}</title></head>
<body style="margin:0;padding:0;background:#faf9f6;color:#202124;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f6;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e5e3dd;border-radius:10px;">
<tr><td style="padding:28px 28px 8px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#202124;">${esc(brand.siteName)}</td></tr>
<tr><td style="padding:8px 28px 28px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;line-height:1.6;color:#202124;">${body}</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td style="padding:16px 28px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:13px;line-height:1.5;color:#626871;">
${esc(brand.siteName)} · ${esc(brand.postalAddress)}<br>
${footerLink ? `<a href="${esc(footerLink.href)}" style="color:#346859;">${esc(footerLink.label)}</a> · ` : ''}<a href="${esc(brand.siteOrigin)}/privacy-policy/" style="color:#346859;">Privacy policy</a>
</td></tr></table>
</td></tr></table></body></html>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#346859;border-radius:999px;">
<a href="${esc(href)}" style="display:inline-block;padding:12px 22px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;">${esc(label)}</a>
</td></tr></table>`;
}

function footerText(brand: Brand, unsubscribe: string | null): string {
  return `\n\n--\n${brand.siteName} · ${brand.postalAddress}\n${unsubscribe ? `Unsubscribe: ${unsubscribe}\n` : ''}Privacy policy: ${brand.siteOrigin}/privacy-policy/\n`;
}

export function confirmationEmail(brand: Brand, confirmUrl: string): RenderedEmail {
  const subject = `Confirm your subscription to ${brand.siteName}`;
  const preheader = 'One click to confirm. Nothing is sent until you do.';
  const html = layout(
    brand,
    preheader,
    `<p>Someone — hopefully you — asked to receive the ${esc(brand.siteName)} newsletter at this address.</p>
<p>Open the link below and press the confirmation button. Nothing else will be sent unless you confirm.</p>
${button(confirmUrl, 'Confirm subscription')}
<p style="font-size:14px;color:#626871;">The link expires in 24 hours. If you did not request this, ignore this email and your address will be deleted.</p>`,
    null,
  );
  const text = `Someone — hopefully you — asked to receive the ${brand.siteName} newsletter at this address.

Confirm here (the page asks you to press a button): ${confirmUrl}

The link expires in 24 hours. If you did not request this, ignore this email and your address will be deleted.${footerText(brand, null)}`;
  return { subject, preheader, html, text };
}

export function welcomeEmail(brand: Brand, unsubscribeUrl: string): RenderedEmail {
  const subject = `You’re subscribed to ${brand.siteName}`;
  const preheader = 'What to expect, and how to leave at any time.';
  const html = layout(
    brand,
    preheader,
    `<p>Thanks for confirming. You will receive a short weekly digest of newly published, tested prompts and skills — only when there is something worth sending.</p>
<p>Every issue has a one-click unsubscribe link.</p>
${button(withUtm(`${brand.siteOrigin}/`, 'welcome'), `Browse ${brand.siteName}`)}`,
    { href: unsubscribeUrl, label: 'Unsubscribe' },
  );
  const text = `Thanks for confirming. You will receive a short weekly digest of newly published, tested prompts and skills — only when there is something worth sending.

Browse the library: ${withUtm(`${brand.siteOrigin}/`, 'welcome')}${footerText(brand, unsubscribeUrl)}`;
  return { subject, preheader, html, text };
}

export function postAnnouncement(brand: Brand, item: ManifestItem): RenderedEmail {
  const campaign = `${item.kind}-${item.slug}`;
  const url = withUtm(item.url, campaign);
  const subject = item.title;
  const preheader = item.description;
  const image = item.image
    ? `<a href="${esc(url)}"><img src="${esc(item.image)}" width="544" alt="" style="display:block;width:100%;max-width:544px;height:auto;border-radius:8px;border:0;margin:8px 0 16px;"></a>`
    : '';
  const html = layout(
    brand,
    preheader,
    `<p style="font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#346859;font-weight:600;margin:0;">New ${item.kind === 'skill' ? 'skill' : 'article'}</p>
<h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:26px;line-height:1.25;margin:8px 0 12px;">${esc(item.title)}</h1>
${image}<p>${esc(item.description)}</p>
${button(url, item.kind === 'skill' ? 'See the skill' : 'Read the article')}`,
    { href: RESEND_UNSUBSCRIBE, label: 'Unsubscribe' },
  );
  const text = `New ${item.kind === 'skill' ? 'skill' : 'article'}: ${item.title}

${item.description}

${url}${footerText(brand, RESEND_UNSUBSCRIBE)}`;
  return { subject, preheader, html, text };
}

export function weeklyDigest(brand: Brand, items: ManifestItem[], weekLabel: string): RenderedEmail {
  const campaign = `digest-${weekLabel}`;
  const subject = `${brand.siteName}: ${items.length} new ${items.length === 1 ? 'resource' : 'resources'} this week`;
  const preheader = items.map((i) => i.title).join(' · ').slice(0, 140);
  const list = items
    .map(
      (i) => `<tr><td style="padding:14px 0;border-top:1px solid #e5e3dd;">
<a href="${esc(withUtm(i.url, campaign, i.slug))}" style="font-family:Georgia,'Times New Roman',serif;font-size:19px;color:#202124;text-decoration:none;">${esc(i.title)}</a>
<div style="font-size:15px;color:#626871;margin-top:4px;">${esc(i.description)}</div></td></tr>`,
    )
    .join('');
  const html = layout(
    brand,
    preheader,
    `<p>Here is what was published this week.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list}</table>`,
    { href: RESEND_UNSUBSCRIBE, label: 'Unsubscribe' },
  );
  const text = `Here is what was published this week.

${items.map((i) => `- ${i.title}\n  ${i.description}\n  ${withUtm(i.url, campaign, i.slug)}`).join('\n\n')}${footerText(brand, RESEND_UNSUBSCRIBE)}`;
  return { subject, preheader, html, text };
}

/** ISO-8601 week label, e.g. 2026-W50. */
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
