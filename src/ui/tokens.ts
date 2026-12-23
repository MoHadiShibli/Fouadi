// Design tokens (docs/decisions.md#looks). The Damascene direction made into two looks with the
// same roles: Wood, the dark one (walnut, bone, brass, mother-of-pearl), and Stone, the light one
// (Damascene stonework). The learner chooses; by default the system's dark or light setting does.
// Screens ask the look for a role, never for a colour of their own.

import type { PatternName } from './patternCells';

export type Scheme = 'dark' | 'light';

/** The two looks: Wood is the dark one, Stone the light one. */
export type ThemeName = 'wood' | 'stone';

/**
 * What a screen asks the theme for. Every role but `hairline` is #RRGGBB, because tints
 * are made by appending an alpha (`${colors.brass}${tint.muted}`).
 */
export interface Palette {
  /** The page. */
  readonly ground: string;
  /** The soft light behind a hero, where the theme has one (else the ground). */
  readonly glow: string;
  /** Cards and sheets. */
  readonly surface: string;
  /** The one panel per screen that leads (a hero). */
  readonly raised: string;
  /** Wells, the tab bar, progress tracks. */
  readonly sunken: string;
  /** Fill of interactive boxes (passage ends, counters, a segmented control's track). */
  readonly control: string;
  readonly ink: string;
  readonly ink2: string;
  readonly ink3: string;
  /** The metal accent: the one main button, links, lines, and what is chosen. */
  readonly brass: string;
  /** Text and icons on the accent. */
  readonly onBrass: string;
  /** A chosen option's surface (a segment, a chip). */
  readonly selected: string;
  readonly onSelected: string;
  /** Done, saved, switched on. */
  readonly done: string;
  /** Inlay lines between parts of a panel. */
  readonly rule: string;
  readonly hairline: string;
  /** The heart: a region not memorized, the hatching of one not yet reviewed, the seams. */
  readonly tile: string;
  readonly hatch: string;
  readonly seam: string;
}

/** How a look ornaments its pages and heroes; drawn in ui/Ornament (docs/patterns.md). */
export interface Ornament {
  /** The page's pattern, seen in its top-right corner and fading away. */
  readonly corner: PatternName;
  /** The hero's pattern as faint lines, fading out from its bottom-left corner. */
  readonly heroLines: {
    readonly pattern: PatternName;
    readonly colour: string;
    readonly opacity: number;
  };
  /** Lines between the parts of a hero. */
  readonly line: string;
  /** The main button's metal (CSS gradient): a light from above, barely there. */
  readonly accentImage: string;
  /**
   * The wird ring, cut into inlaid pieces as many as the pattern's points. `fill` is a gradient's
   * stops when `gradient` (Wood's pearl), else one stone per piece in turn (Stone's black and jasper).
   */
  readonly ring: {
    readonly pieces: number;
    readonly fill: readonly string[];
    readonly gradient: boolean;
    readonly empty: string;
    readonly joint: string;
    /**
     * New memorization's pieces when the wird is apart, in a second material of the look's own
     * kind: Wood's abalone, a blue-green nacre (a gradient's stops, as `fill`); Stone's jasper, its
     * review then all black (one stone each, no pearl among stones).
     */
    readonly memorize: readonly string[];
  };
}

/** Wood, the dark look: walnut, brass inlay lines, mother-of-pearl for what is chosen. */
export const wood: Palette = {
  ground: '#1A110B',
  glow: '#35241A',
  surface: '#23170F',
  raised: '#2B1D13',
  sunken: '#120C07',
  control: '#2F2117',
  ink: '#F5ECDF',
  ink2: '#D6C4B0',
  ink3: '#AA937E',
  brass: '#D9B168',
  onBrass: '#1A110B',
  selected: '#D9B168',
  onSelected: '#1A110B',
  done: '#6FB89A',
  rule: '#6B5233',
  hairline: 'rgba(245, 236, 223, 0.09)',
  tile: '#3B2A1D',
  hatch: '#A8834A',
  seam: '#0F0905',
};

export const woodOrnament: Ornament = {
  corner: 'door',
  heroLines: { pattern: 'door', colour: '#D9B168', opacity: 0.24 },
  line: '#9C7C49',
  accentImage: 'linear-gradient(180deg, #DCB66F 0%, #D9B168 50%, #D3AB61 100%)',
  ring: {
    pieces: 10,
    fill: ['#9DA19C', '#CDD1CC', '#AEB4B0', '#D8D4D1', '#A1A5A1'],
    gradient: true,
    empty: '#120C07',
    joint: '#1F140E',
    memorize: ['#5F918C', '#A9CFC5', '#6E98A6', '#C2DDD3', '#5E8E94'],
  },
};

/**
 * Stone, the light look: Damascene stonework. White marble inlaid with black and grey stone, ochre
 * and speckled jasper; colours sampled from a photo of the inlay. Black stone marks what is chosen;
 * jasper is the accent.
 */
export const stone: Palette = {
  ground: '#F4F0EC',
  glow: '#FFFFFF',
  surface: '#FAF8F5',
  raised: '#FFFDFB',
  sunken: '#E8E2DC',
  control: '#EAE4DE',
  ink: '#2B2624',
  ink2: '#514843',
  ink3: '#6B625C',
  brass: '#8A5530',
  onBrass: '#FFF9F3',
  selected: '#8A5530',
  onSelected: '#FFF9F3',
  done: '#2F7558',
  rule: '#D3BC97',
  hairline: 'rgba(43, 38, 36, 0.11)',
  tile: '#DCD4CC',
  hatch: '#A08C7A',
  seam: '#A89C91',
};

export const stoneOrnament: Ornament = {
  corner: 'field',
  heroLines: { pattern: 'field', colour: '#9C8A78', opacity: 0.4 },
  line: '#C9AE84',
  accentImage: 'linear-gradient(180deg, #8D5732 0%, #8A5530 50%, #85512D 100%)',
  ring: {
    pieces: 12,
    fill: ['#2B2624', '#A9774F'],
    gradient: false,
    empty: '#E2DBD3',
    joint: '#DDD5CE',
    memorize: ['#A9774F'],
  },
};

/** `t` of the way from #RRGGBB `a` to #RRGGBB `b`, as #RRGGBB. */
export function mixColor(a: string, b: string, t: number): string {
  const share = Math.min(1, Math.max(0, t));
  const channel = (at: number) => {
    const from = parseInt(a.slice(at, at + 2), 16);
    const to = parseInt(b.slice(at, at + 2), 16);
    return Math.round(from + (to - from) * share)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`.toUpperCase();
}

/**
 * Strength bands: fills, identical in every theme, carrying dark ink. "Needs review" is a warm
 * amber, away from the brass accent.
 */
export const bands = {
  pearl: ['#FCF8F1', '#E2EDE7', '#F5E7DB', '#DCE4EA', '#F6EEF3'],
  strong: '#62A98A',
  stable: '#8FA85C',
  review: '#D18A3A',
  weak: '#C9663F',
  unassessed: '#7A6555',
  ink: '#22160F',
} as const;

/**
 * Families registered by the expo-font config plugin (see app.config.ts).
 * Serif Display for titles, numerals and surah
 * names; Serif Text for everything readable; KFGQPC for Qur'an text only.
 * The English interface uses the same Thmanyah families: their own Latin
 * letters, so both languages share one voice.
 */
export const fonts = {
  display: 'ThmanyahSerifDisplay',
  text: 'ThmanyahSerifText',
  /** KFGQPC Uthman Taha Naskh: ayat at title scale. */
  ayah: 'UthmanTaha',
  /** KFGQPC Uthmanic Script Hafs: ayah body. */
  quran: 'QuranHafs',
  /**
   * Cormorant Garamond Medium Italic (SIL OFL 1.1), one face at weight 500.
   * Reserved for English renderings of Qur'an meanings; never interface text.
   */
  meaning: 'QuranMeaning',
  /**
   * Noto Naskh Arabic's honorific symbols alone (SIL OFL 1.1): ﷺ, ﵁, ﷿ and the rest
   * in narrations (ui/Honorifics). Draws nothing else.
   */
  honorifics: 'Honorifics',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

/**
 * Page geometry, one value each. Every screen's content starts `gutter` from both edges; headers
 * sit `top` below the status bar; a row is never shorter than `row`.
 */
export const layout = {
  gutter: 20,
  top: 12,
  row: 56,
  /** Space between page sections. */
  section: 28,
  /** Content never stretches wider than this (tablets, landscape). */
  maxWidth: 560,
} as const;

/**
 * Alpha suffixes for tints of a palette colour (`${colors.brass}${tint.muted}`), in place of
 * one-off hex pairs: faint wash, subtle fill, muted fill or border, strong border.
 */
export const tint = { faint: '0F', subtle: '1A', muted: '29', strong: '4D' } as const;

/**
 * Motion, in milliseconds. Short for feedback, base for things moving into place, slow
 * for a change of scene. Springs are in ui/motion.ts.
 */
export const duration = { fast: 140, base: 260, slow: 420 } as const;

/** Chip 11, button 12, card 16, sheet 20 (top corners only). */
export const radius = { chip: 11, button: 12, card: 16, sheet: 20, pill: 999 } as const;

/** Minimum touch targets: 48 everywhere, 54 for the mushaf's stepper. */
export const target = { min: 48, stepper: 54 } as const;
