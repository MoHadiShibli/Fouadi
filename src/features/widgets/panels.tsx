// Home's panels as home-screen widgets. «وِردك اليوم» is Home's hero: its glow and pattern lines,
// the ring, both parts with what is left of each, the brass line, the streak, and «سجّل وِردك»,
// which opens the log with today's passages as Home's button does. «مراجعة اليوم» is Home's list of
// passages, scrolling, each opening the log with its passage. The widget library draws these blocks
// into a picture and lays tap areas over it; Thmanyah reaches them through the library's own font
// folder (app.config.ts). The library lays out left to right, so Arabic's order is set by hand: the
// ring, each part's swatch and each row's edge on the right. The library calls these as plain
// functions, outside React's render, so they may hold no hooks: the React Compiler's memo cache
// would leave the widgets blank (panels.test.ts).
'use no memo';

import { PixelRatio } from 'react-native';
import {
  FlexWidget,
  ImageWidget,
  ListWidget,
  OverlapWidget,
  SvgWidget,
  TextWidget,
  type ColorProp,
} from 'react-native-android-widget';

import { bandOf } from '@/engine/summary';
import { heartMaterials, type RegionVisual } from '@/features/heart/materials';
import { ayahRangeLabel, portionLabel, portionLeftLabel } from '@/features/reviews/labels';
import { piecePath, SIZE } from '@/features/reviews/PortionRing';
import type { ReviewsView } from '@/features/reviews/reviewsView';
import { piecesDone, piecesForMemorization } from '@/features/reviews/ringPieces';
import { amountIn } from '@/features/reviews/wird';
import { lastDays, streakOf } from '@/features/streak/streak';
import i18n, { appLanguage, appNumberStyle, formatAppNumber } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { surahName } from '@/quran/names';
import type { PortionUnit } from '@/storage/preferences';
import { heroLattice, linesPath } from '@/ui/patternLines';
import type { Theme } from '@/ui/theme';
import { mixColor, radius, space } from '@/ui/tokens';

import type { SurahTap } from './heartLayout';
import { GAP as WIRD_GAP, PAD as WIRD_PAD, wirdFit } from './wirdFit';
import { HEART_URI, HOME_URI, logUri, surahUri } from './links';

/** Nacre's pale mid tone, for a pearl band's edge (as ReviewRow). */
const PEARL = '#DDE7E1';
/** The hero's corners (ui/Hero). */
const HERO_RADIUS = radius.card + 4;
/** The hero's pattern lines, as wide as on Home (1.3 px at density 450). */
const LINE_WIDTH = 0.46;
/** The lines' fade from the hero's bottom-left corner, as on Home (ui/Ornament). */
const FADE = [0, 0.25, 0.5, 0.75, 1].map((t) => [t, (1 - t) ** 1.1] as const);
const DOT = 9;

// The keys are built from data (a reason, a band), so the typed keys are set aside here.
const t = (key: string, options?: Record<string, unknown>): string =>
  String(i18n.t(key as never, options as never));
const color = (value: string) => value as ColorProp;

// Home's text roles (ui/Text): family, size and line height, in each interface language.
type Role = 'label' | 'surah' | 'caption' | 'title' | 'number' | 'of' | 'count' | 'action';
const DISPLAY = 'thmanyahserifdisplay-Medium';
const NUMERAL = 'thmanyahserifdisplay-Regular';
const LABEL = 'thmanyahseriftext-Medium';
const TEXT = 'thmanyahseriftext-Regular';
const ROLES: Record<'ar' | 'en', Record<Role, readonly [string, number, number]>> = {
  ar: {
    label: [LABEL, 14, 22],
    surah: [DISPLAY, 18, 28],
    caption: [TEXT, 12.5, 20],
    title: [DISPLAY, 30, 44],
    number: [NUMERAL, 32, 36],
    of: [TEXT, 12, 15],
    count: [DISPLAY, 24, 30],
    action: [LABEL, 16.5, 26],
  },
  en: {
    label: [LABEL, 13, 18],
    surah: [DISPLAY, 17, 23],
    caption: [TEXT, 12, 17],
    title: [DISPLAY, 28, 35],
    number: [NUMERAL, 32, 36],
    of: [TEXT, 11.5, 14],
    count: [DISPLAY, 22, 28],
    action: [LABEL, 15.5, 21],
  },
};

/**
 * A role's type at the phone's text size, which the layout below measures with; or at `scale`,
 * for text that must fit a drawing of fixed size (the ring's centre).
 */
function roleStyle(role: Role, scale = PixelRatio.getFontScale()) {
  const [fontFamily, size, line] = ROLES[appLanguage() === 'ar' ? 'ar' : 'en'][role];
  return { fontFamily, fontSize: size * scale, lineHeight: line * scale };
}

function Words({
  text,
  role,
  tint,
  align,
  scale,
}: {
  text: string;
  role: Role;
  tint: string;
  align?: 'left' | 'right' | 'center';
  /** A fixed size instead of the phone's text size (see roleStyle). */
  scale?: number;
}) {
  return (
    <TextWidget
      text={text}
      allowFontScaling={false}
      maxLines={1}
      truncate="END"
      style={{
        ...roleStyle(role, scale),
        color: color(tint),
        ...(align ? { textAlign: align } : {}),
      }}
    />
  );
}

/** "#RRGGBB" or "rgba(r, g, b, a)" as "#RRGGBB" and its opacity. */
function opaque(value: string): { hex: string; alpha: number } {
  const rgba = /^rgba\(([^)]+)\)$/.exec(value);
  if (rgba) {
    const [r, g, b, a] = rgba[1]!.split(',').map((part) => parseFloat(part));
    const hex = [r, g, b].map((n) => Math.round(n!).toString(16).padStart(2, '0')).join('');
    return { hex: `#${hex}`, alpha: a ?? 1 };
  }
  if (/^#[0-9a-f]{8}$/i.test(value)) {
    return { hex: value.slice(0, 7), alpha: parseInt(value.slice(7, 9), 16) / 255 };
  }
  return { hex: value, alpha: 1 };
}

/** An SVG colour attribute: AndroidSVG reads "#RRGGBB" and an opacity, not "#RRGGBBAA". */
function paint(attribute: string, value: string, opacity = `${attribute}-opacity`, scale = 1) {
  const { hex, alpha } = opaque(value);
  const shown = alpha * scale;
  return shown < 1
    ? `${attribute}="${hex}" ${opacity}="${shown.toFixed(3)}"`
    : `${attribute}="${hex}"`;
}

interface Part {
  readonly done: number;
  readonly budget: number;
  readonly unit: PortionUnit;
}

/** The ring as Home sets it (features/reviews/PortionRing): which pieces are whose, and set. */
interface Ring {
  /** Both parts apart, each with pieces of its own; otherwise one amount. */
  readonly split: boolean;
  /** New memorization's pieces, first from the top. */
  readonly own: number;
  readonly memorizeSet: number;
  readonly reviewSet: number;
  readonly done: number;
  readonly budget: number;
}

function ringOf(view: ReviewsView, pieces: number): Ring {
  const { wird } = view;
  if ('total' in wird) {
    const { done, budget } = wird.total;
    const share = budget > 0 ? Math.min(1, done / budget) : 0;
    return {
      split: false,
      own: 0,
      memorizeSet: 0,
      reviewSet: piecesDone(share, pieces),
      done,
      budget,
    };
  }
  const { memorize, review } = wird;
  const asReview = (part: Part, amount: number) =>
    amountIn({ unit: part.unit, amount }, review.unit);
  const memorizeBudget = memorize ? asReview(memorize, memorize.budget) : 0;
  const memorizeDone = memorize ? asReview(memorize, Math.min(memorize.done, memorize.budget)) : 0;
  const own = piecesForMemorization(memorizeBudget, review.budget, pieces);
  const share = (part: Part) => (part.budget > 0 ? part.done / part.budget : 0);
  return {
    split: true,
    own,
    memorizeSet: memorize ? piecesDone(share(memorize), own) : 0,
    reviewSet: piecesDone(share(review), pieces - own),
    done: memorizeDone + Math.min(review.done, review.budget),
    budget: memorizeBudget + review.budget,
  };
}

/** A shell's two gradients, catching the light two ways (`${id}0`, `${id}1`). */
function shellSvg(id: string, fill: readonly string[]): string {
  return [
    ['0', '0', '1', '1'],
    ['1', '0', '0', '1'],
  ]
    .map(
      ([x1, y1, x2, y2], index) =>
        `<linearGradient id="${id}${index}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${fill
          .map(
            (stop, k) =>
              `<stop offset="${k / (fill.length - 1)}" ${paint('stop-color', stop, 'stop-opacity')}/>`,
          )
          .join('')}</linearGradient>`,
    )
    .join('');
}

/** Home's ring of inlaid pieces as SVG. */
function ringSvg(theme: Theme, ring: Ring, rtl: boolean): string {
  const { ring: look } = theme.ornament;
  const count = look.pieces;
  const gradients = look.gradient
    ? shellSvg('pearl', look.fill) + (ring.split ? shellSvg('abalone', look.memorize) : '')
    : '';
  const pieces = Array.from({ length: count }, (_, k) => {
    const d = piecePath(k, count);
    const mine = k < ring.own;
    // Each part's empty places in a dim tint of its own.
    const emptyFill = mine ? mixColor(look.empty, look.memorize[0]!, 0.1) : look.empty;
    const empty = `<path d="${d}" ${paint('fill', emptyFill)} ${paint('stroke', look.joint, 'stroke-opacity', 0.6)} stroke-width="0.5"/>`;
    const set = mine ? k < ring.memorizeSet : k - ring.own < ring.reviewSet;
    if (!set) return empty;
    const fill = look.gradient
      ? `fill="url(#${mine ? 'abalone' : 'pearl'}${k % 2})"`
      : paint(
          'fill',
          !ring.split ? look.fill[k % look.fill.length]! : mine ? look.memorize[0]! : look.fill[0]!,
        );
    return `${empty}<path d="${d}" ${fill}/>`;
  }).join('');
  // From the top, running with the reading direction, as Home's ring.
  const c = SIZE / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><defs>${gradients}</defs><g transform="translate(${c} ${c}) rotate(-90) scale(1 ${rtl ? -1 : 1}) translate(${-c} ${-c})">${pieces}</g></svg>`;
}

/** The hero's ground (ui/Hero): lit from above, its look's pattern fading from the bottom-left. */
function heroSvg(theme: Theme, width: number, height: number): string {
  const { colors, ornament } = theme;
  const name = ornament.heroLines.pattern;
  const { unit, origin } = heroLattice(name, width, height);
  const d = linesPath(name, width, height, origin, unit);
  const { colour, opacity } = ornament.heroLines;
  const fade = FADE.map(
    ([offset, share]) =>
      `<stop offset="${offset}" ${paint('stop-color', colour, 'stop-opacity', Math.min(1, opacity * share))}/>`,
  ).join('');
  const reach = 0.95 * Math.hypot(width, height);
  const r = HERO_RADIUS;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    '<defs>',
    // CSS's "radial-gradient(ellipse 120% 90% at 50% 0%, glow, raised)".
    `<radialGradient id="glow" cx="0.5" cy="0" r="1" gradientTransform="translate(0.5 0) scale(1.2 0.9) translate(-0.5 0)"><stop offset="0" ${paint('stop-color', colors.glow, 'stop-opacity')}/><stop offset="1" ${paint('stop-color', colors.raised, 'stop-opacity')}/></radialGradient>`,
    `<radialGradient id="fade" gradientUnits="userSpaceOnUse" cx="0" cy="${height}" r="${reach}">${fade}</radialGradient>`,
    `<clipPath id="card"><rect width="${width}" height="${height}" rx="${r}"/></clipPath>`,
    '</defs>',
    `<rect width="${width}" height="${height}" rx="${r}" fill="url(#glow)"/>`,
    d === ''
      ? ''
      : `<path d="${d}" fill="none" stroke="url(#fade)" stroke-width="${LINE_WIDTH}" clip-path="url(#card)"/>`,
    `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${r - 0.5}" fill="none" ${paint('stroke', colors.hairline)} stroke-width="1"/>`,
    '</svg>',
  ].join('');
}

/**
 * «وِردك اليوم», compact (4×2, no empty bands): Home's hero held tight, each part in two lines, the
 * streak beside «سجّل وِردك»; it grows to fill a bigger box (wirdFit). A tap opens Home.
 */
export function WirdWidget({
  view,
  days,
  theme,
  width,
  height,
}: {
  view: ReviewsView;
  /** Days with a recitation, counted back from today (features/streak). */
  days: ReadonlySet<number>;
  theme: Theme;
  /** The widget's size, in dp. */
  width: number;
  height: number;
}) {
  const { colors, ornament } = theme;
  const rtl = appLanguage() === 'ar';
  const align = rtl ? ('right' as const) : ('left' as const);
  const ring = ringOf(view, ornament.ring.pieces);
  const unit = 'total' in view.wird ? view.wird.total.unit : view.wird.review.unit;

  // The amounts beside the ring: both parts, or one amount with its label.
  const parts: { key: string; label: string; part: Part; swatch: string | null }[] =
    'total' in view.wird
      ? [{ key: 'total', label: t('reviews.portion'), part: view.wird.total, swatch: null }]
      : [
          ...(view.wird.memorize
            ? [
                {
                  key: 'memorize',
                  label: t('reviews.memorizePart'),
                  part: view.wird.memorize,
                  swatch: ornament.ring.memorize[Math.min(1, ornament.ring.memorize.length - 1)]!,
                },
              ]
            : []),
          {
            key: 'review',
            label: t('reviews.reviewPart'),
            part: view.wird.review,
            swatch: ornament.ring.gradient
              ? (ornament.ring.fill[1] ?? ornament.ring.fill[0]!)
              : ornament.ring.fill[0]!,
          },
        ];
  const fit = wirdFit(width, height, parts.length, PixelRatio.getFontScale());
  const grown = fit.scale / PixelRatio.getFontScale();

  const amounts = (
    <FlexWidget
      key="amounts"
      style={{
        flex: 1,
        flexDirection: 'column',
        alignItems: rtl ? 'flex-end' : 'flex-start',
        flexGap: 4 * fit.scale,
      }}
    >
      {parts.map(({ key, label, part, swatch }) => {
        const left = Math.max(0, part.budget - part.done);
        const done = left < (part.unit === 'ayah' ? 0.5 : 0.05);
        const head = [
          <Words
            key="label"
            text={label}
            role="label"
            tint={colors.ink3}
            align={align}
            scale={fit.scale}
          />,
          ...(swatch
            ? [
                <FlexWidget
                  key="swatch"
                  style={{
                    width: 10 * grown,
                    height: 10 * grown,
                    borderRadius: 3,
                    backgroundColor: color(swatch),
                  }}
                />,
              ]
            : []),
        ];
        // The amount, then what is left of it, smaller, in brass once it is done.
        const line = [
          <Words
            key="amount"
            text={portionLabel(part.budget, part.unit)}
            role="surah"
            tint={colors.ink}
            scale={fit.scale}
          />,
          <Words key="dot" text="·" role="caption" tint={colors.ink3} scale={fit.scale} />,
          <Words
            key="left"
            text={
              done
                ? t('reviews.partDone')
                : t('reviews.leftShort', {
                    value: formatNumber(Math.round(left * 10) / 10, appNumberStyle(), 1),
                  })
            }
            role="caption"
            tint={done ? colors.brass : colors.ink2}
            scale={fit.scale}
          />,
        ];
        return (
          <FlexWidget
            key={key}
            accessibilityLabel={[
              label,
              portionLabel(part.budget, part.unit),
              portionLeftLabel(left, part.unit),
            ].join(t('log.listSeparator'))}
            style={{ flexDirection: 'column', alignItems: rtl ? 'flex-end' : 'flex-start' }}
          >
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: space.xs }}>
              {rtl ? head : head.reverse()}
            </FlexWidget>
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: space.xs }}>
              {rtl ? line.reverse() : line}
            </FlexWidget>
          </FlexWidget>
        );
      })}
    </FlexWidget>
  );

  const ringSize = Math.round(fit.ring);
  const ringBlock = (
    <OverlapWidget key="ring" style={{ width: ringSize, height: ringSize }}>
      <SvgWidget svg={ringSvg(theme, ring, rtl)} style={{ width: ringSize, height: ringSize }} />
      <FlexWidget
        style={{
          width: ringSize,
          height: ringSize,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Words
          text={formatNumber(Math.round(ring.done * 10) / 10, appNumberStyle(), 1)}
          role="number"
          tint={colors.ink}
          align="center"
          scale={ringSize / SIZE}
        />
        <Words
          text={t('reviews.ofBudget', { budget: formatNumber(ring.budget, appNumberStyle(), 1) })}
          role="of"
          tint={colors.ink3}
          align="center"
          scale={ringSize / SIZE}
        />
      </FlexWidget>
    </OverlapWidget>
  );

  const { current } = streakOf(days);
  const week = lastDays(days);
  const dot = DOT;
  const dots = week.map((done, index) => (
    <FlexWidget
      key={`dot-${index}`}
      style={{
        width: dot,
        height: dot,
        borderRadius: dot / 2,
        ...(done
          ? { backgroundColor: color(colors.brass) }
          : {
              borderWidth: 1.5,
              borderColor: color(index === week.length - 1 ? colors.brass : `${colors.ink3}80`),
            }),
      }}
    />
  ));
  // The streak's count beside its days, oldest at the start edge as time runs with the script.
  const count = (
    <FlexWidget key="count" style={rtl ? { marginLeft: space.xs } : { marginRight: space.xs }}>
      <Words text={formatAppNumber(current)} role="count" tint={colors.brass} scale={fit.scale} />
    </FlexWidget>
  );
  const streakWeek = (
    <FlexWidget
      key="week"
      accessibilityLabel={t('reviews.streak', { count: current })}
      style={{ flexDirection: 'row', alignItems: 'center', flexGap: 5 }}
    >
      {rtl ? [...dots.reverse(), count] : [count, ...dots]}
    </FlexWidget>
  );
  const logButton = (
    <FlexWidget
      key="log"
      clickAction="OPEN_URI"
      clickActionData={{ uri: logUri(view.logPassages) }}
      accessibilityLabel={t('log.open')}
      style={{
        height: roleStyle('label', fit.scale).lineHeight + space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.button,
        backgroundColor: color(colors.brass),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Words
        text={t('log.open')}
        role="label"
        tint={colors.onBrass}
        align="center"
        scale={fit.scale}
      />
    </FlexWidget>
  );

  const label = t('reviews.portion');
  return (
    <OverlapWidget style={{ width, height }}>
      <SvgWidget svg={heroSvg(theme, width, height)} style={{ width, height }} />
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: HOME_URI }}
        accessibilityLabel={[label, portionLabel(ring.budget, unit)].join(t('log.listSeparator'))}
        style={{
          width,
          height,
          padding: WIRD_PAD,
          flexDirection: 'column',
          justifyContent: 'center',
          flexGap: WIRD_GAP,
        }}
      >
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            flexGap: space.md * grown,
          }}
        >
          {rtl ? [amounts, ringBlock] : [ringBlock, amounts]}
        </FlexWidget>
        {fit.bottom && fit.rule && (
          <FlexWidget
            style={{
              width: 'match_parent',
              height: 0.7,
              backgroundColor: color(`${ornament.line}B3`),
            }}
          />
        )}
        {fit.bottom && (
          <FlexWidget
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            {rtl ? [logButton, streakWeek] : [streakWeek, logButton]}
          </FlexWidget>
        )}
      </FlexWidget>
    </OverlapWidget>
  );
}

/** «مراجعة اليوم»: Home's list of passages, scrolling; a passage opens the log with it ready. */
export function ReviewsWidget({
  view,
  theme,
  height,
  preview = false,
}: {
  view: ReviewsView;
  theme: Theme;
  /** The widget's height, in dp. */
  height: number;
  /**
   * For the widget list's picture: the rows as they stand, since the system draws a scrolling
   * list's rows apart from the widget's picture.
   */
  preview?: boolean;
}) {
  const { colors } = theme;
  const rtl = appLanguage() === 'ar';
  const align = rtl ? ('right' as const) : ('left' as const);
  const materials = heartMaterials(colors);
  const suggested = view.suggested;
  const title = t('reviews.today');
  const meta = suggested.length > 0 ? t('units.passages', { count: suggested.length }) : '';
  const headHeight = roleStyle('surah').lineHeight + 2 * space.md;
  const rowHeight =
    roleStyle('surah').lineHeight + roleStyle('caption').lineHeight + 2 + 2 * space.md;

  const head = [
    <Words key="title" text={title} role="surah" tint={colors.ink} />,
    <Words key="meta" text={meta} role="caption" tint={colors.ink3} />,
  ];
  const rows = suggested.map((candidate, index) => {
    const name = surahName(candidate.surahId, appLanguage());
    const range = ayahRangeLabel(candidate.span);
    // Never reviewed: the band's word already says so.
    const reason = candidate.reason === 'baseline' ? null : t(`reviews.reason.${candidate.reason}`);
    const visual: RegionVisual =
      candidate.strength === null ? 'unassessed' : bandOf(candidate.strength);
    const material = materials[visual];
    const edge =
      material.kind === 'flat' ? material.color : material.kind === 'hatch' ? colors.hatch : PEARL;
    const nameLine = [
      <Words key="name" text={name} role="surah" tint={colors.ink} />,
      <Words key="range" text={range} role="caption" tint={colors.ink3} />,
    ];
    const body = (
      <FlexWidget
        key="body"
        style={{ flex: 1, flexDirection: 'column', alignItems: rtl ? 'flex-end' : 'flex-start' }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'flex-end', flexGap: space.sm }}>
          {rtl ? nameLine.reverse() : nameLine}
        </FlexWidget>
        {reason && <Words text={reason} role="caption" tint={colors.ink2} align={align} />}
      </FlexWidget>
    );
    const band = <Words key="band" text={t(`bands.${visual}`)} role="caption" tint={colors.ink2} />;
    const bar = (
      <FlexWidget
        key="edge"
        style={{
          width: 3,
          height: rowHeight - 2 * space.md,
          borderRadius: 2,
          backgroundColor: color(edge),
        }}
      />
    );
    return (
      <FlexWidget
        key={`${candidate.span.from}-${candidate.span.to}`}
        clickAction="OPEN_URI"
        clickActionData={{ uri: logUri([candidate.span]) }}
        accessibilityLabel={[`${name} ${range}`, reason, t(`bands.${visual}`)]
          .filter(Boolean)
          .join('. ')}
        style={{
          width: 'match_parent',
          height: rowHeight,
          flexDirection: 'row',
          alignItems: 'center',
          ...(index > 0 ? { borderTopWidth: 0.7, borderColor: color(colors.hairline) } : {}),
        }}
      >
        {rtl
          ? [
              <FlexWidget key="band" style={{ paddingLeft: space.lg, paddingRight: space.md }}>
                {band}
              </FlexWidget>,
              body,
              <FlexWidget key="edge" style={{ paddingLeft: space.lg - 3 }}>
                {bar}
              </FlexWidget>,
            ]
          : [
              <FlexWidget key="edge" style={{ paddingRight: space.lg - 3 }}>
                {bar}
              </FlexWidget>,
              body,
              <FlexWidget key="band" style={{ paddingRight: space.lg, paddingLeft: space.md }}>
                {band}
              </FlexWidget>,
            ]}
      </FlexWidget>
    );
  });

  return (
    <FlexWidget
      accessibilityLabel={[title, meta].filter(Boolean).join(t('log.listSeparator'))}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'column',
        backgroundColor: color(colors.surface),
        borderRadius: HERO_RADIUS,
        borderWidth: 1,
        borderColor: color(colors.hairline),
      }}
    >
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: HOME_URI }}
        style={{
          width: 'match_parent',
          height: headHeight,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: space.lg,
        }}
      >
        {rtl ? head.reverse() : head}
      </FlexWidget>
      <FlexWidget
        style={{ width: 'match_parent', height: 0.7, backgroundColor: color(colors.hairline) }}
      />
      {rows.length > 0 && preview ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          {rows.slice(0, Math.max(1, Math.floor((height - headHeight - 3) / rowHeight)))}
        </FlexWidget>
      ) : rows.length > 0 ? (
        <ListWidget style={{ width: 'match_parent', height: Math.max(0, height - headHeight - 3) }}>
          {rows}
        </ListWidget>
      ) : (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: HOME_URI }}
          style={{
            width: 'match_parent',
            height: 'match_parent',
            padding: space.lg,
            alignItems: rtl ? 'flex-end' : 'flex-start',
          }}
        >
          <TextWidget
            text={t('reviews.clearBody')}
            allowFontScaling={false}
            style={{ ...roleStyle('caption'), color: color(colors.ink2), textAlign: align }}
          />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

/** A surah's tap area over the heart's picture: its panel, on the Heart tab. */
function SurahArea({ tap }: { tap: SurahTap }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: surahUri(tap.surahId) }}
      accessibilityLabel={surahName(tap.surahId, appLanguage())}
      style={{ marginLeft: tap.x, marginTop: tap.y, width: tap.width, height: tap.height }}
    />
  );
}

/**
 * The heart, filling the widget: a tap on a surah opens the Heart tab with its panel, anywhere else
 * the Heart tab. Nothing else is drawn on it.
 */
export function HeartWhole({
  image,
  taps,
  width,
  height,
}: {
  /** The heart's picture as a PNG data URL (heartPicture). */
  image: string;
  taps: readonly SurahTap[];
  /** The widget's size, in dp. */
  width: number;
  height: number;
}) {
  return (
    <OverlapWidget style={{ width, height }}>
      <ImageWidget image={image as `data:image${string}`} imageWidth={width} imageHeight={height} />
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: HEART_URI }}
        accessibilityLabel={t('tabs.heart')}
        style={{ width, height }}
      />
      {taps.map((tap) => (
        <SurahArea key={`surah-${tap.surahId}`} tap={tap} />
      ))}
    </OverlapWidget>
  );
}
