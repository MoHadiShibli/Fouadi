// The app's icons, drawn to one recipe: a 24-unit grid, a 1.8 stroke, round ends, fills only
// where a part is solid. Drawn here rather than taken from an icon font so they share the
// weight of the type and never fall back to another font. Mirrored in Arabic only where
// direction is part of the meaning (none of these: a clock runs one way).
// Settings is a plain gear (the look's star made into a gear did not read as settings); the wird's
// ring of inlaid pieces is Home, the open Mushaf its own tab, a sprouting stem Progress, and each
// settings row has one. Where the font itself says it best (numerals; the Mushaf's own marks for
// tajweed), the icon is a glyph, not a drawing.

import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { HEART_OUTLINE } from './heartOutline';
import { useTheme } from './theme';
import { fonts } from './tokens';

export type IconName =
  | 'settings'
  | 'history'
  | 'insights'
  | 'heart'
  | 'portion'
  | 'mushaf'
  | 'rahl'
  | 'index'
  | 'hide'
  | 'similar'
  | 'bookmark'
  | 'copy'
  | 'share'
  | 'plus'
  | 'external'
  | 'check'
  | 'rise'
  | 'fall'
  | 'cross'
  | 'zoomOut'
  | 'intention'
  | 'search'
  | 'display'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'wirdPlan'
  | 'cycle'
  | 'bell'
  | 'download'
  | 'appearance'
  | 'calendar'
  | 'globe'
  | 'vibration'
  | 'shield'
  | 'covenant'
  | 'gauge'
  | 'sources'
  | 'mail'
  | 'translation'
  | 'tafsir'
  | 'books'
  | 'info'
  | 'play'
  | 'pause'
  | 'stepBack'
  | 'stepNext'
  | 'stop'
  | 'numerals'
  | 'tajweed'
  | 'script'
  | 'textSize'
  | 'transliteration'
  | 'flower'
  | 'sort';

/** One stroke of an icon, or a part that is solid (`fill`), or drawn finer (`width`). */
type Stroke = string | { readonly d: string; readonly fill?: true; readonly width?: number };

const OPEN_BOOK = [
  'M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5',
  'M12 6.5C14 5 17 4.6 20 5v13c-3-.4-6 0-8 1.5',
  'M12 6.5v13',
];

/** A circle as a path, so it can be filled like any other part. */
const dot = (cx: number, cy: number, r: number) =>
  `M${cx + r} ${cy}a${r} ${r} 0 1 1-${2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0`;

const PATHS: Record<IconName, readonly Stroke[]> = {
  settings: [], // drawn by SettingsGear
  portion: [], // drawn by WirdRing
  numerals: [], // glyphs, below
  tajweed: [],
  script: [],
  textSize: [],
  transliteration: [],
  // A clock with a counter-clockwise arrow: what came before.
  history: ['M3.5 12a8.5 8.5 0 1 0 2.5-6', 'M3.5 4.5v4h4', 'M12 8v4.5l3 2'],
  // A stem sprouting from the ground, two leaves and a tendril: growth, for Progress.
  insights: [
    'M5 20.4h14',
    'M12 20.4V12.6C12 9.4 14 7.4 17 7.2',
    'M17 7.2C17.6 9.4 16.4 11.2 14.2 11.6',
    { d: 'M12 15.6C9.2 15.8 7 14.3 6.4 11.6C9.2 11.4 11.4 12.8 12 15.6Z', fill: true },
    { d: 'M12 11.4C10.8 9.4 11.2 7.2 12.9 5.6C14.1 7.6 13.7 9.8 12 11.4Z', fill: true },
  ],
  // The heart's own outline, with its vessels: the shape the Heart tab draws (scripts/build-heart-icon.mjs).
  heart: [HEART_OUTLINE],
  // An open book: the Mushaf.
  mushaf: OPEN_BOOK,
  // The Mushaf open on its stand (رحل): its settings.
  rahl: [
    'M12 6.6C9.7 5 6.8 4.6 4 5.3V13.7C6.8 13 9.7 13.4 12 15',
    'M12 6.6C14.3 5 17.2 4.6 20 5.3V13.7C17.2 13 14.3 13.4 12 15',
    'M12 6.6V15',
    'M8 13.8l8.6 6',
    'M16 13.8l-8.6 6',
  ],
  // A list with its bullets: the فهرس, and the tajweed guide's list of rules.
  index: ['M9.5 7h10', 'M9.5 12h10', 'M9.5 17h10', 'M5 7h.01', 'M5 12h.01', 'M5 17h.01'],
  // Two pages, one over the other: المتشابهات, ayat alike.
  similar: [
    'M9 3.5h9.5A1.5 1.5 0 0 1 20 5v11',
    'M5.5 7h9A1.5 1.5 0 0 1 16 8.5v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 19.5v-11A1.5 1.5 0 0 1 5.5 7Z',
    'M7 11h6',
    'M7 14h6',
    'M7 17h4',
  ],
  // An eye closed: the page's words hidden for reciting.
  hide: [
    'M3 10c2.4 3 5.4 4.5 9 4.5s6.6-1.5 9-4.5',
    'M6.5 13.2 5 15.5',
    'M12 14.5V17',
    'M17.5 13.2l1.5 2.3',
  ],
  // A ribbon: a bookmarked ayah.
  bookmark: ['M7 4h10v16l-5-3.6L7 20Z'],
  // Two sheets, one behind the other: copy.
  copy: ['M9 9h10v11H9Z', 'M15 9V4H5v11h4'],
  // An arrow leaving a tray: share.
  share: ['M12 4v11', 'M7.5 8.5 12 4l4.5 4.5', 'M5 13v7h14v-7'],
  plus: ['M12 5v14', 'M5 12h14'],
  // Arrows: what raises a number, and what lowers it.
  rise: ['M12 19V5.5', 'M6.5 11 12 5.5l5.5 5.5'],
  fall: ['M12 5v13.5', 'M6.5 13l5.5 5.5 5.5-5.5'],
  // A tick and a cross: an answer that was right, or not.
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  cross: ['M6.5 6.5l11 11', 'M17.5 6.5l-11 11'],
  // An arrow leaving a box: the row opens a page outside the app.
  external: ['M14 4h6v6', 'M20 4l-8.5 8.5', 'M18 13.5V20H4V6h6.5'],
  zoomOut: ['M15.5 15.5 20 20', 'M7.5 10.5h6'],
  // A lens: search (the Mushaf's bar opens the fihris with it).
  search: ['M15.5 15.5 20 20'],
  // Three sliders: how the page is shown (the Mushaf's display panel).
  display: ['M4 7h10', 'M18 7h2', 'M4 17h2', 'M10 17h10', 'M4 12h4', 'M12 12h8'],
  // Chevrons: move up or down in an order; open or fold a group.
  up: ['M6 15l6-6 6 6'],
  down: ['M6 9l6 6 6-6'],
  // Never mirrored: the word card's next word lies to the left in both languages, as in the text.
  left: ['M15 6l-6 6 6 6'],
  right: ['M9 6l6 6-6 6'],
  // An eight-point star: intention, the تعاهد page.
  intention: [
    'M12 3l2.6 3.4 4.2-.2-.2 4.2L22 12l-3.4 2.6.2 4.2-4.2-.2L12 22l-2.6-3.4-4.2.2.2-4.2L2 12l3.4-2.6-.2-4.2 4.2.2Z',
  ],
  // A Mushaf with its ribbon: the wird plan.
  wirdPlan: [...OPEN_BOOK, { d: 'M14.5 5.6V13l1.6-1.3 1.6 1.3V5.2', width: 1.5 }],
  // One arrow coming round: the review cycle.
  cycle: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M18.4 3.6v3.5h-3.5'],
  // A bell: reminders.
  bell: [
    'M6.2 16.8V11a5.8 5.8 0 0 1 11.6 0v5.8l1.4 1.6H4.8Z',
    'M10.2 20.6a1.9 1.9 0 0 0 3.6 0',
    'M12 3.3v1.9',
  ],
  // An arrow into a tray: downloads.
  download: ['M12 4v11', 'M7.5 10.5 12 15l4.5-4.5', 'M5 15v4.5h14V15'],
  // The look's star, half light and half dark: appearance.
  appearance: [
    'M12 2.6L14.75 5.35L18.65 5.35L18.65 9.25L21.4 12L18.65 14.75L18.65 18.65L14.75 18.65L12 21.4L9.25 18.65L5.35 18.65L5.35 14.75L2.6 12L5.35 9.25L5.35 5.35L9.25 5.35Z',
    {
      d: 'M12 21.4L9.25 18.65L5.35 18.65L5.35 14.75L2.6 12L5.35 9.25L5.35 5.35L9.25 5.35L12 2.6Z',
      fill: true,
    },
  ],
  // A calendar page with a crescent: the calendar dates are read in.
  calendar: [
    'M5.5 5.5h13a1.5 1.5 0 0 1 1.5 1.5v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5Z',
    'M8 3.5v4',
    'M16 3.5v4',
    'M4 10h16',
    { d: 'M11.53 11.85A3.2 3.2 0 1 0 14.47 16.25A2.65 2.65 0 0 1 11.53 11.85Z', width: 1.5 },
  ],
  // A globe: the app's language.
  globe: [
    dot(12, 12, 8.5),
    'M3.5 12h17',
    'M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.3-3.5-8.5S9.6 5.9 12 3.5Z',
  ],
  // A phone shaking: vibration.
  vibration: [
    'M9 3.5h6a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 19V5A1.5 1.5 0 0 1 9 3.5Z',
    'M4.5 8.5v7',
    'M2 10.2v3.6',
    'M19.5 8.5v7',
    'M22 10.2v3.6',
  ],
  // A shield with a tick: the backup that keeps the log safe.
  shield: ['M12 3.2 19 6v5.6c0 4.4-3 7.8-7 9.2-4-1.4-7-4.8-7-9.2V6Z', 'M8.8 12.2l2.2 2.2 4.2-4.4'],
  // A covenant with its seal: renewing the pledge.
  covenant: [
    'M7 4h11.5a2 2 0 0 1 0 4H17v10.5a2 2 0 0 1-2 2H6.5a2 2 0 0 1 0-4H7Z',
    'M7 4a2 2 0 0 0-2 2v10.5',
    'M10 9h4',
    'M10 12h4',
    { d: dot(13, 16.5, 1.8), fill: true },
  ],
  // A gauge: what the strength of a passage means.
  gauge: [
    'M4 16a8 8 0 1 1 16 0',
    'M12 16l3.6-4.6',
    { d: dot(12, 16, 1.3), fill: true },
    'M4 19.5h16',
  ],
  // An open scroll: sources.
  sources: [
    'M6 4.5h11a2 2 0 0 1 2 2V18',
    'M6 4.5a2 2 0 0 0-2 2v1.5h4V6.5a2 2 0 0 0-2-2Z',
    'M8 8v10.5a2 2 0 0 0 2 2h9.5a2 2 0 0 0 2-2V18H12v.5a2 2 0 0 1-4 0',
    'M11 9h5',
    'M11 12h5',
    'M11 15h3',
  ],
  // An envelope: feedback, sent by email.
  mail: [
    'M5 5.5h14A1.5 1.5 0 0 1 20.5 7v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17V7A1.5 1.5 0 0 1 5 5.5Z',
    'M4.2 7.2 12 13l7.8-5.8',
  ],
  // Two speech bubbles: a translation.
  translation: [
    'M4 5.5h10a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H8.5L5.5 16.5V14H4A1.5 1.5 0 0 1 2.5 12.5V7A1.5 1.5 0 0 1 4 5.5Z',
    'M18 9.5h2a1.5 1.5 0 0 1 1.5 1.5v5.5A1.5 1.5 0 0 1 20 18h-1.5v2.5l-3-2.5H11a1.5 1.5 0 0 1-1.5-1.5V16',
  ],
  // An open book under a lens: tafsir.
  tafsir: [
    'M12 7C10 5.5 7 5.1 4 5.5v11c3-.4 6 0 8 1.5',
    'M12 7c2-1.5 5-1.9 8-1.5v6',
    'M12 7v11',
    dot(17, 15.5, 2.8),
    'M19 17.5l2 2',
  ],
  // An «i» in a circle: what a figure means, opened from a panel's corner.
  info: [dot(12, 12, 8.5), 'M12 11v5.5', { d: dot(12, 7.8, 0.6), fill: true }],
  // The player's: play, pause, the step before and after (a bar and a triangle), stop.
  play: [{ d: 'M8 5.5v13l10.5-6.5Z', fill: true }],
  pause: [
    { d: 'M7 5h3.6v14H7Z', fill: true },
    { d: 'M13.4 5H17v14h-3.4Z', fill: true },
  ],
  stepBack: ['M6.5 6v12', { d: 'M18 6v12l-9-6Z', fill: true }],
  stepNext: ['M17.5 6v12', { d: 'M6 6v12l9-6Z', fill: true }],
  stop: [{ d: 'M7 7h10v10H7Z', fill: true }],
  // Books on a shelf: the printed Mushaf chosen.
  books: ['M5 4.5h3v15H5Z', 'M9.5 4.5h3v15h-3Z', 'M14.6 5.8l2.9-.8 3.8 14-2.9.8Z', 'M3.5 19.5h17'],
  sort: ['M8.5 19V5', 'M5 8.5 8.5 5 12 8.5', 'M15.5 5v14', 'M12 15.5l3.5 3.5 3.5-3.5'],
  // A jasmine flower, five pointed petals round its heart: the heart's crowns.
  flower: [
    'M12 9.7C9.3 8.3 9.5 4.8 12 3C14.5 4.8 14.7 8.3 12 9.7Z',
    'M14.19 11.29C14.68 8.29 18.08 7.4 20.56 9.22C19.62 12.15 16.35 13.42 14.19 11.29Z',
    'M13.35 13.86C16.36 13.41 18.25 16.36 17.29 19.28C14.21 19.29 11.99 16.58 13.35 13.86Z',
    'M10.65 13.86C12.01 16.58 9.79 19.29 6.71 19.28C5.75 16.36 7.64 13.41 10.65 13.86Z',
    'M9.81 11.29C7.65 13.42 4.38 12.15 3.44 9.22C5.92 7.4 9.32 8.29 9.81 11.29Z',
    { d: dot(12, 12, 1.1), fill: true },
  ],
};

interface Glyphs {
  /**
   * Glyphs side by side on one baseline, each at a share of the icon's size; `line` gives a run
   * its line's height in ems when the default would cut its ink off.
   */
  readonly runs: readonly { text: string; font: string; scale: number; line?: number }[];
  /** Moves the glyphs down by this share of the icon's size, to centre their ink. */
  readonly nudge?: number;
  /** Drawn behind the glyphs: an ayah's medallion. */
  readonly medallion?: boolean;
}

/**
 * Icons that are the font itself: for numerals, ٣ in an ayah's medallion; for tajweed, the Mushaf's
 * own ج mark as it stands over a word (on an invisible base, so it draws alone, high above its
 * line).
 */
const GLYPHS: Partial<Record<IconName, Glyphs>> = {
  numerals: { runs: [{ text: '٣', font: fonts.display, scale: 0.5 }], medallion: true },
  // The Hafs font draws this mark at the top of its line (0.87 to 1.15 em above the baseline, the
  // line 1.17 em up and 0.59 em down): the whole line is kept, and moved down to centre the mark
  // (0.47 em, as measured on the phone).
  tajweed: {
    runs: [{ text: ' ۚ', font: fonts.quran, scale: 2.6, line: 1.8 }],
    nudge: 2.6 * 0.47,
  },
  script: { runs: [{ text: 'ب', font: fonts.quran, scale: 1 }] },
  textSize: {
    runs: [
      { text: 'ع', font: fonts.quran, scale: 0.55 },
      { text: 'ع', font: fonts.quran, scale: 0.95 },
    ],
  },
  transliteration: { runs: [{ text: 'Ā', font: fonts.meaning, scale: 0.95 }] },
};

/** The display sliders' knobs, sitting in the gaps of their lines. */
const KNOBS: readonly (readonly [number, number])[] = [
  [16, 7],
  [8, 17],
  [10, 12],
];

/** A gear: eight square teeth round a ring, a round hole in its middle. */
const GEAR_TEETH = 8;
const GEAR_PATH = (() => {
  const tip = 10.4;
  const root = 7.9;
  const pitch = (2 * Math.PI) / GEAR_TEETH;
  const at = (radius: number, angle: number) =>
    `${(12 + radius * Math.cos(angle)).toFixed(2)},${(12 + radius * Math.sin(angle)).toFixed(2)}`;
  let d = '';
  for (let k = 0; k < GEAR_TEETH; k++) {
    const middle = -Math.PI / 2 + k * pitch;
    // Each tooth a little narrower at its tip than at its foot.
    d += `${k === 0 ? 'M' : 'L'}${at(root, middle - pitch * 0.29)}`;
    d += `L${at(tip, middle - pitch * 0.19)}L${at(tip, middle + pitch * 0.19)}`;
    d += `L${at(root, middle + pitch * 0.29)}`;
    d += `A${root},${root} 0 0,1 ${at(root, middle + pitch - pitch * 0.29)}`;
  }
  const hole = 3.5;
  return `${d}ZM${12 + hole},12A${hole},${hole} 0 1,0 ${12 - hole},12A${hole},${hole} 0 1,0 ${12 + hole},12Z`;
})();

function SettingsGear({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={GEAR_PATH}
        fill={color}
        fillRule="evenodd"
        stroke={color}
        strokeWidth={0.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Today's wird: the Home ring's inlaid pieces (Wood ten, Stone twelve), a tick inside. */
function WirdRing({ color, size }: { color: string; size: number }) {
  const pieces = useTheme().ornament.ring.pieces;
  const r = 8.4;
  const joint = (1.5 / (2 * Math.PI * r)) * 360;
  const span = 360 / pieces - joint;
  const at = (degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {Array.from({ length: pieces }, (_, k) => {
        const from = -90 + (360 * k) / pieces + joint / 2;
        return (
          <Path
            key={k}
            d={`M${at(from)}A${r} ${r} 0 0 1 ${at(from + span)}`}
            stroke={color}
            strokeWidth={2.3}
          />
        );
      })}
      <Path
        d="M8.6 12.3l2.3 2.3 4.6-4.8"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** A glyph icon: the runs side by side on one baseline, centred in the icon's square. */
function GlyphIcon({
  glyphs: { runs, nudge = 0, medallion = false },
  color,
  size,
}: {
  glyphs: Glyphs;
  color: string;
  size: number;
}) {
  return (
    <View style={[styles.glyphBox, { width: size, height: size }]}>
      {medallion && (
        <Svg width={size} height={size} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
          <Circle cx={12} cy={12} r={9.4} stroke={color} strokeWidth={1.6} fill="none" />
          <Circle cx={12} cy={12} r={7.3} stroke={color} strokeWidth={0.8} fill="none" />
        </Svg>
      )}
      <View style={[styles.glyphs, nudge !== 0 && { transform: [{ translateY: nudge * size }] }]}>
        {runs.map((run, index) => (
          <Text
            key={index}
            allowFontScaling={false}
            style={{
              color,
              fontFamily: run.font,
              fontSize: size * run.scale,
              lineHeight: run.line
                ? size * run.scale * run.line
                : size * Math.max(1.1, run.scale * 1.25),
            }}
          >
            {run.text}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function Icon({
  name,
  color,
  size = 22,
  filled = false,
}: {
  name: IconName;
  color: string;
  size?: number;
  /** Filled in its colour: the one icon that shows a state (a set bookmark). */
  filled?: boolean;
}) {
  if (name === 'settings') return <SettingsGear color={color} size={size} />;
  if (name === 'portion') return <WirdRing color={color} size={size} />;
  const glyphs = GLYPHS[name];
  if (glyphs) return <GlyphIcon glyphs={glyphs} color={color} size={size} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {(name === 'zoomOut' || name === 'search') && (
        <Circle cx={10.5} cy={10.5} r={6.5} stroke={color} strokeWidth={1.8} />
      )}
      {name === 'display' &&
        KNOBS.map(([cx, cy]) => (
          <Circle key={cx * 100 + cy} cx={cx} cy={cy} r={2} stroke={color} strokeWidth={1.8} />
        ))}
      {PATHS[name].map((stroke) => {
        const { d, fill, width } = typeof stroke === 'string' ? { d: stroke } : stroke;
        return (
          <Path
            key={d}
            d={d}
            stroke={color}
            strokeWidth={width ?? 1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={filled || fill ? color : 'none'}
          />
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  glyphBox: { alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  glyphs: { flexDirection: 'row', alignItems: 'baseline' },
});
