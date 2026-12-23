// A panel's frame on a tablet (docs/decisions.md#tablets). A phone's panels are native bottom sheets; from
// 600 dp a panel is a centred dialog over the dimmed page, and from 1024 dp the surah, the ayah and
// about the surah open as a panel beside the content instead. A tap outside or Back closes it.
// Inside a frame a panel takes the frame's height and draws no grab bar (nothing is dragged).

import { router } from 'expo-router';
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from './theme';
import { radius, space } from './tokens';

/** A frame's room for a panel's content: its tallest and its width. */
const Frame = createContext<{ maxHeight: number; width: number } | null>(null);

/** How tall a panel's content may grow: its frame's height, or most of a phone's screen. */
export function useSheetMaxHeight(): number {
  const framed = useContext(Frame);
  const { height } = useWindowDimensions();
  return framed?.maxHeight ?? height * 0.92;
}

/** How wide a panel is: its frame's width, or the screen's (a bottom sheet is as wide). */
export function useSheetWidth(): number {
  const framed = useContext(Frame);
  const { width } = useWindowDimensions();
  return framed?.width ?? width;
}

/** Whether the page is drawn in a tablet's frame (it then sits below the status bar already). */
export function useInFrame(): boolean {
  return useContext(Frame) !== null;
}

/** The bar at a bottom sheet's top that shows it can be dragged; none in a tablet's frame. */
export function SheetGrabber() {
  const { colors } = useTheme();
  if (useContext(Frame) !== null) return null;
  return <View style={[styles.grabber, { backgroundColor: `${colors.ink3}66` }]} />;
}

/** A dialog's widest. */
const DIALOG = 640;
/** A side panel's width. */
const SIDE = 440;

export function SheetFrame({
  children,
  side,
  closeLabel,
}: {
  children: ReactNode;
  /** Beside the content (a tablet on its side) rather than in the middle. */
  side: boolean;
  closeLabel: string;
}) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const maxHeight = side
    ? height - insets.top - insets.bottom - 2 * space.lg
    : Math.min(height - insets.top - insets.bottom - 2 * space.xl, height * 0.88);
  const cardWidth = side ? SIDE : Math.min(DIALOG, width - 2 * space.xl);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        onPress={() => router.back()}
        style={[StyleSheet.absoluteFill, { backgroundColor: side ? '#0000004D' : '#00000073' }]}
      />
      <View
        pointerEvents="box-none"
        style={[
          side ? styles.sideWrap : styles.centreWrap,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              width: cardWidth,
              maxHeight,
            },
            side && { height: maxHeight },
          ]}
        >
          <Frame.Provider value={{ maxHeight, width: cardWidth }}>{children}</Frame.Provider>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2 },
  centreWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  // At the end edge: beside the content, across from the rail on the reading side.
  sideWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: space.lg,
  },
  card: {
    borderRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingTop: space.lg,
  },
});
