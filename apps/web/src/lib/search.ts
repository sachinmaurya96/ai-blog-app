/** Pagefind excerpts contain <mark>; strip everything else before rendering. */
export function safeExcerpt(html: string): string {
  return html
    .replace(/<(?!\/?mark>)[^>]*>/gi, '')
    .replace(/<mark>/gi, '\uE000')
    .replace(/<\/mark>/gi, '\uE001')
    .replace(/&(?!(?:amp|lt|gt|quot|#39|#x27);)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\uE000/g, '<mark>')
    .replace(/\uE001/g, '</mark>');
}
