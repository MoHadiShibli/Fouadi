import { I18nManager, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/**
 * Points forward in reading order: right in English, left in Arabic; with
 * `reverse`, back along it. Drawn rather than typed, so bidi mirroring of ‹ ›
 * can never flip it the wrong way.
 */
export function Chevron({
  color,
  size = 14,
  reverse = false,
}: {
  color: string;
  size?: number;
  reverse?: boolean;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={I18nManager.isRTL !== reverse ? styles.mirrored : undefined}
    >
      <Path
        d="M9 5l7 7-7 7"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  mirrored: { transform: [{ scaleX: -1 }] },
});
