import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  createContext,
  useCallback,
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

/** The tabs, from left to right. */
export const PAGES = ['index', 'collection', 'photo', 'defis', 'profil'] as const;
/**
 * The pages that a finger slides away, to the one just beside them, whichever
 * it is. The map moves under the finger, and the camera is held still: these
 * two are left from the tab bar.
 */
export const SWIPED = ['collection', 'defis', 'profil'] as const;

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

/** The page after this one, or before it. */
function pageBeside(index: number, side: number): number {
  'worklet';
  const beside = index + side;
  return beside >= 0 && beside < PAGES.length ? beside : NONE;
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
  /** The page that the finger is bringing: it is drawn before it is reached. */
  coming: number;
  setComing: (index: number) => void;
  /** A page came to rest: nothing else is on its way. */
  rest: (index: number) => void;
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
  const [coming, setComing] = useState(NONE);
  const rest = useCallback((index: number) => {
    setSettled(index);
    setComing(NONE);
  }, []);
  const pager = useMemo(
    () => ({ base, x, other, side, target, settled, coming, setComing, rest }),
    [base, x, other, side, target, settled, coming, rest],
  );
  return <PagerContext value={pager}>{children}</PagerContext>;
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

type PageProps = {
  /** One of PAGES. */
  name: string;
  /** Whether the navigation is on this page. */
  focused: boolean;
  /** Whether to make the page before it is reached. */
  ready: boolean;
  /** Tell the navigation that a finger went to another page. */
  goTo: (name: string) => void;
  children: ReactNode;
};

/**
 * A page of the tabs. It slides in from the side where its tab stands, pushing
 * the page before it out of the other side, and some follow the finger.
 */
export function Page({ name, focused, ready, goTo, children }: PageProps) {
  const pager = useContext(PagerContext);
  if (pager === null) {
    throw new Error('A page of the tabs needs a PagerProvider.');
  }
  const { base, x, other, side, target, settled, coming, setComing, rest } = pager;
  const { width } = useWindowDimensions();
  const start = useSharedValue(0);
  const [swipe] = useState<RefObject<GestureType | undefined>>(() => ({ current: undefined }));
  const index = (PAGES as readonly string[]).indexOf(name);
  const swiped = (SWIPED as readonly string[]).includes(name);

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
      scheduleOnRN(rest, page);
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
        scheduleOnRN(rest, base.get());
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
  }, [focused, index, width, base, x, other, side, target, rest]);

  const reach = (page: number) => goTo(PAGES[page]);
  const pan = Gesture.Pan()
    .withRef(swipe)
    .enabled(swiped)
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
      if (next !== other.get()) {
        scheduleOnRN(setComing, next);
      }
      side.set(towards);
      other.set(next);
      // Nothing comes after the last page: it stays still.
      x.set(next === NONE ? 0 : moved);
    })
    .onEnd((event, success) => {
      const next = other.get();
      const towards = side.get();
      const speed = -towards * event.velocityX;
      const past = -towards * x.get() > HALFWAY * width;
      const glide = { ...GLIDE, velocity: event.velocityX };
      if (success && next !== NONE && (speed > FLING || (past && speed > -FLING))) {
        target.set(next);
        scheduleOnRN(reach, next);
        x.set(
          withSpring(-towards * width, glide, (finished) => {
            if (finished) {
              base.set(next);
              other.set(NONE);
              x.set(0);
              scheduleOnRN(rest, next);
            }
          }),
        );
        return;
      }
      x.set(
        withSpring(0, glide, (finished) => {
          if (finished) {
            other.set(NONE);
            scheduleOnRN(rest, index);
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
  // stay there for the finger.
  const drawn = focused || settled === index || coming === index;
  const [made, setMade] = useState(false);
  if ((drawn || ready) && !made) {
    setMade(true);
  }
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[StyleSheet.absoluteFill, placed]}
        accessibilityElementsHidden={!focused}
      >
        {swiped ? (
          <SwipeContext value={swipe}>{made && children}</SwipeContext>
        ) : (
          <ScreenContainer style={[styles.page, name === 'photo' && styles.dark]}>
            <Screen style={StyleSheet.absoluteFill} activityState={drawn ? 2 : 0}>
              {made && children}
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
  // Under the camera, until it shows something.
  dark: {
    backgroundColor: '#000000',
  },
});
