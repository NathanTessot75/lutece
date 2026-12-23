import { useState } from 'react';
import { Animated, Image, StyleSheet, View, useWindowDimensions } from 'react-native';

// A wall of Paris stone: courses of big dressed blocks, fine joints, pores. A tile that repeats without a seam.
const STONE: number = require('../../../assets/textures/stone.webp');

// Room above and below the screen, so that the stone covers it before the page says where it stands.
const ROOM = 320;

/** How far a page has scrolled, for the stone to stay still behind it. */
export function useStone() {
  const [offset] = useState(() => new Animated.Value(0));
  const [onScroll] = useState(() =>
    Animated.event([{ nativeEvent: { contentOffset: { y: offset } } }], { useNativeDriver: true }),
  );
  return { offset, onScroll };
}

/**
 * The stone as wide as the screen. A tile takes the whole width: its right side
 * goes on into its left one, so that two pages that slide side by side, whichever
 * they are, stand before one and the same wall.
 */
export function StoneWall() {
  const { width, height } = useWindowDimensions();
  const tile = Image.resolveAssetSource(STONE);
  const tall = (width * tile.height) / tile.width;
  const rows = Math.ceil((height + 2 * ROOM) / tall);
  return (
    <View
      style={[styles.wall, { width, height: rows * tall }]}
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
 * The stone of Paris behind a page. It goes first in the content of the
 * page's scroll view, under everything else, and moves with the scrolling the
 * other way, so that it stays still while the page slides over it. (Behind the
 * scroll view itself, iOS would no longer fold the large title.)
 */
export function Stone({ offset }: { offset: Animated.Value }) {
  return (
    <Animated.View style={[styles.behind, { transform: [{ translateY: offset }] }]}>
      <StoneWall />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  behind: {
    position: 'absolute',
    top: 0,
    left: 0,
    pointerEvents: 'none',
  },
  wall: {
    position: 'absolute',
    top: -ROOM,
    left: 0,
    pointerEvents: 'none',
  },
  tile: {
    position: 'absolute',
    left: 0,
  },
});
