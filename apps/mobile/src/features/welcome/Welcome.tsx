import { SymbolView } from 'expo-symbols';
import { type ComponentType, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Directions, Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stone, useStone } from '@/features/navigation/Stone';
import { useRanking } from '@/features/ranking/RankingProvider';
import { useTheme } from '@/lib/theme';

import { Bars } from './Bars';
import { Capture } from './Capture';
import { Cover } from './Cover';
import { Explore } from './Explore';
import { BARS_TOP, type PageProps } from './PageFrame';
import { Position } from './Position';
import { Pseudonym } from './Pseudonym';
import { Ready } from './Ready';
import { Rewards } from './Rewards';

const SLIDE_MS = 420;

type Page = 'cover' | 'explore' | 'capture' | 'rewards' | 'position' | 'pseudonym' | 'ready';

const PAGES: Record<Page, ComponentType<PageProps>> = {
  cover: Cover,
  explore: Explore,
  capture: Capture,
  rewards: Rewards,
  position: Position,
  pseudonym: Pseudonym,
  ready: Ready,
};

type Props = {
  onDone: () => void;
  /** Leave before the end, for a player who sees the pages again. */
  onClose?: () => void;
};

/** What a new player sees first: the game, the position, their name, then Paris. */
export function Welcome({ onDone, onClose }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const stone = useStone();
  const { available, username } = useRanking();
  // A build that knows no server has no leaderboard to be named in. A player who
  // left the leaderboard and sees these pages again is not brought back into it.
  const named = available && (onClose === undefined || username !== null);
  const pages: Page[] = [
    'cover',
    'explore',
    'capture',
    'rewards',
    'position',
    ...(named ? (['pseudonym'] as const) : []),
    'ready',
  ];
  const [index, setIndex] = useState(0);
  /** The page before the player, and between two while it slides. */
  const at = useSharedValue(0);
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: -at.get() * width }] }));

  const goTo = (page: number) => {
    Keyboard.dismiss();
    setIndex(page);
    at.set(
      still ? page : withTiming(page, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) }),
    );
  };
  const next = () => (index === pages.length - 1 ? onDone() : goTo(index + 1));

  // A finger goes back, or past the pages that ask nothing.
  const page = pages[index];
  const free = page === 'cover' || page === 'explore' || page === 'capture' || page === 'rewards';
  const back = Gesture.Fling()
    .direction(Directions.RIGHT)
    .enabled(index > 0)
    .runOnJS(true)
    .onStart(() => goTo(index - 1));
  const on = Gesture.Fling()
    .direction(Directions.LEFT)
    .enabled(free)
    .runOnJS(true)
    .onStart(() => goTo(index + 1));

  return (
    <GestureDetector gesture={Gesture.Race(back, on)}>
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <Stone offset={stone.offset} />
        {/* As wide as its pages: what is out of its bounds, iOS neither touches nor reads out. */}
        <Animated.View style={[styles.track, { width: pages.length * width }, sliding]}>
          {pages.map((name, place) => {
            // The page that leaves, the one that comes, and none further.
            if (Math.abs(place - index) > 1) {
              return null;
            }
            const shown = place === index;
            const Shown = PAGES[name];
            return (
              <View
                key={name}
                style={[styles.page, { left: place * width, width }]}
                pointerEvents={shown ? 'auto' : 'none'}
                accessibilityElementsHidden={!shown}
                importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
              >
                <Shown shown={shown} onNext={next} />
              </View>
            );
          })}
        </Animated.View>
        <View
          style={[styles.bars, { top: insets.top + BARS_TOP }]}
          accessible={index > 0 && index < pages.length - 1}
          accessibilityLabel={`Étape ${index} sur ${pages.length - 2}`}
          pointerEvents="none"
        >
          <Bars count={pages.length - 2} at={at} />
        </View>
        {onClose !== undefined && index === 0 && (
          <Pressable
            style={[styles.close, { top: insets.top + BARS_TOP, backgroundColor: theme.surface }]}
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Fermer"
          >
            <SymbolView name="xmark" size={15} tintColor={theme.text} weight="semibold" />
          </Pressable>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  track: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  page: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    // The drawings at the edge of a page do not show on the next one.
    overflow: 'hidden',
  },
  bars: {
    position: 'absolute',
    left: 24,
    right: 24,
  },
  close: {
    position: 'absolute',
    right: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
