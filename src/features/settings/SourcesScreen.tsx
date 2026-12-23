// «المصادر»: every outside text, typeface and drawing the app uses, credited to
// whoever made it (src/content/sources.ts). A row opens the source's own site, marked as
// leaving the app; the software the app is built with has its own page of licences. The
// last line names the content database on the device, once it has opened.

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet } from 'react-native';

import { SOURCE_GROUPS, SOURCES, type Source } from '@/content/sources';
import { appNumberStyle } from '@/i18n';
import { localizeDigits } from '@/i18n/format';
import { useContent } from '@/state/contentStore';
import { Reveal } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

export function SourcesScreen() {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'en' ? 'en' : 'ar';
  const content = useContent();
  const { colors } = useTheme();

  // Digits as the learner chose them, the print's year among them.
  const subtitle = (source: Source): string => {
    const used = localizeDigits(source.used[language], appNumberStyle());
    return source.licence === undefined
      ? used
      : `${used}
${t('sources.licence', { licence: source.licence })}`;
  };

  return (
    <Screen
      header={<Header title={t('sources.title')} backLabel={t('history.back')} />}
      contentStyle={styles.content}
    >
      <Reveal index={0}>
        <Text variant="body" tone="ink2" style={styles.intro}>
          {t('sources.intro')}
        </Text>
      </Reveal>

      {SOURCE_GROUPS.map((group, index) => (
        <Reveal key={group} index={index + 1}>
          <Group label={t(`sources.${group}`)}>
            {SOURCES.filter((source) => source.group === group).map((source) => (
              <ListRow
                key={source.id}
                title={source.title[language]}
                subtitle={subtitle(source)}
                end={<Icon name="external" color={colors.ink3} size={18} />}
                accessibilityLabel={`${source.title[language]}، ${t('sources.open')}`}
                // No browser to open it with is not worth an error here.
                onPress={() => void Linking.openURL(source.url).catch(() => undefined)}
              />
            ))}
          </Group>
        </Reveal>
      ))}

      <Reveal index={SOURCE_GROUPS.length + 1}>
        <Group label={t('sources.software')}>
          <ListRow
            title={t('sources.licences')}
            chevron
            onPress={() => router.push('/settings/licences')}
          />
        </Group>
      </Reveal>

      {content.status !== 'opening' && (
        <Text variant="caption" tone="ink3" style={styles.version}>
          {content.status === 'ready'
            ? t('sources.content', { version: content.store.meta.contentVersion })
            : t('sources.contentFailed')}
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.sm, gap: layout.section },
  intro: { paddingHorizontal: layout.gutter },
  version: { textAlign: 'center', paddingHorizontal: layout.gutter },
});
