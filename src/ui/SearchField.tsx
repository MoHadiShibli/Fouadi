// A search box: a brass-ringed field with its magnifier and a clear button, the
// ring brightening while it has focus. Used by the heart's surah list and the فهرس.

import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Text } from './Text';
import { useTheme } from './theme';
import { fonts, radius, space } from './tokens';

export function SearchField({
  value,
  onChange,
  placeholder,
  clearLabel,
  onSubmit,
  onFocusChange,
  end,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  /** Called when the keyboard's search key is pressed. */
  onSubmit?: () => void;
  /** Hears the field taking and losing focus. */
  onFocusChange?: (focused: boolean) => void;
  /** A control at the field's end, beyond a hairline: the surah list's order. */
  end?: ReactNode;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.field,
        {
          backgroundColor: colors.surface,
          borderColor: `${colors.brass}${focused ? '99' : '57'}`,
        },
      ]}
    >
      <SearchIcon color={colors.brass} />
      <TextInput
        value={value}
        onChangeText={onChange}
        onFocus={() => {
          setFocused(true);
          onFocusChange?.(true);
        }}
        onBlur={() => {
          setFocused(false);
          onFocusChange?.(false);
        }}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.ink3}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={placeholder}
        selectionColor={colors.brass}
        style={[styles.input, { color: colors.ink }]}
      />
      {value !== '' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={10}
          onPress={() => onChange('')}
        >
          <Text variant="caption" tone="ink3">
            ✕
          </Text>
        </Pressable>
      )}
      {end !== undefined && (
        <>
          <View style={[styles.rule, { backgroundColor: colors.hairline }]} />
          {end}
        </>
      )}
    </View>
  );
}

function SearchIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Circle cx={10.5} cy={10.5} r={6.5} stroke={color} strokeWidth={2.2} fill="none" />
      <Path d="M15.5 15.5L21 21" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.chip,
    borderWidth: 1,
    paddingHorizontal: space.md,
    minHeight: 46,
  },
  input: { flex: 1, fontFamily: fonts.text, fontSize: 15, paddingVertical: space.sm },
  rule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: space.sm },
});
