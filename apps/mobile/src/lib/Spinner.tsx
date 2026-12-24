import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const TURN_MS = 900;

/** Something is under way: a ring with a gilded quarter that goes round. */
export function Spinner({ size, color, ring }: { size: number; color: string; ring: string }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withRepeat(withTiming(360, { duration: TURN_MS, easing: Easing.linear }), -1));
  }, [turn]);
  const turned = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <Animated.View
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2 },
        { borderColor: ring, borderTopColor: color },
        turned,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ring: {
    borderWidth: 2.5,
  },
});
