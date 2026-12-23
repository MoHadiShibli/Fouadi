// The recitation's slim bar above the tabs: play or pause at the start, then the surah and ayah
// being recited with the repetition and the reciter, then the next step and close; a tap opens the
// full panel. While ayat download it says how far, with a way to stop; if something went wrong it
// says why, with a way to try again or put it away. Nothing when no recitation is on.

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { ayahOfOrdinal, surahOfOrdinal } from '@/quran/reference';
import {
  cancelDownloading,
  dismissFailure,
  pause,
  resume,
  retry,
  skip,
  stop,
  useRecitation,
} from '@/state/recitation';
import { Icon } from '@/ui/icons';
import { appear, disappear } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';

/** What a card at the Mushaf's foot leaves below itself while the bar shows: the bar and a gap. */
export const PLAYER_SPACE = space.md + 52 + space.sm;

/** Whether the bar shows. */
export const usePlayerShown = () =>
  useRecitation((state) => state.playing !== null || state.downloading !== null || !!state.failure);

export function PlayerBar() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const playing = useRecitation((state) => state.playing);
  const downloading = useRecitation((state) => state.downloading);
  const failure = useRecitation((state) => state.failure);
  const language = appLanguage();
  if (!playing && downloading === null && !failure) return null;

  let first: string;
  let second: string | null = null;
  if (downloading !== null) {
    first = t('recitation.downloading', {
      percent: formatAppNumber(Math.floor(downloading * 100)),
    });
  } else if (failure) {
    first = t(`recitation.failed.${failure}`);
  } else {
    const { steps, position, ordinal, reciter, paused, range } = playing!;
    const at = ordinal ?? range.from;
    const step = steps[position.step]!;
    first = t('study.title', {
      surah: surahName(surahOfOrdinal(at), language),
      ayah: ayahOfOrdinal(at),
    });
    second = [
      paused
        ? t('recitation.paused')
        : step.times > 1
          ? t('recitation.repetition', {
              n: formatAppNumber(position.repetition + 1),
              times: formatAppNumber(step.times),
            })
          : null,
      reciter.name,
    ]
      .filter(Boolean)
      .join(t('log.listSeparator'));
  }

  return (
    <Animated.View
      entering={appear}
      exiting={disappear}
      style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
    >
      {playing && (
        <Tap
          accessibilityRole="button"
          accessibilityLabel={t(playing.paused ? 'recitation.play' : 'recitation.pause')}
          hitSlop={8}
          onPress={playing.paused ? resume : pause}
          style={[styles.toggle, { backgroundColor: colors.brass }]}
        >
          <Icon name={playing.paused ? 'play' : 'pause'} color={colors.onBrass} size={18} />
        </Tap>
      )}
      <Tap
        feedback="none"
        accessibilityRole="button"
        accessibilityLabel={t('recitation.open')}
        onPress={() => router.push('/recitation')}
        style={styles.words}
      >
        <View style={styles.flex}>
          <Text variant="label" numberOfLines={failure ? 2 : 1}>
            {first}
          </Text>
          {second && (
            <Text variant="caption" tone="ink3" numberOfLines={1}>
              {second}
            </Text>
          )}
        </View>
      </Tap>
      {playing && downloading === null && !failure && (
        <>
          <Tap
            accessibilityRole="button"
            accessibilityLabel={t('recitation.next')}
            hitSlop={8}
            onPress={() => skip(1)}
            style={styles.side}
          >
            <Icon name="left" color={colors.brass} size={20} />
          </Tap>
          <Tap
            accessibilityRole="button"
            accessibilityLabel={t('recitation.stop')}
            hitSlop={8}
            onPress={stop}
            style={styles.side}
          >
            <Icon name="cross" color={colors.ink3} size={18} />
          </Tap>
        </>
      )}
      {failure && (
        <Tap
          accessibilityRole="button"
          accessibilityLabel={t('recitation.retry')}
          hitSlop={8}
          onPress={retry}
          style={styles.side}
        >
          <Icon name="cycle" color={colors.brass} size={20} />
        </Tap>
      )}
      {(failure || downloading !== null) && (
        <Tap
          accessibilityRole="button"
          accessibilityLabel={t(failure ? 'recitation.dismiss' : 'recitation.cancelDownload')}
          hitSlop={8}
          onPress={failure ? dismissFailure : cancelDownloading}
          style={styles.side}
        >
          <Icon name="cross" color={colors.ink3} size={18} />
        </Tap>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    start: layout.gutter - space.xs,
    end: layout.gutter - space.xs,
    bottom: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 6,
  },
  toggle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  side: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
