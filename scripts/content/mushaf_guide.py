"""The quoted explanations of the Mushaf guide (دليل المصحف): src/content/mushafGuide.json.

Two sources, both quoted word for word (AGENTS.md: religious text is quoted, never written):

- Tafsir Center's tajweed notes on each ayah (`ayah_content_tajweed` in the pinned quran.db,
  CC BY 4.0). Each note is cut from its ayah's text between two anchors, so the words are the
  source's own; only line breaks and runs of spaces become single spaces. The colour rows show
  an example from the same ayah where they can.
- The closing section of the Madinah Mushaf, King Fahd Complex print of 1441 AH (علامات الوقف,
  اصطلاحات الضبط), read from the print's page images on 18 Nov 2026 (archive.org item
  MushafMadinaHafsGreen1441, pages و to ع and ث). There is no digital text of it to check
  against, so these are typed here. The print's vocalisation is left out except tanween, and a
  final ي the print draws without dots is written with them. Where the print gives a symbol or
  an ayah inside the sentence, the quote shows … instead; the guide's example shows it.

Every example is checked against the content database: the words exist, and a colour row's
words carry the rules its colour stands for.

Build: python -I scripts/content/mushaf_guide.py
"""
import json
from pathlib import Path
import re
import sqlite3

ROOT = Path(__file__).resolve().parents[2]
TAFSIR = ROOT / 'tmp/sources/tafsircenter/quran.db'
CONTENT = ROOT / 'assets/quran/content.db'
OUT = ROOT / 'src/content/mushafGuide.json'

# The rule names in the order the content database numbers them (quran/mushaf/tajweed.ts).
RULES = [
    'ham_wasl', 'laam_shamsiyah', 'slnt', 'madda_normal', 'madda_permissible', 'madda_necessary',
    'madda_obligatory_mottasel', 'madda_obligatory_monfasel', 'qalaqah', 'ikhafa',
    'ikhafa_shafawi', 'iqlab', 'idgham_ghunnah', 'idgham_wo_ghunnah', 'idgham_shafawi',
    'idgham_mutajanisayn', 'idgham_mutaqaribayn', 'ghunnah', 'madda_obligatory',
]


def tafsir(surah, ayah, *parts):
    """A note cut from an ayah's tajweed text; each part is (first words, last words)."""
    return {'surah': surah, 'ayah': ayah, 'parts': parts}


def mushaf(page, text):
    """A note typed from the 1441 print's closing section, on the page with this letter."""
    return {'page': page, 'text': text}


def words(surah, ayah, *positions, end=False, mark=None):
    example = {'surah': surah, 'ayah': ayah, 'words': list(positions)}
    if end:
        example['end'] = True
    if mark:
        example['mark'] = mark
    return example


# One row per tajweed colour, in the guide's order (features/mushaf/MushafGuide.tsx): the one
# scheme every print shares, the 1441 print's (quran/mushaf/tajweed.ts). A colour that stands for
# several rules quotes each. Tafkhim has no rule in the annotations: its example marks the letter
# its quote names.
COLOURS = [
    ('maddNecessary', ['madda_necessary'], [words(1, 7, 9)], [
        tafsir(1, 7, ('والألف التي بعد الضاد', '(ست حركات).')),
    ]),
    ('maddObligatory', ['madda_obligatory', 'madda_obligatory_mottasel', 'madda_obligatory_monfasel'],
     [words(2, 5, 1)], [
        tafsir(2, 5, ('في كلمة {…}', 'قصر هذا المد.')),
        tafsir(2, 4, ('{…} في الموضعين', 'أربع أو خمس حركات.')),
    ]),
    ('maddPermissible', ['madda_permissible'], [words(1, 1, 4)], [
        tafsir(1, 1, ('{…} مد عارض', 'أو ستًا.')),
    ]),
    ('maddNormal', ['madda_normal'], [words(12, 108, 2)], [
        tafsir(12, 108, ('{…} في الهاء الأولى', 'ملحق بالمد الطبيعي')),
    ]),
    ('ghunnah', ['ghunnah', 'ikhafa', 'ikhafa_shafawi', 'iqlab', 'idgham_ghunnah', 'idgham_shafawi'],
     [words(2, 259, 62), words(2, 3, 8), words(2, 282, 119, 120), words(2, 5, 3, 4)], [
        tafsir(2, 259, ('وفي {…} غنة في الوصل', 'بمقدار حركتين.')),
        tafsir(1, 7, ('فالشدة غير الغنة', 'النون والميم.')),
        tafsir(2, 3, ('وفي {…} إخفاء حقيقي', 'تصحبه الغنة.')),
        tafsir(8, 25, ('هذا والإخفاء الحقيقي', 'ضع ظالمًا')),
        tafsir(8, 25, ('والإخفاء الشفوي يكون', 'حرف الباء فقط')),
        tafsir(2, 282, ('{…} إقلاب؛', 'وقع بعده باء.')),
        tafsir(2, 5, ('وفي {…} إدغام بغنة.', 'إدغام بغنة.')),
        tafsir(2, 10, ('{…} الميم مع الميم', 'إدغام مثلين صغير.')),
    ]),
    ('qalqalah', ['qalaqah'], [words(85, 12, 2)], [
        tafsir(85, 12, ('في طاء {…}', 'قلقلة'), ('وحروف القلقلة تقلقل', 'وصلًا أيضًا.')),
        tafsir(26, 72, ('وحروف القلقلة خمسة', '(قطب جد).')),
    ]),
    ('tafkhim', [], [words(2, 54, 9, mark='خ')], [
        tafsir(2, 54, ('والخاء من {…}', 'حرف استعلاء.')),
        tafsir(23, 74, ('وحروف التفخيم هي', 'مرقق في نطقه.')),
    ]),
    ('silent', ['ham_wasl', 'laam_shamsiyah', 'slnt', 'idgham_wo_ghunnah', 'idgham_mutajanisayn',
                'idgham_mutaqaribayn'], [words(5, 113, 15), words(2, 5, 4, 5)], [
        tafsir(45, 25, ('{…}: همزة وصل', 'في وصل الكلام')),
        tafsir(5, 113, ('وفى لام {…}', 'الإظهار القمري.')),
        tafsir(48, 23, ('وما وضع عليه دائرة', 'والوقف يتبع الرسم.')),
        tafsir(2, 5, ('وتفرغ النون الساكنة', 'لا يبقى فيه للنون أثر.')),
        tafsir(4, 113, ('وفي تاء {…}', 'إدغام متجانسين صغير.')),
        tafsir(2, 141, ('وكل حرفين خرجا من مخرج واحد', 'كالطاء مع التاء.')),
    ]),
]

# The Mushaf's marks, in three sections. Each example's words are checked to hold the mark.
MARKS = [
    ('stops', [tafsir(2, 5, ('وعلى القارئ أن يتتبع', 'بما يصح به المعنى.'))], [
        ('lazim', 'ۘ', [words(6, 36, 4, 5)], [mushaf('ث', 'علامة الوقف اللازم')]),
        ('qila', 'ۗ', [words(13, 28, 5, 6, 7)], [
            mushaf('ث', 'علامة الوقف الجائز مع كون الوقف أولى'),
        ]),
        ('jaiz', 'ۚ', [words(18, 13, 4, 5, 6)], [
            mushaf('ث', 'علامة الوقف الجائز جوازًا مستوي الطرفين'),
        ]),
        ('sila', 'ۖ', [words(27, 79, 2, 3, 4)], [
            mushaf('ث', 'علامة الوقف الجائز مع كون الوصل أولى'),
        ]),
        ('taanuq', 'ۛ', [words(2, 2, 3, 4, 5, 6)], [
            mushaf('ث', 'علامة تعانق الوقف بحيث إذا وقف على أحد الموضعين لا يصح الوقف على الآخر'),
            tafsir(2, 2, ('إما أن يقف القارئ', 'أو على {…}.')),
        ]),
        ('sakt', 'ۜ', [words(18, 1, 11)], [
            mushaf('س', 'ووضع حرف السين فوق الحرف الأخير في بعض الكلمات يدل على السكت في حال وصله بما بعده سكتة يسيرة من غير تنفس.'),
        ]),
    ]),
    ('dabt', [], [
        ('zero', 'ْ', [words(2, 9, 4)], [
            mushaf('و', 'وضع دائرة خالية الوسط … فوق أحد أحرف العلة الثلاثة المزيدة رسمًا يدل على زيادة ذلك الحرف، فلا ينطق به في الوصل ولا في الوقف'),
        ]),
        ('oval', '۠', [words(7, 12, 9, 10, 11)], [
            mushaf('و', 'ووضع دائرة قائمة مستطيلة خالية الوسط … فوق ألف بعدها متحرك يدل على زيادتها وصلًا لا وقفًا'),
        ]),
        ('sukun', 'ۡ', [words(2, 105, 13, 14)], [
            mushaf('ز', 'ووضع رأس خاء صغيرة بدون نقطة … فوق أي حرف يدل على سكون ذلك الحرف وعلى أنه مظهر بحيث يقرعه اللسان'),
        ]),
        ('bare', None, [words(2, 5, 4, 5), words(2, 25, 10, 11)], [
            mushaf('ز', 'وتعرية الحرف من علامة السكون مع تشديد الحرف التالي تدل على إدغام الأول في الثاني إدغامًا كاملًا بحيث يذهب معه ذات المدغم وصفته، فالتشديد يدل على الإدغام، والتعرية تدل على كماله'),
            mushaf('ح', 'وتعريته مع عدم تشديد التالي تدل على إدغام الأول في الثاني إدغامًا ناقصًا بحيث يذهب معه ذات المدغم مع بقاء صفته … أو تدل على إخفاء الأول عند الثاني، فلا هو مظهر حتى يقرعه اللسان، ولا هو مدغم حتى يقلب من جنس تاليه'),
        ]),
        ('tanween', None, [words(9, 128, 10, 11), words(9, 128, 13, 14)], [
            mushaf('ح', 'وتركيب الحركتين «حركة الحرف والحركة الدالة على التنوين» سواء أكانتا ضمتين، أم فتحتين، أم كسرتين … يدل على إظهار التنوين'),
            mushaf('ح', 'وتتابعهما … مع تشديد التالي يدل على الإدغام الكامل'),
            mushaf('ط', 'وتتابعهما مع عدم تشديد التالي يدل على الإدغام الناقص … أو على الإخفاء'),
            mushaf('ط', 'فتركيب الحركتين بمنزلة وضع السكون على الحرف، وتتابعهما بمنزلة تعريته عنه.'),
        ]),
        ('iqlab', 'ۢ', [words(2, 10, 9, 10)], [
            mushaf('ط', 'ووضع ميم صغيرة … بدل الحركة الثانية من المنون، أو فوق النون الساكنة بدل السكون، مع عدم تشديد الباء التالية يدل على قلب التنوين أو النون الساكنة ميمًا'),
        ]),
        ('small', 'ٰ', [words(2, 2, 1, 2)], [
            mushaf('ط', 'والحروف الصغيرة تدل على أعيان الحروف المتروكة في خط المصاحف العثمانية مع وجوب النطق بها'),
        ]),
        ('silah', 'ۥ', [words(84, 15, 2, 3, 4, 5, 6)], [
            mushaf('ف', 'وإلحاق واو صغيرة بعد هاء ضمير المفرد الغائب إذا كانت مضمومة يدل على صلة هذه الهاء بواو لفظية في حال الوصل.'),
            mushaf('ف', 'وإلحاق ياء صغيرة مردودة إلى خلف بعد هاء الضمير المذكور إذا كانت مكسورة يدل على صلتها بياء لفظية في حال الوصل أيضًا.'),
            mushaf('ف', 'وتكون هذه الصلة بنوعيها من قبيل المد الطبيعي إذا لم يكن بعدها همز فتمد بمقدار حركتين'),
            mushaf('ف', 'وتكون من قبيل المد المنفصل إذا كان بعدها همز، فتوضع عليها علامة المد وتمد بمقدار أربع حركات أو خمس'),
        ]),
        ('madd', 'ٓ', [words(2, 4, 3, 4)], [
            mushaf('ك', 'ووضع هذه العلامة … فوق الحرف يدل على لزوم مده مدًا زائدًا على المد الطبيعي الأصلي … على تفصيل يعلم من فن التجويد.'),
        ]),
        ('wasl', 'ٱ', [words(1, 1, 1, 2)], [
            mushaf('ن', 'ووضع رأس صاد صغيرة … فوق ألف الوصل (وتسمى أيضًا همزة الوصل) يدل على سقوطها وصلًا.'),
        ]),
        ('imala', '۪', [words(11, 41, 6)], [
            mushaf('ل', 'ووضع نقطة كبيرة مطموسة الوسط … تحت الحرف بدلًا من الفتحة يدل على الإمالة وهي المسماة بالإمالة الكبرى'),
            tafsir(11, 41, ('{…} هي الكلمة', 'لحفص في القرآن')),
        ]),
        ('ishmam', '۬', [words(12, 11, 5, 6)], [
            mushaf('م', 'ووضع النقطة المذكورة فوق آخر الميم قبيل النون المشددة من قوله تعالى … يدل على الإشمام، وهو ضم الشفتين كمن يريد النطق بالضمة إشارة إلى أن الحركة المحذوفة ضمة، من غير أن يظهر لذلك أثر في النطق.'),
        ]),
        ('tashil', '۬', [words(41, 44, 9)], [
            mushaf('ن', 'ووضع النقطة السالفة الذكر بدون الحركة مكان الهمزة يدل على تسهيل الهمزة بين بين، وهو هنا النطق بالهمزة بينها وبين الألف.'),
            tafsir(41, 44, ('والهمزة الثانية من', 'غيرها في القرآن')),
        ]),
        ('sinSad', 'ۜ', [words(2, 245, 13, 14)], [
            mushaf('ك', 'ووضع السين فوق الصاد في قوله تعالى: … يدل على قراءتها بالسين لا بالصاد لحفص من طريق الشاطبية.'),
        ]),
    ]),
    ('places', [], [
        ('ayahEnd', None, [words(108, 1, 3, end=True)], [
            mushaf('ن', 'والدائرة المحلاة التي في جوفها رقم تدل بهيئتها على انتهاء الآية، وبرقمها على عدد تلك الآية في السورة … ولا يجوز وضعها قبل الآية ألبتة. فلذلك لا توجد في أوائل السور وتوجد في أواخرها.'),
        ]),
        ('hizb', None, [{'glyph': '۞'}], [
            mushaf('س', 'وتدل هذه العلامة … على بداية الأجزاء والأحزاب وأنصافها وأرباعها.'),
        ]),
        ('sajdah', '۩', [words(32, 15, 15)], [
            mushaf('س', 'ووضع خط أفقي فوق كلمة يدل على موجب السجدة.'),
            mushaf('س', 'ووضع هذه العلامة … بعد كلمة يدل على موضع السجدة'),
        ]),
    ]),
]


def ayah_starts():
    """Each surah's first ordinal, from the app's reference data (one word count per ayah)."""
    reference = json.loads((ROOT / 'src/quran/data/reference.json').read_text(encoding='utf-8'))
    starts, total = {}, 0
    for surah in reference['surahs']:
        starts[surah['surahId']] = total
        total += len(surah['wordCounts'])
    assert total == 6236, total
    return starts


def flat(text):
    return re.sub(r'\s+', ' ', text.replace('<br>', ' ')).strip()


def anchor(words):
    """An anchor's words as a pattern; {…} stands for any quoted ayah, whatever its marks."""
    return re.escape(words).replace(re.escape('{…}'), r'\{[^}]*\}')


def cut(source, ayah_text, first, last):
    start = re.search(anchor(first), ayah_text)
    assert start, f'{source}: «{first}» not found'
    end = re.search(anchor(last), ayah_text[start.start():])
    assert end, f'{source}: «{last}» not found after «{first}»'
    return ayah_text[start.start():start.start() + end.end()]


def resolve(note, quran):
    if 'page' in note:
        return {'text': note['text'], 'page': note['page']}
    surah, ayah = note['surah'], note['ayah']
    row = quran.execute(
        'SELECT tajweed FROM ayah_content_tajweed WHERE surahNo = ? AND ayahNo = ?', (surah, ayah)
    ).fetchone()
    assert row and row[0], f'no tajweed note on {surah}:{ayah}'
    text = flat(row[0])
    pieces = [cut(f'{surah}:{ayah}', text, first, last) for first, last in note['parts']]
    return {'text': ' … '.join(pieces), 'surah': surah, 'ayah': ayah}


def example_words(example, content, starts):
    ordinal = starts[example['surah']] + example['ayah'] - 1
    rows = []
    for position in example['words']:
        row = content.execute(
            'SELECT w.hafs, t.spans FROM word w LEFT JOIN tajweed t ON t.script = ? AND '
            't.ordinal = w.ordinal AND t.position = w.position WHERE w.ordinal = ? AND w.position = ?',
            ('hafs', ordinal, position),
        ).fetchone()
        assert row, f'no word {position} in {example["surah"]}:{example["ayah"]}'
        rows.append((row[0], json.loads(row[1]) if row[1] else []))
    return rows


def main():
    quran = sqlite3.connect(TAFSIR)
    content = sqlite3.connect(CONTENT)
    starts = ayah_starts()

    colours = []
    for key, rules, examples, notes in COLOURS:
        for example in examples:
            found = example_words(example, content, starts)
            if 'mark' in example:
                # The letter the quote names, in the example's only word.
                (text, _), = found
                at = text.index(example['mark'])
                example['mark'] = [[at, at + 1]]
                continue
            rules_found = {RULES[r] for _, spans in found for *_, r in spans}
            assert rules_found & set(rules), f'{key}: {example} carries none of {rules}'
        colours.append({'key': key, 'examples': examples, 'notes': [resolve(n, quran) for n in notes]})

    marks = []
    for section, intro, items in MARKS:
        entries = []
        for key, mark, examples, notes in items:
            for example in examples:
                if 'glyph' in example:
                    continue
                text = ' '.join(word for word, _ in example_words(example, content, starts))
                assert mark is None or mark in text, f'{key}: {example} lacks U+{ord(mark):04X}'
            entries.append({'key': key, 'examples': examples, 'notes': [resolve(n, quran) for n in notes]})
        marks.append({'key': section, 'notes': [resolve(n, quran) for n in intro], 'items': entries})

    OUT.write_text(
        json.dumps({'colours': colours, 'marks': marks}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
        newline='\n',
    )
    print(f'wrote {OUT.relative_to(ROOT)}: {len(colours)} colours, '
          f'{sum(len(s["items"]) for s in marks)} marks')


if __name__ == '__main__':
    main()
