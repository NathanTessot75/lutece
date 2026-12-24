import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { pointsFor } from '@/features/game/rarity';
import { drawingOf } from '@/features/monuments/drawings';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { Appear } from './Appear';
import { Measured, NextButton, PageFrame, type PageProps } from './PageFrame';
import { CAPTURED_PLACE } from './pictures';

// Once the page has slid in and its title is read.
const START_MS = 900;
// The frame closes in on the monument, as a camera does when it takes hold of it.
const CLOSE_MS = 130;
const OPEN_MS = 420;
const CLOSED = 0.93;
const COLOURS_MS = 900;
const POINTS_DELAY_MS = START_MS + 520;
const CORNER = 34;
const FRAME_SHAPE = 0.8;

/**
 * How a monument is captured: the frame takes hold of it, it gets its colours
 * and brings points. The page shows it by itself and asks nothing, for nobody
 * to think that they must stand before Notre-Dame to go on.
 */
export function Capture({ shown, onNext }: PageProps) {
  const theme = useTheme();
  const drawing = drawingOf(CAPTURED_PLACE);
  const veil = useSharedValue(1);
  const frame = useSharedValue(1);
  useEffect(() => {
    if (!shown) {
      return;
    }
    frame.set(
      withDelay(
        START_MS,
        withSequence(
          withTiming(CLOSED, { duration: CLOSE_MS, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) }),
        ),
      ),
    );
    veil.set(
      withDelay(
        START_MS,
        withTiming(0, { duration: COLOURS_MS, easing: Easing.inOut(Easing.quad) }),
      ),
    );
  }, [shown, frame, veil]);
  const veiled = useAnimatedStyle(() => ({ opacity: veil.get() * theme.veil.opacity }));
  const framed = useAnimatedStyle(() => ({ transform: [{ scale: frame.get() }] }));

  return (
    <PageFrame
      title="Visez, capturez"
      text={'Quand vous êtes devant un monument,\nprenez-le en photo\npour en apprendre plus sur lui.'}
      footer={<NextButton label="Suivant" onPress={onNext} />}
    >
      <Measured>
        {({ width, height }) => {
          const tall = Math.min(height - 40, (width - 88) / FRAME_SHAPE);
          return (
            <View style={styles.middle}>
              <View style={{ width: tall * FRAME_SHAPE, height: tall }}>
                {drawing !== null && (
                  <View style={styles.monument}>
                    <Image
                      source={drawing}
                      style={styles.layer}
                      resizeMode="contain"
                      accessibilityIgnoresInvertColors
                    />
                    <Animated.Image
                      source={drawing}
                      style={[styles.layer, veiled]}
                      tintColor={theme.veil.color}
                      resizeMode="contain"
                      accessibilityIgnoresInvertColors
                    />
                  </View>
                )}
                <Animated.View style={[StyleSheet.absoluteFill, framed]} pointerEvents="none">
                  {CORNERS.map((corner, index) => (
                    <View key={index} style={[styles.corner, corner, { borderColor: theme.gold }]} />
                  ))}
                </Animated.View>
                <Appear shown={shown} delay={POINTS_DELAY_MS} from={0.3} style={styles.points}>
                  <View style={[styles.pill, { backgroundColor: theme.gold }]}>
                    <Text style={[styles.pillText, { color: theme.onGold }]}>
                      +{pointsFor('légendaire')}
                    </Text>
                  </View>
                </Appear>
              </View>
            </View>
          );
        }}
      </Measured>
    </PageFrame>
  );
}

const THICK = 4;
const ROUND = 14;
const CORNERS = [
  { top: 0, left: 0, borderTopWidth: THICK, borderLeftWidth: THICK, borderTopLeftRadius: ROUND },
  { top: 0, right: 0, borderTopWidth: THICK, borderRightWidth: THICK, borderTopRightRadius: ROUND },
  {
    bottom: 0,
    left: 0,
    borderBottomWidth: THICK,
    borderLeftWidth: THICK,
    borderBottomLeftRadius: ROUND,
  },
  {
    bottom: 0,
    right: 0,
    borderBottomWidth: THICK,
    borderRightWidth: THICK,
    borderBottomRightRadius: ROUND,
  },
] as const;

const styles = StyleSheet.create({
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monument: {
    flex: 1,
    margin: 18,
  },
  layer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
  },
  points: {
    position: 'absolute',
    top: 34,
    right: -14,
  },
  pill: {
    borderRadius: 26,
    paddingHorizontal: 17,
    paddingVertical: 9,
    transform: [{ rotate: '6deg' }],
    boxShadow: '0 4px 12px rgba(107, 85, 50, 0.3)',
  },
  pillText: {
    fontSize: 24,
    fontWeight: '800',
  },
});
