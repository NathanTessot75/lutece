import { type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const SPRING = { damping: 15, stiffness: 170, mass: 1 };
const FADE_MS = 260;

type Props = {
  /** The page of this thing is before the player: it comes, once and for all. */
  shown: boolean;
  delay?: number;
  /** How far below its place it starts. */
  rise?: number;
  /** How small it starts. */
  from?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Something that comes into a page when the page is shown. The pages are drawn
 * before they slide in: an `entering` animation would play out of sight.
 */
export function Appear({ shown, delay = 0, rise = 0, from = 1, style, children }: Props) {
  const still = useReducedMotion();
  const come = useSharedValue(0);
  const seen = useSharedValue(0);
  useEffect(() => {
    if (shown) {
      come.set(still ? 1 : withDelay(delay, withSpring(1, SPRING)));
      seen.set(withDelay(delay, withTiming(1, { duration: FADE_MS })));
    }
  }, [shown, still, delay, come, seen]);
  const coming = useAnimatedStyle(() => ({
    opacity: seen.get(),
    transform: [
      { translateY: (1 - come.get()) * rise },
      { scale: from + (1 - from) * come.get() },
    ],
  }));
  return <Animated.View style={[style, coming]}>{children}</Animated.View>;
}
