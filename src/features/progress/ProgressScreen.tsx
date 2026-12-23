// تقدّمك (docs/decisions.md#structure, §7): the Progress tab, in three views: an overview, the activity
// over time, and the history of every sitting. Built from the statistics and history screens
// as they are; their redesign comes in part 5.

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { HistoryList } from '@/features/history/HistoryScreen';
import { InsightsSections } from '@/features/insights/InsightsScreen';
import { SettingsButton } from '@/features/settings/SettingsButton';
import { Header } from '@/ui/Header';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { layout, space } from '@/ui/tokens';
import { useWindowClass } from '@/ui/windowClass';

type View_ = 'overview' | 'activity' | 'history';

export function ProgressScreen() {
  const { t } = useTranslation();
  const [view, setView] = useState<View_>('overview');
  // The overview and the activity spread into columns on a tablet; the history stays a column.
  const compact = useWindowClass() === 'compact';
  const wide = view !== 'history' && !compact;
  const header = (
    <>
      <Header variant="root" title={t('tabs.progress')} end={<SettingsButton />} />
      <View style={[styles.views, !wide && styles.column]}>
        <Segmented<View_>
          value={view}
          onChange={setView}
          options={[
            { key: 'overview', label: t('progress.overview') },
            { key: 'activity', label: t('progress.activity') },
            { key: 'history', label: t('progress.history') },
          ]}
        />
      </View>
    </>
  );
  return (
    <Screen inTabs header={header} scroll={view !== 'history'} fill wide={wide}>
      {view === 'history' ? <HistoryList /> : <InsightsSections key={view} part={view} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  views: { paddingHorizontal: layout.gutter, paddingBottom: space.md },
  column: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
});
