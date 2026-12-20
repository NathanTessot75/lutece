import { useState } from 'react';
import { Animated, Image, StyleSheet, useWindowDimensions } from 'react-native';

// A wall of Paris stone: courses of big dressed blocks, fine joints, pores. A tile that repeats without a seam.
const STONE: number = require('../../../assets/textures/stone.webp');

// Room above and below the screen, so that the stone covers it before the page says where it stands.
const ROOM = 320;
// And on the sides, whatever the margins of the content it sits in.
const SIDE = 40;

/** How far a page has scrolled, for the stone to stay still behind it. */
export function useStone() {
  const [offset] = useState(() => new Animated.Value(0));
  const [onScroll] = useState(() =>
    Animated.event([{ nativeEvent: { contentOffset: { y: offset } } }], { useNativeDriver: true }),
  );
  return { offset, onScroll };
}

/**
 * The stone of Paris behind a page. It goes first in the content of the
 * page's scroll view, under everything else, and moves with the scrolling the
 * other way, so that it stays still while the page slides over it. (Behind the
 * scroll view itself, iOS would no longer fold the large title.)
 */
export function Stone({ offset }: { offset: Animated.Value }) {
  const { width, height } = useWindowDimensions();
  const tile = Image.resolveAssetSource(STONE);
  const columns = Math.ceil((width + 2 * SIDE) / tile.width);
  const rows = Math.ceil((height + 2 * ROOM) / tile.height);
  return (
    <Animated.View
      style={[
        styles.stone,
        { width: columns * tile.width, height: rows * tile.height, transform: [{ translateY: offset }] },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* Tiles side by side rather than one repeated image: they share one bitmap. */}
      {Array.from({ length: rows * columns }, (_, index) => (
        <Image
          key={index}
          source={STONE}
          style={[
            styles.tile,
            {
              left: (index % columns) * tile.width,
              top: Math.floor(index / columns) * tile.height,
              width: tile.width,
              height: tile.height,
            },
          ]}
          accessibilityIgnoresInvertColors
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stone: {
    position: 'absolute',
    top: -ROOM,
    left: -SIDE,
    pointerEvents: 'none',
  },
  tile: {
    position: 'absolute',
  },
});
