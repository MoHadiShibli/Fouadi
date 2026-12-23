// The daily reminder's setting, as its own row (docs/decisions.md#screens: on and off is a switch,
// at the row's end; the times sit below it while it is on). Turning it on is where the
// device's permission is asked for; if it is refused the setting goes back to off
// and says why. Changing the time takes effect at once and is saved to the device
// in the background, so a quick run of steps never waits.

import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { Chip } from '@/ui/Chip';
import { ListRow } from '@/ui/List';
import { notice } from '@/ui/notice';
import { Switch } from '@/ui/Switch';
import { Stepper } from '@/ui/Stepper';
import { space } from '@/ui/tokens';

import { LAST_STEP, STEP_MINUTES, timeOfStep } from './clock';
import { clockLabel } from './label';
import { cancelReminder, scheduleReminder } from './reminders';

/** Early morning, morning, afternoon, evening, night. */
const PRESETS = [5 * 60, 8 * 60, 13 * 60, 18 * 60, 21 * 60] as const;
const DEFAULT_TIME = 8 * 60;

export function ReminderSetting() {
  const { t } = useTranslation();
  const { reminderTime } = usePreferences();
  const update = useUpdatePreferences();

  const refused = () => {
    update({ reminderTime: null });
    notice(t('reminder.title'), t('reminder.denied'));
  };
  const failed = () => notice(t('reminder.title'), t('reminder.failed'));

  const turnOn = async () => {
    try {
      if ((await scheduleReminder(DEFAULT_TIME, true)) === 'denied') refused();
      else update({ reminderTime: DEFAULT_TIME });
    } catch {
      failed();
    }
  };

  const turnOff = () => {
    update({ reminderTime: null });
    void cancelReminder().catch(() => undefined);
  };

  const change = (minutes: number) => {
    update({ reminderTime: minutes });
    scheduleReminder(minutes, false).then(
      (result) => {
        if (result === 'denied') refused();
      },
      () => failed(),
    );
  };

  const times = reminderTime !== null && (
    <View style={styles.setting}>
      <View style={styles.chips}>
        {PRESETS.map((preset) => (
          <Chip
            key={preset}
            fill
            label={clockLabel(preset)}
            selected={reminderTime === preset}
            onPress={() => change(preset)}
          />
        ))}
      </View>
      <Stepper
        size="compact"
        min={0}
        max={LAST_STEP}
        value={Math.round(reminderTime / STEP_MINUTES)}
        onChange={(step) => change(timeOfStep(step))}
        format={(step) => clockLabel(timeOfStep(step))}
        stretch
        increaseLabel={t('reminder.later')}
        decreaseLabel={t('reminder.earlier')}
      />
    </View>
  );
  return (
    <ListRow
      title={t('reminder.title')}
      end={
        <Switch
          value={reminderTime !== null}
          onChange={(on) => (on ? void turnOn() : turnOff())}
          label={t('reminder.title')}
        />
      }
      below={times || undefined}
    />
  );
}

const styles = StyleSheet.create({
  setting: { gap: space.md },
  chips: { flexDirection: 'row', gap: space.sm },
});
