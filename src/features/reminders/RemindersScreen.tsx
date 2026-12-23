// Settings → التذكيرات: the daily reminder, encouragement and the streak guard, each its own row
// with a switch at its end (docs/decisions.md#screens), off until the learner turns it on, which is where the device's permission is asked
// for (refused, it goes back to off and says why). Changes are planned at once.

import { useTranslation } from 'react-i18next';

import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { ENCOURAGEMENT_DEFAULT, ENCOURAGEMENT_MAX } from '@/storage/preferences';
import { Reveal } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Group, ListRow } from '@/ui/List';
import { notice } from '@/ui/notice';
import { Switch } from '@/ui/Switch';
import { Screen } from '@/ui/Screen';
import { Stepper } from '@/ui/Stepper';

import { ReminderSetting } from './ReminderSetting';
import { syncEncouragement, syncStreakGuard } from './sync';

export function RemindersScreen() {
  const { t } = useTranslation();
  return (
    <Screen header={<Header title={t('reminders.title')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Group>
          <ReminderSetting />
          <EncouragementSetting />
          <StreakGuardSetting />
        </Group>
      </Reveal>
    </Screen>
  );
}

/** Runs a sync; a refusal turns the setting back off, with the reason. */
function useApply() {
  const { t } = useTranslation();
  return (sync: () => Promise<string>, revert: () => void) =>
    sync().then(
      (result) => {
        if (result !== 'denied') return;
        revert();
        notice(t('reminders.title'), t('reminder.denied'));
      },
      () => notice(t('reminders.title'), t('reminder.failed')),
    );
}

export function EncouragementSetting() {
  const { t } = useTranslation();
  const { encouragementPerDay } = usePreferences();
  const update = useUpdatePreferences();
  const apply = useApply();
  const set = (perDay: number, ask: boolean) => {
    update({ encouragementPerDay: perDay });
    void apply(
      () => syncEncouragement(ask),
      () => update({ encouragementPerDay: 0 }),
    );
  };
  return (
    <ListRow
      title={t('encouragement.settingTitle')}
      subtitle={t('encouragement.settingHint')}
      end={
        <Switch
          value={encouragementPerDay > 0}
          onChange={(on) => set(on ? ENCOURAGEMENT_DEFAULT : 0, on)}
          label={t('encouragement.settingTitle')}
        />
      }
      below={
        encouragementPerDay > 0 ? (
          <Stepper
            size="compact"
            min={1}
            max={ENCOURAGEMENT_MAX}
            value={encouragementPerDay}
            onChange={(perDay) => set(perDay, false)}
            format={(perDay) => t('encouragement.perDay', { count: perDay })}
            stretch
            increaseLabel={t('encouragement.more')}
            decreaseLabel={t('encouragement.fewer')}
          />
        ) : undefined
      }
    />
  );
}

export function StreakGuardSetting() {
  const { t } = useTranslation();
  const { streakGuard } = usePreferences();
  const update = useUpdatePreferences();
  const apply = useApply();
  return (
    <ListRow
      title={t('streakGuard.settingTitle')}
      subtitle={t('streakGuard.settingHint')}
      end={
        <Switch
          value={streakGuard}
          onChange={(on) => {
            update({ streakGuard: on });
            void apply(
              () => syncStreakGuard(on),
              () => update({ streakGuard: false }),
            );
          }}
          label={t('streakGuard.settingTitle')}
        />
      }
    />
  );
}
