import * as Haptics from 'expo-haptics';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MonumentSummary } from '@/db/monuments';
import { BadgeIcon } from '@/features/badges/BadgeIcon';
import { useBadgeBook } from '@/features/badges/useBadgeBook';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { advancesOf, formatProgress, isComplete } from '@/features/game/progress';
import { formatPoints } from '@/features/game/rarity';
import { useGroups } from '@/features/progress/useGroups';
import { NIGHT, useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

// The points come after the title, then the progress, the badges won and the buttons.
const POINTS_DELAY_MS = 250;
const PROGRESS_DELAY_MS = 500;
const BADGES_DELAY_MS = 750;
const ACTIONS_DELAY_MS = 950;
const BADGE_ICON_SIZE = 56;
/** Glass over the photo: the night, half transparent. */
export const GLASS = 'rgba(36, 40, 45, 0.78)';

/** A line of the account: what brought points, and how many. */
export type Gain = { label: string; value: string };

type Props = {
  title: string;
  gains: readonly Gain[];
  total: number;
  /** The place just captured, to tell the progress and the badges it brings; none otherwise. */
  captured: MonumentSummary | null;
  children: ReactNode;
};

/** What a capture and its quiz brought, over the photo of the player. */
export function Recap({ title, gains, total, captured, children }: Props) {
  const theme = NIGHT;
  // The badges are watercolours, half transparent: they need the light of the page.
  const light = useTheme();
  const insets = useSafeAreaInsets();
  // The tables lie in the middle of the screen, whatever the title and the buttons take.
  const [titleHeight, setTitleHeight] = useState(0);
  const [actionsHeight, setActionsHeight] = useState(0);
  const above = Math.max(titleHeight, actionsHeight);
  const groups = useGroups();
  const { byMonument } = useCaptures();
  const advances =
    groups === null || captured === null ? [] : advancesOf(captured, groups, byMonument);
  // One gain alone is its own total.
  const several = gains.length > 1;
  const book = useBadgeBook();
  const won = (book ?? []).filter((state) => captured !== null && state.wonWith === captured.id);

  // A badge won earns its own touch when it appears.
  const anyWon = won.length > 0;
  useEffect(() => {
    if (!anyWon) {
      return;
    }
    const timer = setTimeout(
      () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      BADGES_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [anyWon]);

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
      >
        <View style={[styles.above, { paddingTop: above - titleHeight }]}>
          <View
            style={[styles.heading, { paddingTop: insets.top + 12 }]}
            onLayout={({ nativeEvent }) => setTitleHeight(nativeEvent.layout.height)}
          >
            <Animated.Text
              entering={ZoomIn.springify().mass(1).stiffness(240).damping(14)}
              style={[styles.title, { color: theme.gold }]}
              accessibilityRole="header"
            >
              {title}
            </Animated.Text>
          </View>
        </View>
        <View style={styles.tables}>
          <Animated.View entering={FadeInDown.delay(POINTS_DELAY_MS)} style={styles.card}>
            {several &&
              gains.map((gain) => (
                <View key={gain.label} style={styles.line}>
                  <Text style={[styles.label, { color: theme.text }]}>{gain.label}</Text>
                  <Text style={[styles.value, { color: theme.secondaryText }]}>{gain.value}</Text>
                </View>
              ))}
            <View
              style={[styles.line, several && styles.total, { borderColor: theme.separator }]}
            >
              <Text style={[styles.label, styles.strong, { color: theme.text }]}>
                {several ? 'Total' : gains[0].label}
              </Text>
              <Text style={[styles.sum, { color: theme.gold }]}>+{formatPoints(total)}</Text>
            </View>
          </Animated.View>
          {advances.length > 0 && (
            <Animated.View entering={FadeInDown.delay(PROGRESS_DELAY_MS)} style={styles.card}>
              {advances.map((advance) => {
                const complete = isComplete(advance.progress);
                return (
                  <View key={`${advance.kind}-${advance.key}`} style={styles.line}>
                    <View style={styles.text}>
                      <Text style={[styles.label, { color: theme.text }]}>{advance.label}</Text>
                      {complete && (
                        <Text style={[styles.complete, { color: theme.accent }]}>
                          {advance.kind === 'series' ? 'Série terminée !' : 'Arrondissement terminé !'}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[styles.value, { color: complete ? theme.accent : theme.secondaryText }]}
                    >
                      {complete ? '✓ ' : ''}
                      {formatProgress(advance.progress)}
                    </Text>
                  </View>
                );
              })}
            </Animated.View>
          )}
          {anyWon && (
            <Animated.View
              entering={ZoomIn.delay(BADGES_DELAY_MS)
                .springify()
                .mass(1)
                .stiffness(240)
                .damping(14)}
              style={[
                styles.card,
                styles.badges,
                { borderColor: theme.accent, backgroundColor: light.surface },
              ]}
            >
              <Text style={[styles.badgesTitle, { color: light.rarity.légendaire }]}>
                {won.length > 1 ? 'Badges gagnés !' : 'Badge gagné !'}
              </Text>
              {won.map(({ badge }) => (
                <View key={badge.slug} style={styles.line}>
                  <BadgeIcon badge={badge} size={BADGE_ICON_SIZE} greyed={false} />
                  <View style={styles.text}>
                    <Text style={[styles.badge, { color: light.text }]}>{badge.name}</Text>
                    <Text style={[styles.condition, { color: light.secondaryText }]}>
                      {badge.condition}
                    </Text>
                  </View>
                </View>
              ))}
            </Animated.View>
          )}
        </View>
        <View style={[styles.below, { paddingTop: above - actionsHeight }]} />
      </ScrollView>
      <Animated.View
        entering={FadeIn.delay(ACTIONS_DELAY_MS)}
        style={[styles.actions, { paddingBottom: insets.bottom + 12 }]}
        onLayout={({ nativeEvent }) => setActionsHeight(nativeEvent.layout.height)}
      >
        {children}
      </Animated.View>
    </View>
  );
}

/** A button at the bottom of the account: the first one is the way on. */
export function RecapButton({
  label,
  first = false,
  onPress,
}: {
  label: string;
  first?: boolean;
  onPress: () => void;
}) {
  const theme = NIGHT;
  return (
    <Pressable
      style={[styles.button, { backgroundColor: first ? theme.accent : GLASS }]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={[styles.buttonLabel, { color: first ? theme.onAccent : theme.accent }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: 20,
  },
  content: {
    flexGrow: 1,
  },
  above: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  below: {
    flexGrow: 1,
  },
  heading: {
    paddingBottom: 22,
  },
  tables: {
    gap: 14,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 38,
    lineHeight: 48,
    textAlign: 'center',
  },
  card: {
    borderRadius: 20,
    backgroundColor: GLASS,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 7,
  },
  total: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
    paddingTop: 10,
  },
  text: {
    flex: 1,
  },
  label: {
    flexShrink: 1,
    flexGrow: 1,
    fontSize: 16,
  },
  strong: {
    fontWeight: '700',
  },
  value: {
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sum: {
    fontSize: 19,
    fontWeight: '800',
  },
  complete: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 1,
  },
  badges: {
    borderWidth: 2,
  },
  badgesTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    paddingTop: 4,
  },
  badge: {
    fontSize: 16,
    fontWeight: '600',
  },
  condition: {
    fontSize: 13,
    marginTop: 1,
  },
  actions: {
    gap: 10,
    paddingTop: 8,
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
