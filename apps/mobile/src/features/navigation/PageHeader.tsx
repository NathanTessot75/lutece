import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

// From the status bar to the first card of the page.
const ROOM = 106;
// The picture, its main feature this far from the right side of the screen:
// above the first card but for its foot, clear of the title.
const HEIGHT = 190;
const FOOT = 48;
const FOCUS_FROM_RIGHT = 60;
// On a narrower screen the picture is smaller, to stay clear of the title.
const FULL_SIZE_FROM = 402;

type Props = {
  title: string;
  /** A monument in watercolour, on a wash, cut out of its paper. */
  source: ImageSourcePropType;
  /** Where the main feature of the picture stands, as a share of its width. */
  focus?: number;
  /** How high the picture is shown, in points. */
  height?: number;
  /** How far under the first card the picture ends. */
  foot?: number;
};

/**
 * The top of a page of the tabs: its title, and at the right a watercolour cut
 * by the side of the screen, up under the status bar and down behind the first
 * card. It comes first in the page, and scrolls away with it.
 */
export function PageHeader({ title, source, focus = 0.5, height = HEIGHT, foot = FOOT }: Props) {
  const theme = useTheme();
  const asset = Image.resolveAssetSource(source);
  const scale = Math.min(1, useWindowDimensions().width / FULL_SIZE_FROM);
  const shownHeight = height * scale;
  const width = (shownHeight * asset.width) / asset.height;
  return (
    <View style={styles.header}>
      {/* A plate of the background, its edges fading into the stone, keeps the
          joints out from under the letters. */}
      <View
        style={[
          styles.plate,
          { backgroundColor: theme.background, boxShadow: `0 0 12px 8px ${theme.background}` },
        ]}
      >
        <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <Image
        source={source}
        style={[
          styles.picture,
          {
            width,
            height: shownHeight,
            bottom: -foot * scale,
            right: FOCUS_FROM_RIGHT * scale - width * (1 - focus),
          },
        ]}
        resizeMode="contain"
        accessibilityElementsHidden
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: ROOM,
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    pointerEvents: 'none',
  },
  plate: {
    height: 40,
    justifyContent: 'center',
    marginBottom: 10,
    marginLeft: 8,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 34,
  },
  picture: {
    position: 'absolute',
  },
});
