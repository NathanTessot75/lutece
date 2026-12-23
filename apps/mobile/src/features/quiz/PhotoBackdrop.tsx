import { Image, StyleSheet, View } from 'react-native';

import { NIGHT } from '@/lib/theme';

// Enough for the photo to be guessed behind the words, not read.
const BLUR = 18;
const SHADE = 'rgba(11, 12, 14, 0.66)';

/** The photo of the player behind a page, blurred and in the dark; the night without a photo. */
export function PhotoBackdrop({ uri }: { uri: string | null }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: NIGHT.background }]}
      pointerEvents="none"
    >
      {uri !== null && (
        <>
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            blurRadius={BLUR}
            accessibilityIgnoresInvertColors
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: SHADE }]} />
        </>
      )}
    </View>
  );
}
