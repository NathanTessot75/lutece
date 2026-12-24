import { useState } from 'react';
import { Animated, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/lib/theme';

// A wall of Paris stone: courses of big dressed blocks, fine joints, pores. A tile that repeats without a seam.
const STONE: number = require('../../../assets/textures/stone.webp');

// How far a page has scrolled when the stone starts to cover what goes up
// under the clock, and when it hides it: as the title of the page gets there.
const TOP_FROM = 20;
const TOP_TO = 55;

/** How far a page has scrolled, for StoneTop to come over what goes up under the clock. */
export function useStone() {
  const [offset] = useState(() => new Animated.Value(0));
  const [onScroll] = useState(() =>
    Animated.event([{ nativeEvent: { contentOffset: { y: offset } } }], { useNativeDriver: true }),
  );
  return { offset, onScroll };
}

/**
 * The stone of Paris behind a page, which slides over it: it goes before the
 * page's scroll view. A tile takes the whole width of the screen: its right side
 * goes on into its left one, so that two pages that slide side by side, whichever
 * they are, stand before one and the same wall.
 */
export function Stone() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const tile = Image.resolveAssetSource(STONE);
  const tall = (width * tile.height) / tile.width;
  const rows = Math.ceil(height / tall);
  return (
    <View
      style={[styles.wall, { width, height, backgroundColor: theme.background }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* Tiles one under the other rather than one repeated image: they share one bitmap. */}
      {Array.from({ length: rows }, (_, row) => (
        <Image
          key={row}
          source={STONE}
          style={[styles.tile, { top: row * tall, width, height: tall }]}
          accessibilityIgnoresInvertColors
        />
      ))}
    </View>
  );
}

/**
 * The same stone over the top of a page that has scrolled, for the clock to stay
 * readable: what goes up passes behind it. It goes after the page's scroll view.
 */
export function StoneTop({ offset }: { offset: Animated.Value }) {
  const { top } = useSafeAreaInsets();
  const opacity = offset.interpolate({
    inputRange: [TOP_FROM, TOP_TO],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  return (
    <Animated.View style={[styles.top, { height: top, opacity }]}>
      <Stone />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wall: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  tile: {
    position: 'absolute',
    left: 0,
  },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
});
