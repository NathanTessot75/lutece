import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

// How far the art reaches above the content: under the large title and the
// status bar, whatever their height.
const REACH = 180;
// How far it goes down the content, behind the first card.
const BELOW = 60;
// The picture, its main feature this far from the right side of the screen:
// above the first card but for its foot, clear of the large title.
const HEIGHT = 190;
const FOOT = 48;
const FOCUS_FROM_RIGHT = 60;
// The large title stands this far above the content, its letters from 41 to
// 16 points up: a plate of the background behind it, wider than the title,
// keeps the stone of the page out from under its letters.
const PLATE_TOP = 48;
const PLATE_HEIGHT = 40;
const PLATE_LEFT = 10;
// The size of the large title, for the plate to be as wide.
const TITLE_SIZE = 34;

type Props = {
  /** A monument in watercolour, on a wash, cut out of its paper. */
  source: ImageSourcePropType;
  /** The large title of the page, which the stone stays out from under. */
  title: string;
  /** Where the main feature of the picture stands, as a share of its width. */
  focus?: number;
  /** How high the picture is shown, in points. */
  height?: number;
  /** How far down the content the picture ends, behind the first card. */
  foot?: number;
};

/**
 * A watercolour at the top right of a page, cut by the side of the screen.
 * Laid first in the header of a list, it sits behind the large title and
 * the first card, and scrolls away with the page.
 */
export function HeaderArt({ source, title, focus = 0.5, height = HEIGHT, foot = FOOT }: Props) {
  const theme = useTheme();
  const asset = Image.resolveAssetSource(source);
  const width = (height * asset.width) / asset.height;
  return (
    <View
      style={styles.art}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={[
          styles.plate,
          // Its edges fade into the stone.
          { backgroundColor: theme.background, boxShadow: `0 0 12px 8px ${theme.background}` },
        ]}
      >
        {/* Unseen: it only makes the plate as wide as the title. */}
        <Text style={styles.title}>{title}</Text>
      </View>
      <Image
        source={source}
        style={[
          styles.picture,
          {
            width,
            height,
            top: REACH + Math.min(foot, BELOW) - height,
            right: FOCUS_FROM_RIGHT - width * (1 - focus),
          },
        ]}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  art: {
    position: 'absolute',
    top: -REACH,
    left: 0,
    right: 0,
    height: REACH + BELOW,
    pointerEvents: 'none',
  },
  plate: {
    position: 'absolute',
    top: REACH - PLATE_TOP,
    left: PLATE_LEFT,
    height: PLATE_HEIGHT,
    paddingHorizontal: 8,
    borderRadius: 12,
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.title,
    fontSize: TITLE_SIZE,
    opacity: 0,
  },
  picture: {
    position: 'absolute',
  },
});
