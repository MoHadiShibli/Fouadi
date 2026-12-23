// Which mushaf the Mushaf tab shows. The prints as large pages side by side, one at a time with its
// neighbours showing at the edges: each draws a page of short surahs as that print lays it out,
// under its name, with a line on what sets it apart and its pages and lines; a swipe moves between
// them, a tap chooses one. The tajweed switch sits under them and recolours them as it changes. The
// choice keeps the reader's place, which is an ayah, not a page.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { PAGE_RATIO, PagePicture } from '@/features/mushaf/PagePicture';
import { type Look } from '@/features/mushaf/renderPage';
import { DownloadRing } from '@/features/translations/TranslationsScreen';
import { formatAppNumber } from '@/i18n';
import { PRINTS, hasPageTajweed, mushafBySlug, type MushafInfo } from '@/quran/mushaf/mushafs';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { downloadPrintNow, useInstalledPrints, usePrintShare } from '@/state/prints';
import { isDownloadedPrint, PRINT_MEGABYTES, type DownloadedPrint } from '@/storage/printsDevice';
import { Reveal } from '@/ui/Blocks';
import { haptic } from '@/ui/haptics';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { notice } from '@/ui/notice';
import { Screen } from '@/ui/Screen';
import { Strip } from '@/ui/Strip';
import { Switch } from '@/ui/Switch';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';
import { printAbout, printName } from '@/features/mushaf/printName';

/** How much of the screen's width one print takes; its neighbours show in the rest. */
const CARD_SHARE = 0.74;

export function MushafChoiceScreen() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const { mushaf: chosen, tajweed } = usePreferences();
  const update = useUpdatePreferences();
  const installed = useInstalledPrints();
  const { width: screen } = useWindowDimensions();
  const card = Math.round(Math.min(screen, layout.maxWidth) * CARD_SHARE);
  const look = useMemo<Look>(
    () => ({ scheme, ink: colors.ink, accent: colors.brass, tajweed, header: 'outline' }),
    [scheme, colors, tajweed],
  );
  const colourless = !hasPageTajweed(mushafBySlug(chosen).font);
  const start = Math.max(
    PRINTS.findIndex((mushaf) => mushaf.slug === chosen),
    0,
  );

  return (
    <Screen header={<Header title={t('mushaf.choiceTitle')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Strip count={PRINTS.length} start={start} screen={screen} card={card}>
          {PRINTS.map((mushaf) => {
            // Prints other than the 1441 download when first chosen, then become the choice.
            const absent =
              isDownloadedPrint(mushaf.font) && !installed.includes(mushaf.font)
                ? mushaf.font
                : null;
            return (
              <PrintCard
                key={mushaf.slug}
                mushaf={mushaf}
                width={card}
                look={look}
                selected={mushaf.slug === chosen}
                absent={absent}
                onChoose={() => {
                  if (mushaf.slug === chosen) return;
                  haptic.tick();
                  if (!absent) return update({ mushaf: mushaf.slug });
                  downloadPrintNow(absent)
                    .then(() => update({ mushaf: mushaf.slug }))
                    .catch(() => notice(t('mushaf.choiceTitle'), t('mushaf.printFailed')));
                }}
              />
            );
          })}
        </Strip>
      </Reveal>
      <Reveal index={1}>
        <Group style={styles.after}>
          <ListRow
            title={t('settings.tajweed')}
            subtitle={colourless ? t('settings.tajweedPrintUnavailable') : undefined}
            end={
              <Switch
                value={tajweed && !colourless}
                onChange={(on) => update({ tajweed: on })}
                label={t('settings.tajweed')}
                disabled={colourless}
              />
            }
          />
          <ListRow title={t('guide.title')} chevron onPress={() => router.push('/guide')} />
        </Group>
      </Reveal>
    </Screen>
  );
}

/**
 * One print: its name, a page of it drawn large, what sets it apart, its pages and lines. A print
 * not on the device shows its size in place of the page, and how far its download has come.
 */
function PrintCard({
  mushaf,
  width,
  look,
  selected,
  absent,
  onChoose,
}: {
  mushaf: MushafInfo;
  width: number;
  look: Look;
  selected: boolean;
  absent: DownloadedPrint | null;
  onChoose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const share = usePrintShare(absent ?? 'qcf-v1');
  const page = width - 2 * space.sm;

  const name = printName(mushaf.slug);
  const about = printAbout(mushaf.slug);
  const shape = t('mushaf.shape', {
    pages: t('units.pages', { count: mushaf.pages, value: formatAppNumber(mushaf.pages) }),
    lines: t('mushaf.lines', { count: mushaf.lines, value: formatAppNumber(mushaf.lines) }),
  });
  return (
    <View style={[styles.column, { width }]}>
      <Text variant="surah" tone={selected ? 'brass' : 'ink'} style={styles.centred}>
        {name}
      </Text>
      <Tap
        feedback="sink"
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={[name, about, shape].join(t('log.listSeparator'))}
        onPress={onChoose}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: selected ? colors.brass : colors.hairline,
            borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
          },
        ]}
      >
        {absent ? (
          <View
            style={[
              styles.absent,
              {
                width: page,
                height: Math.round(page * PAGE_RATIO),
                backgroundColor: colors.ground,
              },
            ]}
          >
            {share === null ? (
              <Icon name="download" color={colors.brass} size={32} />
            ) : (
              <DownloadRing share={share} label={name} />
            )}
            <Text variant="label" tone="ink2">
              {share === null
                ? t('mushaf.downloadPrint')
                : t('heart.percent', { value: Math.floor(share * 100) })}
            </Text>
            <Text variant="caption" tone="ink3">
              {t('tafsirs.megabytes', { size: formatAppNumber(PRINT_MEGABYTES[absent]) })}
            </Text>
          </View>
        ) : (
          <PagePicture mushaf={mushaf} width={page} look={look} />
        )}
      </Tap>
      <Text variant="caption" tone="ink2" style={styles.centred}>
        {about}
      </Text>
      <Text variant="caption" tone="ink3" style={styles.centred}>
        {shape}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: space.sm },
  centred: { textAlign: 'center' },
  card: { borderRadius: radius.card, padding: space.sm },
  absent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    borderRadius: radius.button,
  },
  after: { marginTop: space.lg },
});
