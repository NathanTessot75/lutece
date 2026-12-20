import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  FlatList,
  Image,
  type ImageSourcePropType,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { useTheme } from '@/lib/theme';

// The plate is four units wide for three high, and a little more for the wave.
const HEIGHT_PER_WIDTH = 0.75;
const DOT_SIZE = 7;
// The plate ends in one long wave rather than a straight line: a strip of the
// page's background, clear above its curve, laid over the bottom of the plate.
const WAVE: number = require('../../../assets/ornaments/wave.png');
const WAVE_HEIGHT = 24;
// What the plate gains for the wave to cut into rather than the drawing.
const WAVE_ROOM = 16;
// The drawing, cut out of its paper, fills the plate within these margins;
// the top one clears the button that closes the page, the bottom one the wave.
const DRAWING_SIDES = 20;
const DRAWING_TOP = 36;
const DRAWING_BOTTOM = 12 + WAVE_ROOM;

type Slide = { kind: 'drawing' } | { kind: 'own'; uri: string };

/**
 * The plate at the top of the page of a monument: its drawing, then the
 * photo the player took when capturing it, with dots telling there are two.
 * The drawing stays veiled until the place is captured, as in the
 * collection. Until its drawing is made, a sheet of paper with a faint
 * monument stands for the drawing of a place.
 */
export function Plate({
  drawing,
  veiled,
  ownPhoto,
}: {
  drawing: ImageSourcePropType | null;
  veiled: boolean;
  ownPhoto: string | null;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const height = width * HEIGHT_PER_WIDTH + WAVE_ROOM;
  const [shown, setShown] = useState(0);
  const slides: Slide[] = [
    { kind: 'drawing' },
    ...(ownPhoto === null ? [] : [{ kind: 'own' as const, uri: ownPhoto }]),
  ];
  return (
    <View>
      <FlatList
        data={slides}
        keyExtractor={(slide) => slide.kind}
        renderItem={({ item }) =>
          item.kind === 'own' ? (
            <Image
              source={{ uri: item.uri }}
              style={{ width, height, backgroundColor: theme.separator }}
              resizeMode="cover"
              accessibilityLabel="Votre photo"
              accessibilityIgnoresInvertColors
            />
          ) : drawing !== null ? (
            <View style={[styles.drawing, { width, height, backgroundColor: theme.surface }]}>
              <View style={styles.fill}>
                <Image
                  source={drawing}
                  style={styles.layer}
                  resizeMode="contain"
                  accessibilityLabel="Dessin du lieu"
                  accessibilityIgnoresInvertColors
                />
                {veiled && (
                  // The same drawing in one colour, laid over it.
                  <Image
                    source={drawing}
                    style={[styles.layer, { opacity: theme.veil.opacity }]}
                    tintColor={theme.veil.color}
                    resizeMode="contain"
                    accessibilityIgnoresInvertColors
                  />
                )}
              </View>
            </View>
          ) : (
            <View style={[styles.paper, { width, height, backgroundColor: theme.surface }]}>
              <SymbolView
                name="building.columns.fill"
                size={height * 0.42}
                tintColor={theme.separator}
                type="monochrome"
              />
            </View>
          )
        }
        horizontal
        pagingEnabled
        scrollEnabled={slides.length > 1}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={({ nativeEvent }) =>
          setShown(Math.round(nativeEvent.contentOffset.x / width))
        }
      />
      <Image
        source={WAVE}
        style={[styles.wave, { top: height - WAVE_HEIGHT, width }]}
        tintColor={theme.background}
        resizeMode="stretch"
        accessibilityIgnoresInvertColors
      />
      {slides.length > 1 && (
        <View style={styles.dots} accessible accessibilityLabel={`Image ${shown + 1} sur ${slides.length}`}>
          {slides.map((slide, index) => (
            <View
              key={slide.kind}
              style={[
                styles.dot,
                { backgroundColor: index === shown ? theme.text : theme.muted },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawing: {
    paddingHorizontal: DRAWING_SIDES,
    paddingTop: DRAWING_TOP,
    paddingBottom: DRAWING_BOTTOM,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  // An image sized by the plate, not by its file (which a bundled image is
  // otherwise), the veil lying exactly over the drawing.
  layer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  wave: {
    position: 'absolute',
    left: 0,
    height: WAVE_HEIGHT,
    pointerEvents: 'none',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 7,
    paddingTop: 12,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
  },
});
