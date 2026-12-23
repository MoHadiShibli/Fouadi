"""Source-font glyph semantics for the native tajweed painter.

GSUB ligature inputs take precedence over Unicode names: the IndoPak font
repurposes several presentation-form codepoints. This data only associates
original outlines with characters; tajweed rules still come from the pinned
Quran Foundation annotation.
"""
import unicodedata

from fontTools.agl import toUnicode


def glyph_semantics(font):
    """gid -> logical GSUB input text and whether the glyph is a mark."""
    ligatures = {}
    substitutions = {}
    for lookup in font['GSUB'].table.LookupList.Lookup:
        for subtable in lookup.SubTable:
            tables = [subtable.ExtSubTable] if hasattr(subtable, 'ExtSubTable') else [subtable]
            for sub in tables:
                if hasattr(sub, 'ligatures'):
                    for first, rows in sub.ligatures.items():
                        for row in rows:
                            ligatures.setdefault(row.LigGlyph, []).append([first, *row.Component])
                if hasattr(sub, 'mapping'):
                    for source, target in sub.mapping.items():
                        if isinstance(target, str):
                            substitutions.setdefault(target, []).append(source)
                if hasattr(sub, 'alternates'):
                    for source, targets in sub.alternates.items():
                        for target in targets:
                            substitutions.setdefault(target, []).append(source)
    direct = {}
    for codepoint, name in sorted(font.getBestCmap().items(), reverse=True):
        direct[name] = chr(codepoint)

    def text_of(name, ancestors=()):
        if name in ancestors:
            return ''
        for inputs in ligatures.get(name, []):
            parts = [text_of(part, (*ancestors, name)) for part in inputs]
            if all(parts):
                text = ''.join(parts)
                # The Hafs extended-kaf alternate can be reached both as a
                # plain kaf and as kaf+tatweel. Its sole semantic letter is kaf;
                # the extra carrier is an outline extension, not another input
                # character that has to exist in the target spelling.
                if '\u0640' in text and len(text.replace('\u0640', '')) == 1:
                    return text.replace('\u0640', '')
                return text
        for source in substitutions.get(name, []):
            text = text_of(source, (*ancestors, name))
            if text:
                return text
        text = direct.get(name) or toUnicode(name.split('.')[0])
        return unicodedata.normalize('NFKD', text)

    classes = font['GDEF'].table.GlyphClassDef.classDefs
    return {
        str(index): {'text': text_of(name), 'mark': classes.get(name) == 3}
        for index, name in enumerate(font.getGlyphOrder())
    }
