// «أرسل ملاحظاتك»: the learner writes to the support inbox from here, with no mail app and no
// account. Only the note itself is asked for; what goes with it is said under the boxes. Sent with
// no connection, it waits on the device (state/feedback).

import Constants from 'expo-constants';
import { useRef, useState, type ComponentRef, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  type TextInputProps,
} from 'react-native';

import { FEEDBACK_KINDS, FEEDBACK_MAX, sendFeedback, type FeedbackKind } from '@/state/feedback';
import { ActionBar, EmptyState, Reveal } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { Screen } from '@/ui/Screen';
import { MAX_FONT_SCALE, Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fonts, layout, radius, space, target } from '@/ui/tokens';

/** What goes with the note: Fouadi's version and the phone's model. */
const ABOUT = [
  `Fouadi ${Constants.expoConfig?.version ?? ''}`,
  Platform.OS === 'android' ? Platform.constants.Model : Platform.OS,
].join(', ');

export function FeedbackScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [text, setText] = useState('');
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'writing' | 'sending' | 'sent' | 'waiting'>('writing');
  const box = useRef<ComponentRef<typeof TextInput>>(null);

  const send = async () => {
    if (text.trim() === '') {
      box.current?.focus();
      return;
    }
    Keyboard.dismiss();
    setState('sending');
    const note = { kind, text: text.trim(), email: email.trim(), about: ABOUT };
    // It could not even be kept on the device: what was written stays in its box.
    const result = await sendFeedback(note).catch(() => null);
    if (result === null) {
      setState('writing');
      return;
    }
    const next = result ? 'sent' : 'waiting';
    setState(next);
    AccessibilityInfo.announceForAccessibility(t(`feedback.${next}`));
  };

  const header = <Header title={t('settings.feedback')} backLabel={t('history.back')} />;
  if (state === 'sent' || state === 'waiting') {
    return (
      <Screen header={header} fill>
        <EmptyState
          art={
            state === 'sent' ? (
              <Icon name="check" color={colors.done} size={40} />
            ) : (
              <Icon name="mail" color={colors.ink3} size={40} />
            )
          }
          title={t(`feedback.${state}`)}
        />
      </Screen>
    );
  }
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Screen
        header={header}
        contentStyle={styles.content}
        footer={
          <ActionBar>
            {state === 'sending' ? (
              <ActivityIndicator color={colors.brass} style={styles.sending} />
            ) : (
              <Button label={t('feedback.send')} onPress={() => void send()} style={styles.flex} />
            )}
          </ActionBar>
        }
      >
        <Reveal index={0} style={styles.kinds}>
          {FEEDBACK_KINDS.map((option) => (
            <Chip
              key={option}
              label={t(`feedback.kind.${option}`)}
              selected={kind === option}
              onPress={() => setKind(option)}
            />
          ))}
        </Reveal>
        <Reveal index={1}>
          <Field
            ref={box}
            label={t('feedback.text')}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={FEEDBACK_MAX}
            style={styles.note}
          />
        </Reveal>
        <Reveal index={2} style={styles.last}>
          <Field
            label={t('feedback.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={200}
          />
          <Text variant="caption" tone="ink3">
            {t('feedback.about')}
          </Text>
        </Reveal>
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** A box to write in: the search field's ring, brighter while it has focus. */
function Field({
  label,
  style,
  ...props
}: TextInputProps & {
  readonly label: string;
  readonly ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholder={label}
      placeholderTextColor={colors.ink3}
      accessibilityLabel={label}
      selectionColor={colors.brass}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.field,
        {
          color: colors.ink,
          backgroundColor: colors.surface,
          borderColor: `${colors.brass}${focused ? '99' : '57'}`,
        },
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space.sm, gap: space.lg },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  field: {
    minHeight: target.min,
    borderRadius: radius.chip,
    borderWidth: 1,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontFamily: fonts.text,
    fontSize: 15,
  },
  note: { minHeight: 180, textAlignVertical: 'top' },
  last: { gap: space.sm },
  // As tall as the button it stands in for.
  sending: { flex: 1, minHeight: target.min },
});
