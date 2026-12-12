/**
 * Source of truth for the Outstatic collection files committed under
 * outstatic/. Shapes match outstatic@2.2.5 (dist/client/client.mjs):
 *   collections.json   [{ title, slug, path, parent }]
 *   <col>/schema.json  { title: <slug>, type: "object", properties: { name: { title, description, required, fieldType, dataType, values? } } }
 *   config.json        { publicMediaPath, repoMediaPath, mdExtension }
 * Built-in fields (title, status, author, slug, publishedAt, content) are not
 * listed in schema.json. Run: node scripts/outstatic-collections.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type FieldType = 'String' | 'Text' | 'Number' | 'Select' | 'Tags' | 'Boolean' | 'Date' | 'Image';
const DATA_TYPE: Record<FieldType, string> = {
  String: 'string',
  Text: 'string',
  Number: 'number',
  Select: 'string',
  Tags: 'array',
  Boolean: 'boolean',
  Date: 'date',
  Image: 'image',
};

interface Field {
  title: string;
  fieldType: FieldType;
  description: string;
  required?: boolean;
  values?: { label: string; value: string }[];
}

const CATEGORY_VALUES = [
  { label: 'Photography', value: 'photography' },
  { label: 'Product design', value: 'product-design' },
  { label: 'Graphic design', value: 'graphic-design' },
  { label: '3D & illustration', value: '3d' },
  { label: 'AI skills', value: 'ai-skills' },
];

const articleFields: Record<string, Field> = {
  description: { title: 'Description', fieldType: 'Text', required: true, description: 'One or two sentence summary shown on cards and as the default meta description (aim for 120–160 characters).' },
  category: { title: 'Category', fieldType: 'Select', required: true, values: CATEGORY_VALUES, description: 'Primary category. Must be a published Categories document.' },
  authorSlug: { title: 'Author slug', fieldType: 'String', required: true, description: 'Slug of a published document in the Authors collection, e.g. "editor".' },
  tags: { title: 'Tags', fieldType: 'Tags', description: 'Used for related resources and search. Tag pages are not generated.' },
  coverImage: { title: 'Cover image', fieldType: 'Image', description: 'Original image you have rights to. JPEG, PNG, WebP or AVIF; no SVG.' },
  coverAlt: { title: 'Cover alt text', fieldType: 'String', description: 'Required when a cover image is set. Describe what the image shows.' },
  coverCaption: { title: 'Cover caption', fieldType: 'String', description: 'Optional visible caption, e.g. model, settings and credit.' },
  seoTitle: { title: 'SEO title', fieldType: 'String', description: 'Optional. Overrides the page title in search results (aim for 50–60 characters).' },
  seoDescription: { title: 'SEO description', fieldType: 'Text', description: 'Optional. Overrides the meta description.' },
  canonicalOverride: { title: 'Canonical override', fieldType: 'String', description: 'Leave empty. Only for reviewed syndicated copies: the https URL of the original.' },
  noindex: { title: 'Hide from search engines', fieldType: 'Boolean', description: 'Keeps the page reachable but out of the sitemap, RSS and search engines.' },
  featured: { title: 'Featured', fieldType: 'Boolean', description: 'Candidate for the homepage feature slot (needs a cover image).' },
  primaryKeyword: { title: 'Primary keyword', fieldType: 'String', description: 'The researched query this page answers. Used only by the local SEO report.' },
  secondaryKeywords: { title: 'Secondary keywords', fieldType: 'Tags', description: 'Up to two related phrases. Used only by the local SEO report.' },
  testedModel: { title: 'Tested model', fieldType: 'String', description: 'Model and version the prompts were actually tested with, e.g. "Midjourney v7".' },
  testedAt: { title: 'Tested on', fieldType: 'Date', description: 'Date the prompts were last tested.' },
  updatedAt: { title: 'Updated on', fieldType: 'Date', description: 'Set only when the article was materially revised. Keeps the original publish date.' },
};

export const COLLECTIONS: { title: string; slug: string; fields: Record<string, Field> }[] = [
  { title: 'Posts', slug: 'posts', fields: articleFields },
  {
    title: 'Skills',
    slug: 'skills',
    fields: {
      ...articleFields,
      version: { title: 'Version', fieldType: 'String', required: true, description: 'Semantic version of the download, e.g. 1.0.0.' },
      compatibleTools: { title: 'Compatible tools', fieldType: 'Tags', description: 'Agents or apps the skill was actually tested with.' },
      downloadPath: { title: 'Download path', fieldType: 'String', required: true, description: 'skills-src/<folder> (zipped at build) or an uploaded /media/uploads/<file>.zip or .md.' },
      license: { title: 'License', fieldType: 'String', required: true, description: 'License of the download, e.g. MIT or CC BY 4.0.' },
      installGuide: { title: 'Install guide', fieldType: 'Text', required: true, description: 'Markdown installation steps shown under “Installation”.' },
      changelog: { title: 'Changelog', fieldType: 'Text', description: 'Markdown list of versions and changes.' },
      lastTestedAt: { title: 'Last tested on', fieldType: 'Date', description: 'Date the skill was last installed and tested end to end.' },
    },
  },
  {
    title: 'Categories',
    slug: 'categories',
    fields: {
      description: { title: 'Summary', fieldType: 'Text', required: true, description: 'Unique, useful summary of the category.' },
      order: { title: 'Order', fieldType: 'Number', description: 'Lower numbers are listed first.' },
      coverImage: { title: 'Cover image', fieldType: 'Image', description: 'Optional.' },
      coverAlt: { title: 'Cover alt text', fieldType: 'String', description: 'Required when a cover image is set.' },
    },
  },
  {
    title: 'Authors',
    slug: 'authors',
    fields: {
      description: { title: 'Short bio', fieldType: 'Text', required: true, description: 'One or two truthful sentences. No invented credentials.' },
      role: { title: 'Role', fieldType: 'String', description: 'e.g. "Editor".' },
      expertise: { title: 'Expertise', fieldType: 'Text', description: 'Real, verifiable experience only.' },
      website: { title: 'Website', fieldType: 'String', description: 'https URL.' },
      linkedin: { title: 'LinkedIn', fieldType: 'String', description: 'https URL.' },
      github: { title: 'GitHub', fieldType: 'String', description: 'https URL.' },
      pinterest: { title: 'Pinterest', fieldType: 'String', description: 'https URL.' },
      x: { title: 'X', fieldType: 'String', description: 'https URL.' },
      avatar: { title: 'Avatar', fieldType: 'Image', description: 'Optional portrait.' },
      avatarAlt: { title: 'Avatar alt text', fieldType: 'String', description: 'Required when an avatar is set.' },
    },
  },
  {
    title: 'Pages',
    slug: 'pages',
    fields: {
      description: { title: 'Description', fieldType: 'Text', required: true, description: 'Shown under the title and as the meta description.' },
      updatedAt: { title: 'Updated on', fieldType: 'Date', description: 'Date of the last material change (shown on policy pages).' },
    },
  },
];

export const OUTSTATIC_CONFIG = {
  publicMediaPath: '/media/uploads/',
  repoMediaPath: 'media/uploads/',
  mdExtension: 'md',
};

function schemaJson(slug: string, fields: Record<string, Field>): string {
  const properties = Object.fromEntries(
    Object.entries(fields).map(([name, f]) => [
      name,
      {
        title: f.title,
        description: f.description,
        required: f.required ?? false,
        fieldType: f.fieldType,
        dataType: DATA_TYPE[f.fieldType],
        ...(f.values ? { values: f.values } : {}),
      },
    ]),
  );
  return `${JSON.stringify({ title: slug, type: 'object', properties }, null, 2)}\n`;
}

export function writeOutstaticFiles(root: string): string[] {
  const written: string[] = [];
  const write = (rel: string, data: string) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
    written.push(rel);
  };
  write(
    'outstatic/content/collections.json',
    `${JSON.stringify(
      COLLECTIONS.map((c) => ({ title: c.title, slug: c.slug, path: `outstatic/content/${c.slug}`, parent: null })),
      null,
      2,
    )}\n`,
  );
  for (const c of COLLECTIONS) write(`outstatic/content/${c.slug}/schema.json`, schemaJson(c.slug, c.fields));
  write('outstatic/config.json', `${JSON.stringify(OUTSTATIC_CONFIG, null, 2)}\n`);
  return written;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  for (const f of writeOutstaticFiles(root)) console.log(`wrote ${f}`);
}
