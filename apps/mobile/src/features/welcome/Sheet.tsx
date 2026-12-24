import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

import { Appear } from './Appear';
import { Measured } from './PageFrame';

type Props = {
  /** A square watercolour, without the paper around its paint. */
  picture: ImageSourcePropType;
  shown: boolean;
};

/** The watercolour of a page, as wide as the screen when there is the height for it. */
export function Sheet({ picture, shown }: Props) {
  return (
    <Measured>
      {({ width, height }) => {
        const side = Math.min(width + 6, height - 16);
        return (
          <View style={styles.middle}>
            <Appear shown={shown} delay={120} from={0.94}>
              <Image
                source={picture}
                style={{ width: side, height: side }}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            </Appear>
          </View>
        );
      }}
    </Measured>
  );
}

const styles = StyleSheet.create({
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
