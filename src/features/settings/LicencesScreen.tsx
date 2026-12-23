// «تراخيص البرمجيات» (a release requirement: an "Open source and licences" screen):
// every package the app is built with and its licence, from src/content/licences.json
// (scripts/content/licences.mjs). A row opens the package's page.

import { useTranslation } from 'react-i18next';
import { FlatList, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import LICENCES from '@/content/licences.json';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { ListRow } from '@/ui/List';
import { FadingList, Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

interface Licence {
  readonly name: string;
  readonly version: string;
  readonly licence: string | null;
}

export function LicencesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Screen
      scroll={false}
      header={<Header title={t('licences.title')} backLabel={t('history.back')} />}
    >
      <FadingList>
        {(onScroll) => (
          <FlatList
            onScroll={onScroll}
            scrollEventThrottle={16}
            data={LICENCES as readonly Licence[]}
            keyExtractor={(item) => `${item.name}@${item.version}`}
            ListHeaderComponent={
              <Text variant="body" tone="ink2" style={styles.intro}>
                {t('licences.intro', { count: LICENCES.length })}
              </Text>
            }
            ItemSeparatorComponent={() => (
              <View style={[styles.divider, { backgroundColor: colors.hairline }]} />
            )}
            renderItem={({ item }) => (
              <ListRow
                // Latin names and numbers, apart from Arabic punctuation that would reorder them.
                title={`${item.name} ${item.version}`}
                subtitle={item.licence ?? t('licences.unknown')}
                end={<Icon name="external" color={colors.ink3} size={18} />}
                accessibilityLabel={`${item.name}، ${t('sources.open')}`}
                // No browser to open it with is not worth an error here.
                onPress={() =>
                  void Linking.openURL(`https://www.npmjs.com/package/${item.name}`).catch(
                    () => undefined,
                  )
                }
              />
            )}
            contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xxl }]}
            initialNumToRender={20}
          />
        )}
      </FadingList>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: layout.gutter },
  intro: { paddingBottom: space.lg },
  divider: { height: StyleSheet.hairlineWidth },
});
