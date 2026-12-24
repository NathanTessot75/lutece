import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listPhotos } from '@/db/monuments';
import { drawingOf } from '@/features/monuments/drawings';
import { PhotoBackdrop } from '@/features/quiz/PhotoBackdrop';
import { formatDistance } from '@/lib/format';
import { NIGHT, useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import type { Scored } from './decision';
import { GLASS, RecapButton } from './Recap';
import type { AimTarget } from './useAim';

// The monuments come after the question, one after the other, then the buttons.
const FIRST_DELAY_MS = 120;
const NEXT_DELAY_MS = 80;
const ACTIONS_DELAY_MS = 420;
const PHOTO_FADE_MS = 250;
// Three of them stand on the screen of the iPhone, with the question and the buttons.
const PHOTO_SIZE = 136;

type Props = {
  /** The photo just taken, kept behind the question. */
  photoUri: string | null;
  candidates: Scored<AimTarget>[];
  /** Whether the photo could not tell: the player confirms what the geometry offers. */
  confirm: boolean;
  onChoose: (candidate: Scored<AimTarget>) => void;
  onCancel: () => void;
};

function hintFor(confirm: boolean, withPhoto: boolean, several: boolean): string {
  if (!confirm) {
    return 'Votre photo ressemble à plusieurs monuments. Lequel venez-vous de photographier ?';
  }
  const why = withPhoto
    ? 'Lutèce ne peut pas le vérifier sur votre photo'
    : 'Sans photo, Lutèce ne peut pas le vérifier';
  const what = several
    ? 'choisissez celui que vous avez devant vous.'
    : 'confirmez que vous êtes bien devant.';
  return `${why} : ${what}`;
}

/** A place as it is in the street, over its drawing: the photo needs the network, the drawing does not. */
function Portrait({
  placeId,
  photoUrl,
  style,
}: {
  placeId: string;
  photoUrl: string | undefined;
  style: StyleProp<ViewStyle>;
}) {
  // The drawings are made for the stone of the day.
  const paper = useTheme().surface;
  const drawing = drawingOf(placeId);
  const loaded = useSharedValue(0);
  const appearing = useAnimatedStyle(() => ({ opacity: loaded.get() }));
  return (
    <View style={[style, { backgroundColor: paper }]}>
      {drawing !== null && (
        <View style={[StyleSheet.absoluteFill, styles.drawing]}>
          <Image
            source={drawing}
            style={styles.fill}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </View>
      )}
      {photoUrl !== undefined && (
        <Animated.Image
          source={{ uri: photoUrl }}
          style={[StyleSheet.absoluteFill, appearing]}
          resizeMode="cover"
          onLoad={() => loaded.set(withTiming(1, { duration: PHOTO_FADE_MS }))}
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

/** The photo cannot settle it: the player tells which monument they shot. */
export function ChooseMonument({ photoUri, candidates, confirm, onChoose, onCancel }: Props) {
  const db = useSQLiteContext();
  const theme = NIGHT;
  const insets = useSafeAreaInsets();
  // The best reference photo of each candidate, to recognise it by.
  const [photos, setPhotos] = useState<Record<string, string>>({});

  useEffect(() => {
    let current = true;
    void Promise.all(
      candidates.map(async ({ target }) => [target.id, (await listPhotos(db, target.id))[0]] as const),
    ).then((found) => {
      if (current) {
        setPhotos(
          Object.fromEntries(found.flatMap(([id, photo]) => (photo ? [[id, photo.thumbUrl]] : []))),
        );
      }
    });
    return () => {
      current = false;
    };
  }, [db, candidates]);

  // One monument alone takes the width of the screen, and is answered by yes or no.
  const only = candidates.length === 1 ? candidates[0] : null;
  const describe = ({ target, distanceM }: Scored<AimTarget>) => (
    <>
      <Text
        style={[styles.name, only !== null && styles.centred, { color: theme.text }]}
        numberOfLines={3}
      >
        {target.monument.title}
      </Text>
      <Text
        style={[styles.distance, only !== null && styles.centred, { color: theme.secondaryText }]}
      >
        {distanceM === 0 ? 'Vous y êtes' : `À ${formatDistance(distanceM)}`}
      </Text>
    </>
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <PhotoBackdrop uri={photoUri} />
      <View style={styles.page}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <Animated.View entering={FadeInDown} style={styles.heading}>
            <Text style={[styles.question, { color: theme.gold }]} accessibilityRole="header">
              {only === null ? 'C’est lequel ?' : 'C’est bien lui ?'}
            </Text>
            <Text style={[styles.hint, { color: theme.text }]}>
              {hintFor(confirm, photoUri !== null, only === null)}
            </Text>
          </Animated.View>
          {only !== null ? (
            <Animated.View entering={FadeInDown.delay(FIRST_DELAY_MS)} style={styles.card}>
              <Portrait
                placeId={only.target.id}
                photoUrl={photos[only.target.id]}
                style={styles.wide}
              />
              <View style={styles.caption}>{describe(only)}</View>
            </Animated.View>
          ) : (
            candidates.map((candidate, index) => (
              <Animated.View
                key={candidate.target.id}
                entering={FadeInDown.delay(FIRST_DELAY_MS + index * NEXT_DELAY_MS)}
              >
                <Pressable
                  style={({ pressed }) => [styles.card, styles.row, pressed && styles.pressed]}
                  onPress={() => onChoose(candidate)}
                  accessibilityRole="button"
                >
                  <Portrait
                    placeId={candidate.target.id}
                    photoUrl={photos[candidate.target.id]}
                    style={styles.square}
                  />
                  <View style={styles.beside}>{describe(candidate)}</View>
                </Pressable>
              </Animated.View>
            ))
          )}
        </ScrollView>
        <Animated.View
          entering={FadeIn.delay(ACTIONS_DELAY_MS)}
          style={[styles.actions, { paddingBottom: insets.bottom + 12 }]}
        >
          {only !== null && (
            <RecapButton label="Oui, c’est lui" first onPress={() => onChoose(only)} />
          )}
          <RecapButton
            label={only !== null ? 'Non, ce n’est pas lui' : 'Aucun de ceux-là'}
            onPress={onCancel}
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: 20,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 14,
    paddingBottom: 12,
  },
  heading: {
    gap: 6,
    marginBottom: 8,
  },
  question: {
    fontFamily: fonts.title,
    fontSize: 38,
    lineHeight: 48,
    textAlign: 'center',
  },
  hint: {
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
  },
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: GLASS,
  },
  row: {
    flexDirection: 'row',
    minHeight: PHOTO_SIZE,
  },
  pressed: {
    opacity: 0.7,
  },
  square: {
    width: PHOTO_SIZE,
  },
  wide: {
    aspectRatio: 4 / 3,
  },
  drawing: {
    padding: 10,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  beside: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  caption: {
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  centred: {
    textAlign: 'center',
  },
  name: {
    fontFamily: fonts.title,
    fontSize: 20,
    lineHeight: 26,
  },
  distance: {
    fontSize: 15,
  },
  actions: {
    gap: 10,
    paddingTop: 8,
  },
});
