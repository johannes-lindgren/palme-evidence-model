/** A number written as text (14,000 or 14 000 or 0,25), as LaTeX: separators kept together, so 14{,}000 gets no space after the comma. */
export function texNumber(s: string): string {
  return s
    .replace(/−/g, '-')
    .replace(/,/g, '{,}')
    .replace(/[   ]/g, '\\,')
}
