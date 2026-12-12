import { parseDocument } from 'yaml';

export interface ParsedFile {
  data: Record<string, unknown>;
  body: string;
}

const FENCE = /^---[ \t]*$/;

/**
 * Splits an Outstatic Markdown file into YAML frontmatter and body.
 *
 * Outstatic 2.x serialises frontmatter with the `yaml` package
 * (lineWidth 0, plain strings) between `---` fences. We parse with the YAML
 * 1.2 core schema, which has no custom tags and leaves timestamps as strings.
 */
export function parseFrontmatter(raw: string): ParsedFile {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  if (!FENCE.test(lines[0] ?? '')) {
    throw new Error('Missing YAML frontmatter: the file must start with a --- line.');
  }
  const end = lines.findIndex((line, i) => i > 0 && FENCE.test(line));
  if (end === -1) throw new Error('Unterminated YAML frontmatter: no closing --- line.');
  const yamlText = lines.slice(1, end).join('\n');
  const doc = parseDocument(yamlText, { schema: 'core', strict: true, uniqueKeys: true, prettyErrors: false });
  // Unknown tags (e.g. !!js/function) and aliases are rejected, not coerced.
  const problems = [...doc.errors, ...doc.warnings].map((e) => e.message);
  if (problems.length > 0) throw new Error(`Invalid YAML frontmatter: ${problems[0]}`);
  let data: unknown;
  try {
    data = doc.toJS({ maxAliasCount: 0 });
  } catch (err) {
    throw new Error(`Invalid YAML frontmatter: ${(err as Error).message}`, { cause: err });
  }
  if (data === null || data === undefined) data = {};
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('YAML frontmatter must be a mapping of field names to values.');
  }
  const body = lines.slice(end + 1).join('\n').replace(/^\n+/, '');
  return { data: data as Record<string, unknown>, body };
}
