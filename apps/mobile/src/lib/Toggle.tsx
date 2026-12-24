import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme } from './theme';

const WIDTH = 50;
const HEIGHT = 30;
const INSET = 3;
const KNOB = HEIGHT - 2 * INSET;
const SLIDE = { damping: 18, stiffness: 240, mass: 0.9, overshootClamping: true };

/** Shows whether something is on. The row it stands in takes the touch and speaks to VoiceOver. */
export function Toggle({ on }: { on: boolean }) {
  const theme = useTheme();
  const at = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    at.set(withSpring(on ? 1 : 0, SLIDE));
  }, [on, at]);
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(at.get(), [0, 1], [theme.muted, theme.accent]),
  }));
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: at.get() * (WIDTH - KNOB - 2 * INSET) }],
  }));
  return (
    <Animated.View style={[styles.track, track]}>
      <Animated.View style={[styles.knob, { backgroundColor: theme.surface }, knob]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: INSET,
    pointerEvents: 'none',
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
  },
});
