// How to read the memory curve: one line for each mark, each led by a small drawing
// of the mark it explains, so this is also the chart's legend. Under the chart in the
// surah sheet when asked for, and in «about the index».

import { useTranslation } from 'react-i18next';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';

import { DEFAULT_SCHEDULE } from '@/engine/params';
import { Group, ListRow } from '@/ui/List';
import { useTheme } from '@/ui/theme';
import { bands } from '@/ui/tokens';

const KEY_W = 24;
const KEY_H = 14;

type Mark = 'dots' | 'line' | 'ahead' | 'due' | 'bands' | 'today';
const MARKS: readonly Mark[] = ['dots', 'line', 'ahead', 'due', 'bands', 'today'];

function Key({ mark }: { mark: Mark }) {
  const { colors } = useTheme();
  const mid = KEY_H / 2;
  return (
    <Svg width={KEY_W} height={KEY_H}>
      {mark === 'dots' && (
        <Circle
          cx={KEY_W / 2}
          cy={mid}
          r={4}
          fill={colors.surface}
          stroke={colors.ink2}
          strokeWidth={2}
        />
      )}
      {mark === 'line' && (
        <Line
          x1={2}
          x2={KEY_W - 2}
          y1={mid}
          y2={mid}
          stroke={colors.ink2}
          strokeWidth={2}
          strokeLinecap="round"
        />
      )}
      {mark === 'ahead' && (
        <Line
          x1={2}
          x2={KEY_W - 2}
          y1={mid}
          y2={mid}
          stroke={colors.ink3}
          strokeWidth={2}
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
      )}
      {mark === 'due' && (
        <Line
          x1={0}
          x2={KEY_W}
          y1={mid}
          y2={mid}
          stroke={`${bands.stable}99`}
          strokeWidth={1}
          strokeDasharray="5 4"
        />
      )}
      {mark === 'bands' && (
        <>
          <Rect x={2} y={1} width={KEY_W - 4} height={4} fill={`${bands.strong}40`} />
          <Rect x={2} y={5} width={KEY_W - 4} height={4} fill={`${bands.stable}40`} />
          <Rect x={2} y={9} width={KEY_W - 4} height={4} fill={`${bands.review}40`} />
        </>
      )}
      {mark === 'today' && (
        <Line
          x1={KEY_W / 2}
          x2={KEY_W / 2}
          y1={0}
          y2={KEY_H}
          stroke={colors.brass}
          strokeWidth={1.5}
        />
      )}
    </Svg>
  );
}

/** The curve's own colour follows each surah's band, so the keys are drawn in ink. */
export function ChartGuide({ label, style }: { label?: string; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const text = (mark: Mark) =>
    mark === 'due'
      ? t('chart.due', { value: DEFAULT_SCHEDULE.dueThreshold })
      : mark === 'bands'
        ? t('chart.bands', {
            review: t('bands.review'),
            stable: t('bands.stable'),
            strong: t('bands.strong'),
          })
        : t(`chart.${mark}`);
  return (
    <Group label={label} style={style}>
      {MARKS.map((mark) => (
        <ListRow key={mark} icon={<Key mark={mark} />} title={text(mark)} />
      ))}
    </Group>
  );
}
