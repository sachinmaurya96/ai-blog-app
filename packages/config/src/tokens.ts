/**
 * Design tokens from docs/03-design-system.md. apps/web/src/app/tokens.css
 * mirrors these values; tests/unit/tokens.test.ts keeps the two in sync and
 * checks WCAG contrast for the combinations the UI actually uses.
 */
export const colors = {
  background: '#FAF9F6',
  surface: '#FFFFFF',
  ink: '#202124',
  muted: '#626871',
  accent: '#346859',
  accentHover: '#254D42',
  line: '#E5E3DD',
  error: '#A32929',
  focus: '#2465C5',
} as const;

export const space = [4, 8, 12, 16, 24, 32, 48, 64, 96] as const;

export const layout = {
  maxContent: 1240,
  articleMeasureMin: 680,
  articleMeasureMax: 740,
  rail: 240,
} as const;

/** Text/background pairs used in the UI with their required contrast. */
export const contrastPairs: { fg: keyof typeof colors; bg: keyof typeof colors; min: number; use: string }[] = [
  { fg: 'ink', bg: 'background', min: 4.5, use: 'body text' },
  { fg: 'ink', bg: 'surface', min: 4.5, use: 'card text' },
  { fg: 'muted', bg: 'background', min: 4.5, use: 'secondary text' },
  { fg: 'muted', bg: 'surface', min: 4.5, use: 'secondary text on cards' },
  { fg: 'accent', bg: 'background', min: 4.5, use: 'links' },
  { fg: 'accent', bg: 'surface', min: 4.5, use: 'links on cards' },
  { fg: 'surface', bg: 'accent', min: 4.5, use: 'primary button label' },
  { fg: 'surface', bg: 'accentHover', min: 4.5, use: 'primary button hover label' },
  { fg: 'error', bg: 'background', min: 4.5, use: 'form errors' },
  { fg: 'error', bg: 'surface', min: 4.5, use: 'form errors on cards' },
  { fg: 'focus', bg: 'background', min: 3, use: 'focus ring (non-text UI)' },
  { fg: 'focus', bg: 'surface', min: 3, use: 'focus ring on cards' },
];

function channel(hex: string, offset: number): number {
  const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const h = hex.replace('#', '');
  return 0.2126 * channel(h, 0) + 0.7152 * channel(h, 2) + 0.0722 * channel(h, 4);
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}
