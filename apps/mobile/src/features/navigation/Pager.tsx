import type { Tabs } from 'expo-router';
import { useIsFocused } from 'expo-router';
import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Screen, ScreenContainer } from 'react-native-screens';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { StoneWall } from './Stone';

/** The tabs, from left to right. */
export const PAGES = ['index', 'collection', 'photo', 'defis', 'profil'] as const;
/**
 * The pages that a finger slides from one to the next. The map moves under the
 * finger, and the camera, between them, is only reached from the tab bar.
 */
export const SWIPED = ['collection', 'defis', 'profil'] as const;

const SWIPED_INDEXES: number[] = SWIPED.map((name) => PAGES.indexOf(name));
const NONE = -1;

// From the tab bar, a page slides in quickly and settles softly.
const SLIDE = { duration: 340, easing: Easing.out(Easing.cubic) };
// Let go by the finger, it keeps its speed and stops without a bounce.
const GLIDE = { damping: 32, stiffness: 260, mass: 1, overshootClamping: true };
// How far a finger moves sideways before the page follows it, unless it went
// up or down first: a list then scrolls as usual.
const SLOP = 14;
// Let go past this share of the screen, or faster than this, the next page comes.
const HALFWAY = 0.4;
const FLING = 450;
// Past the first and the last page, the finger only pulls a little.
const RESISTANCE = 0.28;

/** The page after this one, or before it, under the finger. */
function pageBeside(index: number, side: number): number {
  'worklet';
  return SWIPED_INDEXES[SWIPED_INDEXES.indexOf(index) + side] ?? NONE;
}

type Pager = {
  /** The page in place, and how far it has slid from there. */
  base: SharedValue<number>;
  x: SharedValue<number>;
  /** The page beside it while they slide, and on which side: 1 for the right. */
  other: SharedValue<number>;
  side: SharedValue<number>;
  /** The page to be in place at the end. */
  target: SharedValue<number>;
  /** The last page that came to rest: it stays drawn while it slides away. */
  settled: number;
  setSettled: (index: number) => void;
};

const PagerContext = createContext<Pager | null>(null);
/** The gesture that slides the page around. */
const SwipeContext = createContext<RefObject<GestureType | undefined> | null>(null);

/** Keeps where the pages of the tabs are, for them to slide side by side. */
export function PagerProvider({ children }: { children: ReactNode }) {
  const base = useSharedValue(NONE);
  const x = useSharedValue(0);
  const other = useSharedValue(NONE);
  const side = useSharedValue(1);
  const target = useSharedValue(NONE);
  const [settled, setSettled] = useState(NONE);
  const pager = useMemo(
    () => ({ base, x, other, side, target, settled, setSettled }),
    [base, x, other, side, target, settled],
  );
  return (
    <PagerContext value={pager}>
      <EndWall pager={pager} />
      {children}
    </PagerContext>
  );
}

/** The stone goes on past the first and the last page, when a finger pulls them. */
function EndWall({ pager: { base, x, other } }: { pager: Pager }) {
  const { width } = useWindowDimensions();
  const placed = useAnimatedStyle(() => {
    const pulled = other.get() === NONE && SWIPED_INDEXES.includes(base.get()) ? x.get() : 0;
    return {
      opacity: pulled === 0 ? 0 : 1,
      transform: [{ translateX: pulled > 0 ? pulled - width : pulled + width }],
    };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.wall, placed]}>
      <StoneWall />
    </Animated.View>
  );
}

/**
 * Around the scroll view of a page: while it slows down, it would keep every
 * touch for itself, and a swipe right after a scroll would do nothing.
 */
export function PageScroll({ children }: { children: ReactElement }) {
  const swipe = useContext(SwipeContext);
  const scroll = Gesture.Native();
  if (swipe !== null) {
    scroll.simultaneousWithExternalGesture(swipe);
  }
  return <GestureDetector gesture={scroll}>{children}</GestureDetector>;
}

type PageProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['screenLayout']>>[0];

/**
 * A page of the tabs. It slides in from the side where its tab stands, pushing
 * the page before it out of the other side, and some follow the finger.
 */
export function Page({ route, navigation, children }: PageProps) {
  const pager = useContext(PagerContext);
  if (pager === null) {
    throw new Error('A page of the tabs needs a PagerProvider.');
  }
  const { base, x, other, side, target, settled, setSettled } = pager;
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const start = useSharedValue(0);
  const [swipe] = useState<RefObject<GestureType | undefined>>(() => ({ current: undefined }));
  const index = (PAGES as readonly string[]).indexOf(route.name);
  const swiped = SWIPED_INDEXES.includes(index);

  // Reaching the page: from the tab bar, or because the app opens it.
  useLayoutEffect(() => {
    if (!focused) {
      return;
    }
    const settle = (page: number) => {
      'worklet';
      base.set(page);
      other.set(NONE);
      x.set(0);
      scheduleOnRN(setSettled, page);
    };
    scheduleOnUI(() => {
      'worklet';
      if (target.get() === index) {
        // The finger is already bringing it.
        return;
      }
      const first = base.get() === NONE;
      if (!first && other.get() !== NONE && other.get() === target.get()) {
        // Another page was still coming: this one follows from there.
        const cut = x.get() + side.get() * width;
        base.set(other.get());
        x.set(cut);
        scheduleOnRN(setSettled, base.get());
      }
      target.set(index);
      if (first) {
        settle(index);
        return;
      }
      const from = index > base.get() ? 1 : -1;
      other.set(index);
      side.set(from);
      // A page built for the first time, the map above all, holds the screen for
      // a moment: the slide waits for it, or it would be over before being seen.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (target.get() !== index || other.get() !== index) {
            return;
          }
          x.set(
            withTiming(-from * width, SLIDE, (finished) => {
              if (finished) {
                settle(index);
              }
            }),
          );
        });
      });
    });
  }, [focused, index, width, base, x, other, side, target, setSettled]);

  const goTo = (page: number) => navigation.navigate(PAGES[page]);
  const pan = Gesture.Pan()
    .withRef(swipe)
    .enabled(swiped && focused)
    .activeOffsetX([-SLOP, SLOP])
    .failOffsetY([-SLOP, SLOP])
    .onStart((event) => {
      if (base.get() !== index) {
        // Caught while it was still coming in.
        const caught = x.get() + side.get() * width;
        base.set(index);
        x.set(caught);
      }
      start.set(x.get() - event.translationX);
    })
    .onUpdate((event) => {
      const moved = start.get() + event.translationX;
      const towards = moved < 0 ? 1 : -1;
      const next = pageBeside(index, towards);
      side.set(towards);
      other.set(next);
      x.set(next === NONE ? moved * RESISTANCE : moved);
    })
    .onEnd((event, success) => {
      const next = other.get();
      const towards = side.get();
      const speed = -towards * event.velocityX;
      const past = -towards * x.get() > HALFWAY * width;
      const glide = { ...GLIDE, velocity: event.velocityX };
      if (success && next !== NONE && (speed > FLING || (past && speed > -FLING))) {
        target.set(next);
        scheduleOnRN(goTo, next);
        x.set(
          withSpring(-towards * width, glide, (finished) => {
            if (finished) {
              base.set(next);
              other.set(NONE);
              x.set(0);
              scheduleOnRN(setSettled, next);
            }
          }),
        );
        return;
      }
      x.set(
        withSpring(0, glide, (finished) => {
          if (finished) {
            other.set(NONE);
          }
        }),
      );
    });

  const placed = useAnimatedStyle(() => {
    const at = base.get();
    if (at === NONE || at === index) {
      return { opacity: 1, transform: [{ translateX: x.get() }] };
    }
    if (other.get() === index) {
      return { opacity: 1, transform: [{ translateX: x.get() + side.get() * width }] };
    }
    // Unseen but in its place: laid out beyond the side of the screen, its
    // large title would lose its margin.
    return { opacity: 0, transform: [{ translateX: 0 }] };
  });
  // The map and the camera are not drawn for nothing: they are taken off the
  // screen, keeping their size (a map without one loses its places). The others
  // stay ready for the finger.
  const drawn = focused || settled === index;
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.page, placed]}>
        {swiped ? (
          <SwipeContext value={swipe}>{children}</SwipeContext>
        ) : (
          <ScreenContainer style={styles.page}>
            <Screen style={StyleSheet.absoluteFill} activityState={drawn ? 2 : 0}>
              {children}
            </Screen>
          </ScreenContainer>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  wall: {
    overflow: 'hidden',
    pointerEvents: 'none',
  },
});
