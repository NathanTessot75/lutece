import { Stack, useRouter } from 'expo-router';
import { Animated, StyleSheet } from 'react-native';

import { WithinReach } from '@/features/badges/WithinReach';
import { DailyCard } from '@/features/challenges/DailyCard';
import { NearbyCard } from '@/features/challenges/NearbyCard';
import { HeaderArt } from '@/features/navigation/HeaderArt';
import { LinkRow } from '@/features/navigation/LinkRow';
import { PageScroll } from '@/features/navigation/Pager';
import { Stone, useStone } from '@/features/navigation/Stone';
import { SectionHeading } from '@/features/navigation/SectionHeading';
import { useRanking } from '@/features/ranking/RankingProvider';
import { WeeklyPodium } from '@/features/ranking/WeeklyPodium';
import { useTabBarInsets } from '@/lib/tabBar';
import { useTheme } from '@/lib/theme';

// The golden statue of Joan of Arc, place des Pyramides, facing the title.
const HEADER_ART: number = require('../../../assets/headers/defis.webp');

/**
 * What the player can aim for: the place of the day, the podium of the
 * week and the leaderboards, the badges within reach, and the closest place
 * to capture.
 */
export default function ChallengesScreen() {
  const theme = useTheme();
  const tabBarInsets = useTabBarInsets();
  const router = useRouter();
  const stone = useStone();
  const ranking = useRanking();
  return (
    <>
      <Stack.Screen options={{ title: 'Défis', headerLargeTitle: true }} />
      <PageScroll>
        <Animated.ScrollView
          style={{ backgroundColor: theme.background }}
          contentContainerStyle={styles.content}
          contentInsetAdjustmentBehavior="automatic"
          {...tabBarInsets}
          onScroll={stone.onScroll}
          scrollEventThrottle={16}
        >
          <Stone offset={stone.offset} />
          {/* Smaller and higher than elsewhere: the statue stands whole above the first card. */}
          <HeaderArt source={HEADER_ART} title="Défis" focus={0.55} height={176} foot={16} />
          <DailyCard />
          {ranking.available && <SectionHeading>Classement</SectionHeading>}
          {ranking.available && ranking.username !== null && <WeeklyPodium />}
          {ranking.available && ranking.username === null && (
            <LinkRow
              icon="trophy.fill"
              title="Rejoindre le classement"
              onPress={() => router.push('/leaderboard')}
            />
          )}
          <WithinReach />
          <NearbyCard />
        </Animated.ScrollView>
      </PageScroll>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
    paddingTop: 8,
  },
});
