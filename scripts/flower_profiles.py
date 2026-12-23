"""How each flower grows on the heart, shared by scripts/build-flower-atlas.py (how large to keep
each piece) and scripts/build-flower-crown.py (how to compose the crown).

  size     how large its pieces are on the heart, against the jasmine's
  upper    how far down the heart's edge it may grow from, as a share of the heart's height
  lean     how much it leans away from the middle at the heart's sides, in radians
  tilt     the most it may turn from upright, in degrees
  rise     how far its weight must sit above where it grows from, as a share of its reach
  overlap  how much of it may lie over pieces already there
  showing  how much of it must show beside the heart
  bloom_least  (optional) the least share of bloom a spray must have to be used
  leaf_tone    (optional) how light its leaves are kept, against as painted: below 1, quieter
  sprigs       (optional) which sprigs fill between its sprays (buds, leaves; both if not said)
  fill         (optional) False: no last pass of smaller sprigs into the gaps
  favour       (optional) sheet -> weight: a sheet's pieces chosen that much more readily (the
               anemone's sheet of other colours, so the red does not crowd them out)
  order    how the crown grows with what is held: 'spread' (wherever it is barest), 'centre' (from
           the top centre outward) or 'cascade' (from the top, then down the sides). All spread: a
           crown only partly grown should already span the heart's top with no big gaps.

The rose is the biggest and spreads along the whole top, not only its centre; the almond is bigger
than the jasmine; the bougainvillea and the anemone come no further down the heart than it does.
"""

PROFILES = {
    # A climber: sprays along the top, leaning out, spreading evenly as it grows.
    'jasmine': dict(size=1.0, upper=0.45, lean=0.5, tilt=55, rise=0.35, overlap=0.08,
                    showing=0.6, order='spread'),
    # A bush: the largest blooms, upright, all along the top.
    'rose': dict(size=2.0, upper=0.45, lean=0.6, tilt=50, rise=0.4, overlap=0.06,
                 showing=0.6, order='spread', bloom_least=0.54, leaf_tone=0.72, favour={2: 1.3},
                 sprigs=('buds',), fill=False),
    # A spring meadow: smaller flowers on stems nearly straight up.
    'anemone': dict(size=0.85, upper=0.45, lean=0.4, tilt=30, rise=0.45, overlap=0.12,
                    showing=0.55, order='spread', favour={2: 2.0}),
    # A tree: long branches reaching far out, kept to the very top.
    'almond': dict(size=1.4, upper=0.36, lean=0.85, tilt=70, rise=0.2, overlap=0.05,
                   showing=0.6, order='spread'),
    # The Damascene bouquet: shaped as the jasmine, each piece the size of its own flower. Along the
    # heart's top, runs of jasmine (`mix['jasmine']`, heart units) alternate with the others in
    # turn, one to three sprays of a kind (`mix['others']`: lengths and their chances).
    'bouquet': dict(size=1.0, upper=0.45, lean=0.5, tilt=55, rise=0.35, overlap=0.08,
                    showing=0.6, order='spread', largest=1.15,
                    mix={'jasmine': (140, 240), 'others': ((70, 130, 180), (0.4, 0.4, 0.2)),
                         'flowers': ('rose', 'almond', 'rose', 'anemone', 'rose', 'bougainvillea')}),
    # A climber over walls, here kept to the top as the jasmine is.
    'bougainvillea': dict(size=1.05, upper=0.45, lean=0.5, tilt=55, rise=0.25, overlap=0.1,
                          showing=0.55, order='spread'),
}

# Each flower's sheets (in tmp/art, not in the repository), in a fixed order: a piece is named by
# its sheet's place here and its own (sheet.piece), and the crowns' designs name pieces so, so new
# sheets only ever go at the end. ROLE and SIZE as scripts/build-flower-atlas.py takes them.
SHEETS = {
    'jasmine': ['tmp/art/sheet-a.png', 'tmp/art/sheet-b.png'],
    'rose': ['tmp/art/rose/a.png:flowering', 'tmp/art/rose/d.png:buds', 'tmp/art/rose/c.png:flowering::0.45',
             'tmp/art/rose/b.png:buds'],
    'anemone': ['tmp/art/anemone/a.png:flowering', 'tmp/art/anemone/d.png:buds',
                'tmp/art/anemone/c.png:flowering', 'tmp/art/anemone/b.png:buds'],
    'almond': ['tmp/art/almond/a.png:flowering', 'tmp/art/almond/d.png:buds', 'tmp/art/almond/b.png:buds'],
    'bougainvillea': ['tmp/art/bougainvillea/a.png:flowering', 'tmp/art/bougainvillea/d.png:buds',
                      'tmp/art/bougainvillea/b.png:buds'],
}
MIXED = ('jasmine', 'rose', 'anemone', 'almond', 'bougainvillea')  # the bouquet's, in this order

# Pieces redrawn larger, as they looked soft at the size they are placed at: (flower, 'sheet.piece')
# -> (the redrawn sheet, which piece on it, counting from the left). Each keeps the old piece's
# place in the crowns and its colours (scripts/build-flower-atlas.py).
REDRAWS = {
    ('rose', '0.3'): ('tmp/art/redraw/rose-a.png', 0),
    ('rose', '0.2'): ('tmp/art/redraw/rose-a.png', 1),
    ('jasmine', '0.8'): ('tmp/art/redraw/jasmine-buds.png', 0),
    ('jasmine', '1.6'): ('tmp/art/redraw/jasmine-buds.png', 1),
    ('jasmine', '1.3'): ('tmp/art/redraw/jasmine-top.png', 0),
    ('jasmine', '1.7'): ('tmp/art/redraw/jasmine-top.png', 1),
    ('jasmine', '0.3'): ('tmp/art/redraw/jasmine-top.png', 2),
    ('jasmine', '1.23'): ('tmp/art/redraw/jasmine-bottom.png', 0),
    ('jasmine', '1.2'): ('tmp/art/redraw/jasmine-bottom.png', 1),
    # The second round: the rest of the old jasmine, and the old roses still soft.
    ('rose', '0.5'): ('tmp/art/redraw/rose-a-2.png', 0),
    ('rose', '0.1'): ('tmp/art/redraw/rose-a-2.png', 1),
    ('jasmine', '1.4'): ('tmp/art/redraw/jasmine-wide.png', 0),
    ('jasmine', '1.1'): ('tmp/art/redraw/jasmine-wide.png', 1),
    ('jasmine', '1.21'): ('tmp/art/redraw/jasmine-buds-2.png', 0),
    ('jasmine', '1.20'): ('tmp/art/redraw/jasmine-buds-2.png', 1),
    ('jasmine', '1.8'): ('tmp/art/redraw/jasmine-buds-2.png', 2),
    ('jasmine', '1.5'): ('tmp/art/redraw/jasmine-flowers.png', 0),
    ('jasmine', '0.5'): ('tmp/art/redraw/jasmine-flowers.png', 1),
    ('jasmine', '0.0'): ('tmp/art/redraw/jasmine-flowers.png', 2),
    ('jasmine', '0.21'): ('tmp/art/redraw/jasmine-buds-1.png', 0),
    ('jasmine', '0.20'): ('tmp/art/redraw/jasmine-buds-1.png', 1),
    ('jasmine', '1.22'): ('tmp/art/redraw/jasmine-buds-1.png', 2),
}


def sheets_of(style):
    """A style's sheets as the atlas builder takes them: a bouquet's, each named with its flower."""
    if style != 'bouquet':
        return list(SHEETS[style])
    out = []
    for flower in MIXED:
        for sheet in SHEETS[flower]:
            path, role, _, size = (sheet.split(':') + ['', '', ''])[:4]
            out.append(':'.join([path, role, flower] + ([size] if size else [])))
    return out


# How far each kind reaches on the heart, in heart units, for a flower of size 1.
REACH = {'spray': 180, 'buds': 118, 'leaves': 128, 'flower': 40}


def profile(name):
    return PROFILES.get(name, PROFILES['jasmine'])


def reach(name, kind, flower=None):
    """How far a piece of `kind` reaches in `name`'s crown; in a bouquet, a piece of `flower` keeps
    its own flower's size up to the bouquet's `largest`, so the larger flowers fit among the jasmine."""
    own = profile(flower or name)['size']
    return round(REACH[kind] * min(own, profile(name).get('largest', own)))
