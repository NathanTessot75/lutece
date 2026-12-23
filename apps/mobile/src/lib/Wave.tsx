import {
  Image,
  type ImageStyle,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';

const WAVE: number = require('../../assets/ornaments/wave.png');

/** How tall the strip of a wave is. */
export const WAVE_HEIGHT = 24;

type Props = {
  /** The colour of the part that ends in the wave. */
  color: string;
  /** Whether that part is above the wave rather than below it. */
  hanging?: boolean;
  style?: StyleProp<ImageStyle>;
};

/** One long wave, as wide as the screen, rather than a straight line between two parts of a page. */
export function Wave({ color, hanging = false, style }: Props) {
  const { width } = useWindowDimensions();
  return (
    <Image
      source={WAVE}
      style={[styles.wave, { width }, hanging && styles.hanging, style]}
      tintColor={color}
      resizeMode="stretch"
      accessibilityIgnoresInvertColors
    />
  );
}

const styles = StyleSheet.create({
  wave: {
    position: 'absolute',
    left: 0,
    height: WAVE_HEIGHT,
    pointerEvents: 'none',
  },
  hanging: {
    transform: [{ scaleY: -1 }],
  },
});
