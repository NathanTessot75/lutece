import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { useTheme } from '@/lib/theme';

type BarProps = { index: number; at: SharedValue<number>; color: string };

function Bar({ index, at, color }: BarProps) {
  const filled = useAnimatedStyle(() => ({
    width: `${Math.min(Math.max(at.get() - index, 0), 1) * 100}%`,
  }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.filled, { backgroundColor: color }, filled]} />
    </View>
  );
}

/**
 * How far the player is, a bar per page between the first and the last, which
 * fills as the page slides in.
 */
export function Bars({ count, at }: { count: number; at: SharedValue<number> }) {
  const theme = useTheme();
  // None on the two pages that are a picture over the whole screen.
  const seen = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(Math.min(at.get(), count + 1 - at.get()), 0), 1),
  }));
  return (
    <Animated.View style={[styles.bars, seen]}>
      {Array.from({ length: count }, (_, index) => (
        <Bar key={index} index={index} at={at} color={theme.gold} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bars: {
    flexDirection: 'row',
    gap: 6,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(36, 39, 43, 0.14)',
  },
  filled: {
    height: '100%',
    borderRadius: 2,
  },
});
