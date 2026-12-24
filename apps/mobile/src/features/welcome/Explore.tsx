import { Image, StyleSheet, View } from 'react-native';

import { useTheme } from '@/lib/theme';

import { Appear } from './Appear';
import { Measured, NextButton, PageFrame, type PageProps } from './PageFrame';
import { MEDALS, PICTURES } from './pictures';

// Fractions of the side of the map. `at` is where the place truly is: the map
// is true to the ground. Its medallion stands aside, for the map to be seen.
const AROUND = [
  { picture: MEDALS.opera, at: [0.477, 0.373], medal: [0.25, 0.19] },
  { picture: MEDALS.sacreCoeur, at: [0.552, 0.228], medal: [0.66, 0.12] },
  { picture: MEDALS.notreDame, at: [0.598, 0.563], medal: [0.84, 0.46] },
  { picture: MEDALS.pantheon, at: [0.57, 0.63], medal: [0.66, 0.85] },
  { picture: MEDALS.invalides, at: [0.355, 0.531], medal: [0.2, 0.71] },
] as const;
const MEDAL = 0.25;
const RING = 2.5;
const SPOT = 9;
const LINE = 2;
// The player, in the garden of the Palais-Royal.
const HERE = [0.506, 0.457] as const;
const ME = 24;
// The dot of the player on the map of the iPhone.
const ME_COLOR = '#2F7BE8';
const FIRST_DELAY_MS = 250;
const NEXT_DELAY_MS = 110;

type Point = readonly [number, number];

/** A line between two points of the map. */
function lineBetween(from: Point, to: Point, side: number) {
  const across = (to[0] - from[0]) * side;
  const down = (to[1] - from[1]) * side;
  const length = Math.hypot(across, down);
  return {
    width: length,
    left: ((from[0] + to[0]) * side - length) / 2,
    top: ((from[1] + to[1]) * side - LINE) / 2,
    transform: [{ rotate: `${Math.atan2(down, across)}rad` }],
  };
}

function centred([x, y]: Point, size: number, side: number) {
  return { left: x * side - size / 2, top: y * side - size / 2, width: size, height: size };
}

/** Paris around the player, its monuments to find. */
export function Explore({ shown, onNext }: PageProps) {
  const theme = useTheme();
  return (
    <PageFrame
      title={'Découvrez Paris\nautrement'}
      text="Parcourez la ville et capturez ses monuments pour enrichir votre collection."
      footer={<NextButton label="Suivant" onPress={onNext} />}
    >
      <Measured>
        {({ width, height }) => {
          const side = Math.min(width + 12, height - 16);
          return (
            <View style={styles.middle}>
              <View style={{ width: side, height: side }}>
                <Image
                  source={PICTURES.map}
                  style={{ width: side, height: side }}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
                <View style={[styles.me, centred(HERE, ME, side)]} />
                {AROUND.map(({ picture, at, medal }, index) => (
                  <Appear
                    key={picture}
                    shown={shown}
                    delay={FIRST_DELAY_MS + index * NEXT_DELAY_MS}
                    style={StyleSheet.absoluteFill}
                  >
                    <View
                      style={[
                        styles.line,
                        { backgroundColor: theme.gold },
                        lineBetween(at, medal, side),
                      ]}
                    />
                    <View
                      style={[
                        styles.spot,
                        { backgroundColor: theme.gold },
                        centred(at, SPOT, side),
                      ]}
                    />
                  </Appear>
                ))}
                {AROUND.map(({ picture, medal }, index) => (
                  <Appear
                    key={picture}
                    shown={shown}
                    delay={FIRST_DELAY_MS + index * NEXT_DELAY_MS}
                    from={0.4}
                    style={[
                      styles.medal,
                      { borderColor: theme.gold },
                      centred(medal, side * MEDAL, side),
                    ]}
                  >
                    <Image
                      source={picture}
                      style={styles.place}
                      resizeMode="cover"
                      accessibilityIgnoresInvertColors
                    />
                  </Appear>
                ))}
              </View>
            </View>
          );
        }}
      </Measured>
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  me: {
    position: 'absolute',
    borderRadius: ME / 2,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    backgroundColor: ME_COLOR,
    boxShadow: '0 1px 5px rgba(0, 0, 0, 0.3)',
  },
  line: {
    position: 'absolute',
    height: LINE,
  },
  spot: {
    position: 'absolute',
    borderRadius: SPOT / 2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  medal: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: RING,
    overflow: 'hidden',
    boxShadow: '0 2px 6px rgba(107, 85, 50, 0.18)',
  },
  place: {
    width: '100%',
    height: '100%',
  },
});
