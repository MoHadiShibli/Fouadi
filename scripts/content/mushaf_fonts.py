"""The fonts the Mushaf ships with.

From the pinned sources in tmp/sources/ (scripts/content/fetch-sources.mjs), checked
against scripts/content/sources.lock.json:
- each Madinah print's 604 page fonts (KFGQPC V1 = 1405, V2 = 1421, V4 = 1441),
  WOFF2 decompressed to TTF, which Skia here can read;
- the IndoPak face, each print's surah frame and basmala (ornaments), and the
  surah-header faces.
They go to assets/mushaf/fonts/ (git-ignored); plugins/withMushafFonts.js puts them in
the Android app's own assets, where the app reads them (src/features/mushaf/pageFonts.ts).

Usage: python -I scripts/content/mushaf_fonts.py   (needs fontTools and brotli)
"""
import hashlib
import json
import runpy
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'tmp' / 'sources'
LOCK = ROOT / 'scripts' / 'content' / 'sources.lock.json'
OUT = ROOT / 'assets' / 'mushaf' / 'fonts'
MANIFEST = OUT / 'manifest.json'
# Change when the transformation changes, so a cached TTF cannot hide a fix.
BUILD_VERSION = 2

PAGES = 604
PRINTS = {'qcf-v1': 'v1', 'qcf-v2': 'v2', 'qcf-v4': 'v4'}
# Shipped name: pinned source under tmp/sources/.
SINGLES = {
    'indopak.ttf': 'fonts/indopak/indopak-nastaleeq-waqf-lazim-v4.2.1.ttf',
    'ornaments-v1.ttf': 'fonts/headers/QCF_BSML.ttf',
    'ornaments-v2.ttf': 'fonts/headers/QCF2BSML.ttf',
    'header-print.ttf': 'fonts/headers/QCF_SurahHeader_COLOR-Regular.ttf',
    'header-outline.ttf': 'fonts/headers/surah-name-v2.ttf',
    'header-bold.ttf': 'fonts/headers/surah-name-v4.ttf',
}


def pinned(lock, relative):
    """The bytes of a source file, once they match its pin."""
    expected = lock['files'].get(relative)
    if expected is None:
        sys.exit(f'{relative} is not pinned in sources.lock.json')
    path = SOURCES / relative
    if not path.exists():
        sys.exit(f'Missing {relative}. Run: npm run quran:fetch')
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        sys.exit(f'{relative} differs from its pin: check it, then re-pin')
    return path


def write_if_changed(path, data):
    if path.exists() and path.read_bytes() == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return True


def to_ttf(source):
    """A WOFF2 font as plain TTF bytes."""
    from io import BytesIO
    # Preserve the publisher's timestamps. Otherwise two builds of the same
    # pinned font differ merely because they ran at different times.
    with TTFont(source, recalcTimestamp=False) as font:
        font.flavor = None
        buffer = BytesIO()
        font.save(buffer)
        return buffer.getvalue()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def cached_manifest():
    """A previous successful build's input and output fingerprints, if readable."""
    if MANIFEST.exists():
        try:
            manifest = json.loads(MANIFEST.read_text('utf-8'))
            if isinstance(manifest, dict) and manifest.get('buildVersion') == BUILD_VERSION:
                files = manifest.get('files')
                if isinstance(files, dict):
                    return files
        except (OSError, ValueError):
            pass
    return {}


def prepare(source, target, relative, previous, transform, transform_hash=None):
    """Reuse an output only when both its pinned input and its bytes still match."""
    source_hash = digest(source.read_bytes())
    existing = previous.get(relative)
    if (isinstance(existing, dict) and existing.get('sourceSha256') == source_hash
            and existing.get('transformSha256') == transform_hash and target.exists()):
        output_hash = digest(target.read_bytes())
        if existing.get('sha256') == output_hash:
            return False, existing
    data = transform(source)
    changed = write_if_changed(target, data)
    record = {'sourceSha256': source_hash, 'sha256': digest(data)}
    if transform_hash is not None:
        record['transformSha256'] = transform_hash
    return changed, record


def main():
    lock = json.loads(LOCK.read_text('utf-8'))
    previous = cached_manifest()
    files = {}
    written = 0
    v4_path = Path(__file__).with_name('v4_tajweed_font.py')
    v4 = runpy.run_path(str(v4_path))
    for folder in PRINTS.values():
        for page in range(1, PAGES + 1):
            source = pinned(lock, f'pagefonts/{folder}/p{page}.woff2')
            target = OUT / folder / f'p{page}.ttf'
            relative = target.relative_to(OUT).as_posix()
            transform = v4['clean_font'] if folder == 'v4' else to_ttf
            transform_hash = digest(v4_path.read_bytes()) if folder == 'v4' else None
            changed, files[relative] = prepare(
                source, target, relative, previous, transform, transform_hash)
            written += changed
        print(f'{folder}: {PAGES} page fonts', file=sys.stderr)
    for name, relative in SINGLES.items():
        changed, files[name] = prepare(
            pinned(lock, relative), OUT / name, name, previous, lambda path: path.read_bytes())
        written += changed

    # Some custom IndoPak ligatures contain several letters in one codepoint.
    # Text spans cannot colour their parts; add source-checked outline layers in
    # a second face, selected only when tajweed is on. Isolated Python (-I) does
    # not put this script's directory on sys.path, so load the helper explicitly.
    tajweed = runpy.run_path(str(Path(__file__).with_name('indopak_tajweed_font.py')))
    tajweed['validate_contexts'](
        lambda relative: json.loads(pinned(lock, relative).read_text('utf-8')))
    name = 'indopak-tajweed.ttf'
    source = pinned(lock, SINGLES['indopak.ttf'])
    changed, files[name] = prepare(
        source, OUT / name, name, previous, tajweed['build_font'],
        digest(Path(__file__).with_name('indopak_tajweed_font.py').read_bytes()))
    written += changed

    # Glyph identities and exact parts accompany the original text fonts. They
    # are source-checked and generated together so runtime glyph IDs agree.
    runpy.run_path(str(Path(__file__).with_name('hafs_glyph_parts.py')))['main']()
    indopak_parts = runpy.run_path(str(Path(__file__).with_name('indopak_glyph_layers.py')))
    data = indopak_parts['build']()
    target = indopak_parts['OUTPUT']
    write_if_changed(target, (json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8'))

    write_if_changed(MANIFEST, (json.dumps({
        'buildVersion': BUILD_VERSION,
        'files': files,
    }, indent=2) + '\n').encode('utf-8'))

    size = sum(path.stat().st_size for path in OUT.rglob('*') if path.is_file())
    print(f'{written} files written; assets/mushaf/fonts holds {size / 1e6:.0f} MB', file=sys.stderr)


if __name__ == '__main__':
    main()
