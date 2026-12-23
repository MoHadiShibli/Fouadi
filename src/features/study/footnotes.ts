// A source's text with its footnotes moved out (scripts/content/text.ts marks each
// place as ⟦n⟧): the pieces to set, text and footnote marks in order. Pure.

export type FootnotePart = { readonly text: string } | { readonly note: number };

export function footnoteParts(body: string): FootnotePart[] {
  const parts: FootnotePart[] = [];
  let at = 0;
  for (const match of body.matchAll(/⟦(\d+)⟧/g)) {
    if (match.index > at) parts.push({ text: body.slice(at, match.index) });
    parts.push({ note: Number(match[1]) });
    at = match.index + match[0].length;
  }
  if (at < body.length) parts.push({ text: body.slice(at) });
  return parts;
}
