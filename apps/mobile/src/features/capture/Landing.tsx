import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  SlideInDown,
  ZoomIn,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Capture } from '@/db/captures';
import { type MonumentSummary, listMonuments } from '@/db/monuments';
import { DAILY_MULTIPLIER } from '@/features/challenges/daily';
import {
  COLUMNS,
  Card,
  CardRow,
  GAP,
  MARGIN,
  cardSize,
} from '@/features/collection/CatalogueCard';
import { type Line, type Neighbourhood, neighbourhood } from '@/features/collection/catalogue';
import { ChapterHeading } from '@/features/collection/ChapterHeading';
import { formatPoints, tierLabel } from '@/features/game/rarity';
import { formatArrondissement } from '@/lib/format';
import { RAISED } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { WAVE_HEIGHT, Wave } from '@/lib/Wave';
import { Text, fonts } from '@/lib/typography';

// The photo stays whole for half a second. The flash lights the edges of the
// phone and the photo shrinks to a print, which waits while the collection
// scrolls down to its card. It then hops beside the card, leaning, and slides in
// behind it from the right as it straightens, like a card put away in a hand.
const HOLD_MS = 500;
// Loading the photo counts in that half second, but leaves it a moment.
const LEAST_HOLD_MS = 120;
const FLASH_IN_MS = 70;
const FLASH_OUT_MS = 480;
const SCROLL_DELAY_MS = 380;
const SCROLL_MS = 1250;
const HOP_MS = 460;
const SLIDE_MS = 620;
// The photo is out of sight a little before it stops: the card does not wait for it.
const HIDDEN_EARLY_MS = 80;
// Once the card has taken its colours, what it brings rises from the bottom,
// and its points pop when it is almost there.
const SHEET_MS = 600;
const REWARD_DELAY_MS = 380;

// The print: its width on the screen, the shape of a photo, its white border.
const PRINT_SHARE = 0.56;
const PRINT_SHAPE = 4 / 3;
const PRINT_BORDER = 7;
const PRINT_TILT = -4;
const PRINT_RADIUS = 14;
// How high the photo hops on its way.
const HOP = 46;
// Once small: narrower than the card that hides it, and a little under its top edge.
const TUCKED = { inset: 7, border: 4, radius: 9, under: 10 };
// Before it slides in: how much it leans, how far it stays from the edge of the
// card, and how much higher it is than once behind.
const POISED = { tilt: 20, apart: 4, rise: 66 };
// The card leans away while the photo goes in, as if to let it through.
const YIELD = { tilt: 2.5, shift: 3 };
// The lines of the collection that scroll by: enough to feel the way, few enough to draw.
const LINES_ABOVE = 8;
const LINES_BELOW = 3;
// The first places of the collection have little above them: it still comes from this far.
const LEAST_TRAVEL = 260;

// The title comes with the flash, once the photo has left the top of the screen.
const TITLE_DELAY_MS = 130;
// One clear bounce, then still.
const BOUNCE = { damping: 14, stiffness: 240, mass: 1 };

const HEADING_HEIGHT = 116;
// What a card of the collection adds to its width, for its number and its name.
const CARD_TEXT_HEIGHT = 61;
// The part that rises from the bottom, but for the safe area; and the line
// that the place of the day adds to it.
const SHEET_HEIGHT = 224;
const DAILY_LINE_HEIGHT = 17;
// How far the wave under the title hangs over the collection.
const WAVE_DROP = 14;
// A wave and the part it ends overlap, for no line to show between them.
const SEAM = 1;
// Closer and darker than under a card, for the wave to show over the cards,
// which have its colour.
const WAVE_SHADE = {
  ...RAISED,
  shadowOpacity: 0.3,
  shadowRadius: 9,
  shadowOffset: { width: 0, height: 0 },
};
const FLASH = '#FFF1C4';

type Props = {
  monument: MonumentSummary;
  photo: string | null;
  points: number;
  daily: boolean;
  captures: ReadonlyMap<string, Capture>;
  /** Whether the place has a quiz to play. */
  hasQuiz: boolean;
  onQuiz: () => void;
  onLater: () => void;
};

/** The photo of the capture slides in behind its card of the collection, which takes its colours. */
export function Landing(props: Props) {
  const db = useSQLiteContext();
  const { monument, captures } = props;
  const [around, setAround] = useState<Neighbourhood | null>(null);
  const [since] = useState(() => Date.now());

  useEffect(() => {
    let current = true;
    void listMonuments(db).then((monuments) => {
      if (current) {
        setAround(neighbourhood(monuments, captures, monument.id, COLUMNS));
      }
    });
    return () => {
      current = false;
    };
  }, [db, monument.id, captures]);

  return around === null ? null : <Flight {...props} around={around} since={since} />;
}

function Flight({
  monument,
  photo,
  points,
  daily,
  captures,
  hasQuiz,
  onQuiz,
  onLater,
  around,
  since,
}: Props & {
  around: Neighbourhood;
  /** When the photo was accepted. */
  since: number;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion() || photo === null;
  // Until the photo is loaded and the lines are measured, the page stays
  // unseen over the photo that the camera froze.
  const [loaded, setLoaded] = useState(photo === null);
  const [measured, setMeasured] = useState(false);
  const ready = loaded && measured;
  const [shrunk, setShrunk] = useState(false);
  const [landed, setLanded] = useState(false);
  const size = cardSize(width);
  const headingBottom = insets.top + HEADING_HEIGHT;
  // The row of the place, a little above the middle of the screen; higher on a
  // short one, for the card to stay clear of what rises from the bottom.
  const sheetTop = height - insets.bottom - SHEET_HEIGHT - (daily ? DAILY_LINE_HEIGHT : 0);
  const rowTop = Math.round(Math.min(height * 0.4, sheetTop - size - CARD_TEXT_HEIGHT));
  const cardLeft = MARGIN + around.column * (size + GAP);
  // The photo comes from the right, but there is no room there for the last column.
  const side = around.column === COLUMNS - 1 ? -1 : 1;

  const print = useSharedValue(0);
  const travel = useSharedValue(0);
  const scrolled = useSharedValue(still ? 1 : 0);
  const hop = useSharedValue(0);
  const slide = useSharedValue(0);
  const flash = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!ready) {
      return;
    }
    const hold = Math.max(LEAST_HOLD_MS, HOLD_MS - (Date.now() - since));
    const scrollAt = hold + SCROLL_DELAY_MS;
    const hopAt = scrollAt + SCROLL_MS;
    const slideAt = hopAt + HOP_MS;
    const landedAt = still ? hold : slideAt + SLIDE_MS - HIDDEN_EARLY_MS;
    if (!still) {
      flash.set(
        withDelay(
          hold,
          withSequence(
            withTiming(1, { duration: FLASH_IN_MS }),
            withTiming(0, { duration: FLASH_OUT_MS, easing: Easing.out(Easing.quad) }),
          ),
        ),
      );
      print.set(withDelay(hold, withSpring(1, { damping: 13, stiffness: 150, mass: 0.8 })));
      scrolled.set(
        withDelay(
          scrollAt,
          withTiming(1, { duration: SCROLL_MS, easing: Easing.bezier(0.5, 0, 0.15, 1) }),
        ),
      );
      hop.set(
        withDelay(hopAt, withTiming(1, { duration: HOP_MS, easing: Easing.inOut(Easing.quad) })),
      );
      slide.set(
        withDelay(
          slideAt,
          withTiming(1, { duration: SLIDE_MS, easing: Easing.inOut(Easing.quad) }),
        ),
      );
      pop.set(
        withDelay(
          landedAt,
          withSequence(
            withTiming(1.12, { duration: 110 }),
            withSpring(1, BOUNCE),
          ),
        ),
      );
    }
    const timers = [
      setTimeout(() => {
        setShrunk(true);
        if (!still) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      }, hold),
      setTimeout(() => {
        setLanded(true);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      }, landedAt),
    ];
    return () => timers.forEach(clearTimeout);
  }, [ready, since, still, flash, print, scrolled, hop, slide, pop]);

  // Where the photo is: the whole screen, then the print, then beside its card, then behind it.
  const frame = useDerivedValue(() => {
    const p = print.get();
    const h = hop.get();
    const s = slide.get();
    const printWidth = width * PRINT_SHARE;
    const printHeight = printWidth * PRINT_SHAPE;
    const smallWidth = size - 2 * TUCKED.inset;
    const smallHeight = smallWidth * PRINT_SHAPE;
    // Just far enough for the leaning photo not to touch the card.
    const lean = (POISED.tilt * Math.PI) / 180;
    const reach = (smallWidth * Math.cos(lean) + smallHeight * Math.sin(lean)) / 2;
    const beside = side * (size / 2 + reach + POISED.apart);
    // It comes down first, then goes in sideways, and straightens last.
    const out = 1 - s;
    const higher = POISED.rise * out * out;
    const leaning = side * POISED.tilt * (1 - s * s);
    const between = (from: number, to: number, end: number) => {
      'worklet';
      const now = from + (to - from) * p;
      return now + (end - now) * h;
    };
    return {
      left: between(0, (width - printWidth) / 2, cardLeft + TUCKED.inset + beside * out),
      top:
        between(
          0,
          headingBottom + (height - headingBottom - printHeight) * 0.38,
          rowTop + TUCKED.under - higher,
        ) -
        Math.sin(Math.PI * h) * HOP,
      width: between(width, printWidth, smallWidth),
      height: between(height, printHeight, smallHeight),
      radius: between(0, PRINT_RADIUS, TUCKED.radius),
      border: Math.max(0, between(0, PRINT_BORDER, TUCKED.border)),
      turn: between(0, PRINT_TILT, leaning),
    };
  });
  // The card is drawn again over the photo from the moment it slides in.
  const behind = useDerivedValue(() => (still || slide.get() > 0 ? 1 : 0));
  const inRow = useAnimatedStyle(() => ({ opacity: 1 - behind.get() }));
  const inFront = useAnimatedStyle(() => {
    const yielding = -side * Math.sin(Math.PI * slide.get());
    return {
      opacity: behind.get(),
      transform: [
        { translateX: yielding * YIELD.shift },
        { rotate: `${yielding * YIELD.tilt}deg` },
        { scale: pop.get() },
      ],
    };
  });
  const scrolling = useAnimatedStyle(() => ({
    transform: [{ translateY: travel.get() * (1 - scrolled.get()) }],
  }));
  const placed = useAnimatedStyle(() => {
    const { left, top, width: wide, height: tall, turn, radius } = frame.get();
    return {
      left,
      top,
      width: wide,
      height: tall,
      borderRadius: radius,
      opacity: slide.get() < 1 ? 1 : 0,
      shadowOpacity: 0.3 * (1 - slide.get()),
      transform: [{ rotate: `${turn}deg` }],
    };
  });
  const clipped = useAnimatedStyle(() => ({ borderRadius: frame.get().radius }));
  // The picture keeps its size and is only scaled, so that it is never decoded again.
  const covering = useAnimatedStyle(() => {
    const { width: wide, height: tall } = frame.get();
    return {
      transform: [
        { translateX: (wide - width) / 2 },
        { translateY: (tall - height) / 2 },
        { scale: Math.max(wide / width, tall / height) },
      ],
    };
  });
  const bordered = useAnimatedStyle(() => ({
    borderWidth: frame.get().border,
    borderRadius: frame.get().radius,
  }));
  const lit = useAnimatedStyle(() => ({ opacity: flash.get() }));
  const veiled = useAnimatedStyle(() => ({ opacity: flash.get() * 0.35 }));

  const before = new Map(captures);
  before.delete(monument.id);
  const tier = monument.rarityTier;
  const nothing = () => undefined;
  const cardProps = { size, theme, onOpen: nothing };
  const line = ({ chapter, row }: Line) =>
    row === null ? (
      <ChapterHeading key={`chapter-${chapter.arrondissement}`} chapter={chapter} theme={theme} />
    ) : (
      <CardRow key={row[0].monument.id} entries={row} captures={before} {...cardProps} />
    );
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: theme.background, opacity: ready ? 1 : 0 },
      ]}
    >
      {shrunk && <StatusBar style="dark" />}
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden>
        <Animated.View style={[StyleSheet.absoluteFill, scrolling]}>
          <View
            style={[styles.rows, { bottom: height - rowTop }]}
            onLayout={({ nativeEvent }) => {
              // The first of these lines starts right under the title.
              travel.set(
                Math.max(LEAST_TRAVEL, nativeEvent.layout.height - (rowTop - headingBottom)),
              );
              setMeasured(true);
            }}
          >
            {around.above.slice(-LINES_ABOVE).map(line)}
          </View>
          <View style={[styles.rows, { top: rowTop }]}>
            <View style={styles.row}>
              {around.row.map((entry) => (
                <Animated.View
                  key={entry.monument.id}
                  style={entry.monument.id === monument.id && inRow}
                >
                  <Card entry={entry} capture={before.get(entry.monument.id)} {...cardProps} />
                </Animated.View>
              ))}
            </View>
            {around.below.slice(0, LINES_BELOW).map(line)}
          </View>
        </Animated.View>
      </View>
      <View style={[styles.header, { height: headingBottom + WAVE_DROP }]} pointerEvents="none">
        <View style={[styles.headerFill, { backgroundColor: theme.surface }]} />
        <Wave color={theme.surface} hanging style={styles.headerWave} />
      </View>
      {photo !== null && (
        <Animated.View style={[styles.photo, placed]} pointerEvents="none">
          <Animated.View style={[styles.clip, clipped]}>
            <Animated.View style={[{ width, height }, covering]}>
              <Image
                source={{ uri: photo }}
                style={{ width, height }}
                resizeMode="cover"
                fadeDuration={0}
                onLoad={() => setLoaded(true)}
                onError={() => setLoaded(true)}
                accessibilityIgnoresInvertColors
              />
            </Animated.View>
          </Animated.View>
          <Animated.View style={[styles.border, bordered]} />
        </Animated.View>
      )}
      <Animated.View
        style={[styles.front, { left: cardLeft, top: rowTop }, inFront]}
        pointerEvents="none"
        accessibilityElementsHidden
      >
        <Card
          entry={around.row[around.column]}
          capture={landed ? captures.get(monument.id) : undefined}
          {...cardProps}
        />
      </Animated.View>

      {landed && (
        <Animated.View
          entering={SlideInDown.duration(SHEET_MS).easing(Easing.out(Easing.cubic))}
          style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}
        >
          <Wave color={theme.surface} style={styles.sheetWave} />
          <View style={[styles.sheetFill, { backgroundColor: theme.surface }]} />
          <Animated.View
            entering={ZoomIn.delay(REWARD_DELAY_MS)
              .springify()
              .mass(BOUNCE.mass)
              .stiffness(BOUNCE.stiffness)
              .damping(BOUNCE.damping)}
            style={styles.reward}
            accessible
          >
            {daily && (
              <Text style={[styles.tier, { color: theme.gold }]}>
                Défi du jour : points × {DAILY_MULTIPLIER}
              </Text>
            )}
            {tier !== null && (
              <Text style={[styles.tier, { color: theme.rarity[tier] }]}>{tierLabel(tier)}</Text>
            )}
            <Text
              style={[styles.points, { color: tier === null ? theme.gold : theme.rarity[tier] }]}
            >
              +{formatPoints(points)}
            </Text>
          </Animated.View>
          <View style={styles.actions}>
            {hasQuiz && (
              <Pressable
                style={[styles.button, { backgroundColor: theme.gold }]}
                onPress={onQuiz}
                accessibilityRole="button"
              >
                <Text style={[styles.buttonLabel, { color: theme.onGold }]}>
                  Jouer le quiz
                </Text>
              </Pressable>
            )}
            <Pressable
              style={[
                styles.button,
                { backgroundColor: hasQuiz ? theme.background : theme.accent },
              ]}
              onPress={onLater}
              accessibilityRole="button"
            >
              <Text
                style={[styles.buttonLabel, { color: hasQuiz ? theme.accent : theme.onAccent }]}
              >
                {hasQuiz ? 'Plus tard' : 'Continuer'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      {shrunk && (
        <View style={[styles.heading, { top: insets.top + 6 }]} pointerEvents="none">
          <Animated.Text
            entering={
              still
                ? FadeIn
                : ZoomIn.delay(TITLE_DELAY_MS)
                    .springify()
                    .mass(BOUNCE.mass)
                    .stiffness(BOUNCE.stiffness)
                    .damping(BOUNCE.damping)
            }
            style={[styles.cheer, { color: theme.captured }]}
            accessibilityRole="header"
          >
            Capturé !
          </Animated.Text>
          <Animated.View entering={FadeIn.delay(TITLE_DELAY_MS + 120)}>
            <Text
              style={[styles.name, { color: theme.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {monument.title}
            </Text>
            {monument.arrondissement !== null && (
              <Text style={[styles.location, { color: theme.secondaryText }]}>
                {formatArrondissement(monument.arrondissement)}
              </Text>
            )}
          </Animated.View>
        </View>
      )}

      <Animated.View style={[styles.flashVeil, veiled]} pointerEvents="none" />
      <Animated.View style={[styles.flash, lit]} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  rows: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
    marginHorizontal: MARGIN,
    marginBottom: GAP,
  },
  front: {
    position: 'absolute',
  },
  // Without a colour of their own, the title and the sheet cast the shade of
  // what they hold: it follows the wave rather than a straight edge.
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    ...WAVE_SHADE,
  },
  headerFill: {
    ...StyleSheet.absoluteFill,
    bottom: WAVE_HEIGHT - SEAM,
  },
  headerWave: {
    bottom: 0,
  },
  heading: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
    gap: 2,
  },
  cheer: {
    fontFamily: fonts.title,
    fontSize: 40,
    lineHeight: 50,
  },
  name: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '700',
    textAlign: 'center',
  },
  location: {
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
  },
  photo: {
    position: 'absolute',
    shadowColor: '#000000',
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  clip: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  border: {
    ...StyleSheet.absoluteFill,
    borderColor: '#FFFFFF',
  },
  // The light comes from the edges of the phone, and fades towards the middle.
  flash: {
    ...StyleSheet.absoluteFill,
    borderRadius: 52,
    boxShadow: [
      { inset: true, offsetX: 0, offsetY: 0, blurRadius: 90, spreadDistance: 26, color: FLASH },
      { inset: true, offsetX: 0, offsetY: 0, blurRadius: 18, spreadDistance: 8, color: '#FFFFFF' },
    ],
  },
  flashVeil: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FFFFFF',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: WAVE_HEIGHT + 8,
    paddingHorizontal: 20,
    gap: 14,
    ...WAVE_SHADE,
  },
  sheetFill: {
    ...StyleSheet.absoluteFill,
    top: WAVE_HEIGHT - SEAM,
  },
  sheetWave: {
    top: 0,
  },
  reward: {
    alignItems: 'center',
  },
  tier: {
    fontSize: 14,
    fontWeight: '700',
  },
  points: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '800',
  },
  actions: {
    gap: 10,
  },
  button: {
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 14,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '600',
  },
});
