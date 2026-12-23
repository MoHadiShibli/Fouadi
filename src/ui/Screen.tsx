// The frame every full screen is built in: the ground with its corner pattern, a fixed header, one
// scrolling column of content `layout.gutter` from the edges, and an optional
// action bar pinned at the bottom. Short content can be asked to fill the page
// (`fill`), so an empty state or a step sits in the middle instead of floating
// at the top of a blank screen. Content scrolling under the header fades into the page, a list with
// its own scrolling too, through useScreenFade.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageCorner, PageFade } from './Ornament';
import { useTheme } from './theme';
import { layout, space } from './tokens';
import { useWindowClass } from './windowClass';

type OnScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

interface FadeControl {
  readonly onScroll: OnScroll;
  /** Where the list's top lies below the screen's: the fade lies there. */
  readonly setTop: (y: number) => void;
  readonly reset: () => void;
}

const ScreenFade = createContext<FadeControl | null>(null);

/** How wide the page's content may be: the column's 560 dp, or none on a wide page (§9). */
const ContentWidth = createContext<number | undefined>(layout.maxWidth);

/** The page's content width, for what lines up with it (the header, the action bar). */
export function useContentWidth(): number | undefined {
  return useContext(ContentWidth);
}

/** A page built without Screen whose content runs the window's width (the heart, the Mushaf). */
export function WideContent({ children }: { children: ReactNode }) {
  return <ContentWidth.Provider value={undefined}>{children}</ContentWidth.Provider>;
}

/**
 * For a list with its own scrolling in a Screen (`scroll={false}`), wherever it starts: put `ref`
 * and `onLayout` on a view holding it, and `onScroll` on the list, so what passes under its top
 * fades as on every other page. Null outside a Screen.
 */
export function useScreenFade(): {
  ref: RefObject<ComponentRef<typeof View> | null>;
  onLayout: () => void;
  onScroll: OnScroll;
} | null {
  const control = useContext(ScreenFade);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const onLayout = useCallback(
    () => ref.current?.measureInWindow((_x, y) => control?.setTop(y)),
    [control],
  );
  // A list newly shown (another tab) starts at its top, faded or not as it is.
  useEffect(() => control?.reset(), [control]);
  return control ? { ref, onLayout, onScroll: control.onScroll } : null;
}

/**
 * Holds a list with its own scrolling in a Screen (`scroll={false}`), so what passes under its top
 * fades as on every other page: the list takes the `onScroll` it is given.
 */
export function FadingList({ children }: { children: (onScroll?: OnScroll) => ReactNode }) {
  const fade = useScreenFade();
  return (
    <View ref={fade?.ref} onLayout={fade?.onLayout} style={styles.flex}>
      {children(fade?.onScroll)}
    </View>
  );
}

export interface ScreenProps {
  readonly header?: ReactNode;
  readonly children: ReactNode;
  /** Pinned under the content: an ActionBar. */
  readonly footer?: ReactNode;
  /** Let the content grow to the page's height, so it can centre or push to the bottom. */
  readonly fill?: boolean;
  /** Content has its own scrolling (a list): render it as is, without a ScrollView. */
  readonly scroll?: boolean;
  /** The bottom is covered by the tab bar, which already keeps clear of the system bar. */
  readonly inTabs?: boolean;
  readonly contentStyle?: StyleProp<ViewStyle>;
  /** A page with views: a new key opens the content at its top. */
  readonly scrollKey?: string;
  /** Content as wide as the window, not the 560 dp column: Progress's columns on a tablet. */
  readonly wide?: boolean;
}

export function Screen({
  header,
  children,
  footer,
  fill = false,
  scroll = true,
  inTabs = false,
  contentStyle,
  scrollKey,
  wide = false,
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // A bottom tab bar keeps clear of the system bar; a tablet's rail does not (§9).
  const compact = useWindowClass() === 'compact';
  const onTabBar = inTabs && compact;
  const bottom = footer !== undefined || onTabBar ? space.xl : insets.bottom + space.xxl;
  // Where the content starts below the header: the fade lies over its top edge.
  const [top, setTop] = useState<number | null>(null);
  const onLayout = (event: LayoutChangeEvent) => setTop(event.nativeEvent.layout.y);
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrolled.set(event.contentOffset.y);
  });
  // A new view, or content that changes how it scrolls, starts unfaded.
  useEffect(() => scrolled.set(0), [scrollKey, scroll, scrolled]);
  // A list's own top, once it says where it is (useScreenFade); else the content's.
  const [listTop, setListTop] = useState<number | null>(null);
  // Stable for the screen's life, so a list does not take new handlers on every render.
  const [control] = useState<FadeControl>(() => ({
    onScroll: (event) => scrolled.set(event.nativeEvent.contentOffset.y),
    setTop: setListTop,
    reset: () => scrolled.set(0),
  }));
  return (
    <ContentWidth.Provider value={wide ? undefined : layout.maxWidth}>
      <View style={[styles.screen, { backgroundColor: colors.ground }]}>
        <PageCorner />
        {header}
        {scroll ? (
          <Animated.ScrollView
            key={scrollKey}
            onLayout={onLayout}
            onScroll={onScroll}
            scrollEventThrottle={16}
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              wide && styles.wide,
              { paddingBottom: bottom },
              fill && styles.fill,
              contentStyle,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </Animated.ScrollView>
        ) : (
          // A list keeps to the page's column too, in line with its header (tablets).
          <View
            onLayout={onLayout}
            style={[styles.flex, styles.content, wide && styles.wide, contentStyle]}
          >
            <ScreenFade.Provider value={control}>{children}</ScreenFade.Provider>
          </View>
        )}
        {(listTop ?? top) !== null && <PageFade top={(listTop ?? top)!} scrolled={scrolled} />}
        {footer}
      </View>
    </ContentWidth.Provider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  wide: { maxWidth: undefined },
  fill: { flexGrow: 1 },
});
