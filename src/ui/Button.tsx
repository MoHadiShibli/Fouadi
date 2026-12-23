// Buttons: a filled brass primary (one per screen,
// e.g. "Log a review"), an outlined secondary, and a quiet brass link that can
// point forward in reading order ("Open the heart ›").

import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Chevron } from './Chevron';
import { Tap } from './Tap';
import { Text } from './Text';
import { useLite } from './lite';
import { useTheme } from './theme';
import { radius, space, target } from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

export interface ButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
  /** Adds a chevron pointing forward in reading order. */
  readonly forward?: boolean;
  /** Overrides the label colour, for the rare destructive action. */
  readonly textColor?: string;
  readonly accessibilityHint?: string;
  readonly style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  forward = false,
  textColor,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors, ornament } = useTheme();
  const lite = useLite();
  const tone = textColor ?? (variant === 'primary' ? colors.onBrass : colors.brass);

  return (
    <Tap
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        variant === 'primary' && [
          styles.primary,
          {
            backgroundColor: colors.brass,
            backgroundImage: lite ? undefined : ornament.accentImage,
          },
        ],
        variant === 'secondary' && [styles.secondary, { borderColor: colors.brass }],
        variant === 'quiet' && styles.quiet,
        disabled && styles.disabled,
        style,
      ]}
    >
      {/* One line on any screen: a label too long for a small one shrinks a little, never wraps. */}
      <Text
        variant={variant === 'primary' ? 'action' : 'label'}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={{ color: tone }}
      >
        {label}
      </Text>
      {forward && <Chevron color={tone} size={13} />}
    </Tap>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: target.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  primary: { minHeight: 52, borderRadius: radius.button, paddingHorizontal: space.xl },
  secondary: { borderRadius: radius.button, borderWidth: 1, paddingHorizontal: space.xl },
  quiet: { paddingHorizontal: space.xs },
  disabled: { opacity: 0.4 },
});
