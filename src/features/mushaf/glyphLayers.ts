// Source-font semantics and original outline parts. Rules remain in the content
// database; these assets only identify the letters/marks a shaped glyph contains.
import hafs from '@/content/mushaf/hafsGlyphLayers.json';
import indopak from '@/content/mushaf/indopakGlyphLayers.json';
import type { GlyphLayers } from '@/quran/mushaf/glyphColors';

export function textGlyphLayers(script: 'hafs' | 'indopak'): GlyphLayers {
  return script === 'hafs' ? hafs : indopak;
}
