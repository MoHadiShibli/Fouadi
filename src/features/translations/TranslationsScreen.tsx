// Settings → «الترجمات» (docs/decisions.md#screens): the translations under the ayat, ticked and in
// the order chosen, moved with arrows; those on this device, with their updates and removal; and
// QuranEnc's list folded by language, each with its count, to download more, a ring filling while
// one comes. Each download names QuranEnc.com and its version, as QuranEnc's terms ask.

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { BUNDLED_TRANSLATIONS, DOWNLOAD_PREFIX, shownTranslations } from '@/features/study/books';
import { appLanguage, formatAppNumber } from '@/i18n';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import {
  availableTranslations,
  download,
  remove,
  useBusy,
  useInstalled,
  useShare,
} from '@/state/translations';
import { fetchCatalogue } from '@/storage/translationsDevice';
import { Reveal } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { Checkbox } from '@/ui/Checkbox';
import { haptic } from '@/ui/haptics';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { notice } from '@/ui/notice';
import { Screen } from '@/ui/Screen';
import { SearchField } from '@/ui/SearchField';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

import { byLanguage, titleParts, updatesFor, type CatalogueEntry } from './catalogue';

type Catalogue =
  | { readonly status: 'loading' }
  | { readonly status: 'failed' }
  | { readonly status: 'ready'; readonly entries: readonly CatalogueEntry[] };

export function TranslationsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const installed = useInstalled();
  const busy = useBusy();
  const [catalogue, setCatalogue] = useState<Catalogue>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let live = true;
    fetchCatalogue(language).then(
      (entries) => live && setCatalogue({ status: 'ready', entries }),
      () => live && setCatalogue({ status: 'failed' }),
    );
    return () => {
      live = false;
    };
  }, [attempt, language]);

  const shown = shownTranslations(
    preferences.translations,
    language,
    availableTranslations(installed),
  );
  const toggle = (id: string) => {
    haptic.tick();
    update({
      translations: shown.includes(id) ? shown.filter((item) => item !== id) : [...shown, id],
    });
  };
  const move = (id: string, by: -1 | 1) => {
    const from = shown.indexOf(id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= shown.length) return;
    const next = [...shown];
    [next[from], next[to]] = [next[to]!, next[from]!];
    haptic.tick();
    update({ translations: next });
  };

  // Every translation that can show: the two in the app, then those downloaded.
  const downloads = installed.map((item) => `${DOWNLOAD_PREFIX}${item.key}`);
  const choices = [
    ...shown,
    ...[...BUNDLED_TRANSLATIONS, ...downloads].filter((id) => !shown.includes(id)),
  ];
  const named = (id: string) => {
    if (id === 'sahih-en') return { title: t('study.saheeh'), language: t('translations.english') };
    if (id === 'mukhtasar-en') {
      return { title: t('study.mukhtasarEn'), language: t('translations.english') };
    }
    const item = installed.find((candidate) => `${DOWNLOAD_PREFIX}${candidate.key}` === id);
    const parts = titleParts(item?.title ?? id);
    return { title: parts.translator, language: parts.language };
  };

  const entries = catalogue.status === 'ready' ? catalogue.entries : [];
  const updates = updatesFor(entries, installed);
  const onDevice = new Set(installed.map((item) => item.key));
  const searching = query.trim() !== '';
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matching = entries.filter(
      (entry) =>
        !onDevice.has(entry.key) && (needle === '' || entry.title.toLowerCase().includes(needle)),
    );
    return byLanguage(matching, language === 'en' ? 'en' : 'ar');
    // onDevice is derived from installed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, installed, query, language]);

  const get = (entry: CatalogueEntry) => {
    download(entry).catch(() => notice(t('translations.failed'), t('translations.failedHint')));
  };
  const confirmRemove = (key: string, title: string) =>
    Alert.alert(t('translations.removeTitle', { title }), undefined, [
      { text: t('translations.cancel'), style: 'cancel' },
      {
        text: t('translations.remove'),
        style: 'destructive',
        onPress: () => {
          update({ translations: shown.filter((item) => item !== `${DOWNLOAD_PREFIX}${key}`) });
          void remove(key);
        },
      },
    ]);
  const fold = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <Screen header={<Header title={t('settings.translations')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Group label={t('translations.shown')}>
          {choices.map((id) => {
            const { title, language: tongue } = named(id);
            const place = shown.indexOf(id);
            return (
              <ListRow
                key={id}
                title={title}
                subtitle={tongue}
                icon={<Checkbox state={place >= 0 ? 'all' : 'none'} />}
                checked={place >= 0}
                end={
                  place >= 0 && shown.length > 1 ? (
                    <Order
                      title={title}
                      first={place === 0}
                      last={place === shown.length - 1}
                      onMove={(by) => move(id, by)}
                    />
                  ) : undefined
                }
                onPress={() => toggle(id)}
              />
            );
          })}
        </Group>
      </Reveal>

      {installed.length > 0 && (
        <Reveal index={1}>
          <Group label={t('translations.downloaded')} style={styles.gap}>
            {installed.map((item) => {
              const entry = entries.find((candidate) => candidate.key === item.key);
              const stale = updates.includes(item.key) && entry;
              const { translator, language: tongue } = titleParts(item.title);
              return (
                <ListRow
                  key={item.key}
                  title={translator}
                  subtitle={[tongue, t('translations.version', { version: item.version })].join(
                    t('log.listSeparator'),
                  )}
                  end={
                    <View style={styles.ends}>
                      {busy.includes(item.key) ? (
                        <Downloading id={item.key} title={translator} />
                      ) : (
                        stale && (
                          <Tap accessibilityRole="button" hitSlop={8} onPress={() => get(entry)}>
                            <Text variant="label" tone="brass">
                              {t('translations.update')}
                            </Text>
                          </Tap>
                        )
                      )}
                      <Tap
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() => confirmRemove(item.key, item.title)}
                      >
                        <Text variant="label" tone="ink3">
                          {t('translations.remove')}
                        </Text>
                      </Tap>
                    </View>
                  }
                />
              );
            })}
          </Group>
        </Reveal>
      )}

      <Reveal index={2}>
        <View style={[styles.available, styles.gap]}>
          <Text variant="label" tone="ink3" style={styles.label}>
            {t('translations.available')}
          </Text>
          {catalogue.status === 'failed' && (
            <View style={styles.failed}>
              <Text variant="body" tone="ink3">
                {t('translations.catalogueFailed')}
              </Text>
              <Button
                variant="secondary"
                label={t('mushaf.retry')}
                onPress={() => {
                  setCatalogue({ status: 'loading' });
                  setAttempt((n) => n + 1);
                }}
              />
            </View>
          )}
          {catalogue.status === 'ready' && (
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder={t('translations.search')}
              clearLabel={t('fihris.clear')}
            />
          )}
        </View>
      </Reveal>
      {catalogue.status === 'loading' && <Placeholder />}
      {groups.length > 0 && (
        <Group style={styles.languages}>
          {groups.flatMap((group) => {
            const tongue = titleParts(group.entries[0]!.title).language;
            const unfolded = searching || open.has(group.language);
            return [
              <ListRow
                key={group.language}
                title={tongue}
                value={formatAppNumber(group.entries.length)}
                end={<Icon name={unfolded ? 'up' : 'down'} color={colors.ink3} size={20} />}
                accessibilityLabel={t(unfolded ? 'translations.fold' : 'translations.open', {
                  language: tongue,
                })}
                onPress={searching ? undefined : () => fold(group.language)}
              />,
              ...(unfolded
                ? group.entries.map((entry) => {
                    const { translator } = titleParts(entry.title);
                    return (
                      <ListRow
                        key={entry.key}
                        title={translator}
                        subtitle={t('translations.version', { version: entry.version })}
                        icon={<View style={styles.indent} />}
                        end={
                          busy.includes(entry.key) ? (
                            <Downloading id={entry.key} title={translator} />
                          ) : (
                            <Tap accessibilityRole="button" hitSlop={8} onPress={() => get(entry)}>
                              <Text variant="label" tone="brass">
                                {t('translations.download')}
                              </Text>
                            </Tap>
                          )
                        }
                      />
                    );
                  })
                : []),
            ];
          })}
        </Group>
      )}
      <Text variant="caption" tone="ink3" style={styles.credit}>
        {t('translations.credit')}
      </Text>
    </Screen>
  );
}

/** Two arrows that move a shown book earlier or later under the ayat (tafsirs use them too). */
export function Order({
  title,
  first,
  last,
  onMove,
}: {
  title: string;
  first: boolean;
  last: boolean;
  onMove: (by: -1 | 1) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const arrow = (by: -1 | 1, off: boolean) => (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={t(by < 0 ? 'translations.earlier' : 'translations.later', { title })}
      accessibilityState={{ disabled: off }}
      disabled={off}
      hitSlop={6}
      onPress={() => onMove(by)}
      style={styles.arrow}
    >
      <Icon
        name={by < 0 ? 'up' : 'down'}
        color={off ? `${colors.ink3}55` : colors.brass}
        size={22}
      />
    </Tap>
  );
  return (
    <View style={styles.ends}>
      {arrow(-1, first)}
      {arrow(1, last)}
    </View>
  );
}

function Downloading({ id, title }: { id: string; title: string }) {
  const { t } = useTranslation();
  return <DownloadRing share={useShare(id)} label={t('translations.downloading', { title })} />;
}

/** A ring filling as a download comes; a spinner until its size is known. */
export function DownloadRing({ share, label }: { share: number | null; label: string }) {
  const { colors } = useTheme();
  if (share === null) return <ActivityIndicator color={colors.brass} accessibilityLabel={label} />;
  const radius = (RING - RING_STROKE) / 2;
  const around = 2 * Math.PI * radius;
  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
    >
      <Svg width={RING} height={RING}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={radius}
          stroke={colors.hairline}
          strokeWidth={RING_STROKE}
          fill="none"
        />
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={radius}
          stroke={colors.brass}
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={`${around} ${around}`}
          strokeDashoffset={around * (1 - share)}
          fill="none"
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
    </View>
  );
}

const RING = 24;
const RING_STROKE = 2.5;

/** Rows shaped like the list's while QuranEnc's list loads. */
function Placeholder() {
  const { colors } = useTheme();
  return (
    <Group style={styles.languages}>
      {[0.55, 0.4, 0.62, 0.48].map((share, index) => (
        <View key={index} style={styles.placeholder}>
          <View
            style={[styles.bar, { width: `${share * 100}%`, backgroundColor: colors.hairline }]}
          />
          <View style={[styles.bar, styles.short, { backgroundColor: colors.hairline }]} />
        </View>
      ))}
    </Group>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: space.xl },
  languages: { marginTop: space.sm },
  ends: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  arrow: { padding: 2 },
  indent: { width: space.md },
  available: { paddingHorizontal: layout.gutter, gap: space.sm },
  label: { paddingHorizontal: space.xs },
  failed: { gap: space.md },
  credit: { paddingHorizontal: layout.gutter, paddingVertical: space.xl },
  placeholder: { gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.md },
  bar: { height: 12, borderRadius: 6 },
  short: { width: '22%', height: 10 },
});
