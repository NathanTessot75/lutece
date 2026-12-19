import { Stack, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { WithinReach } from '@/features/badges/WithinReach';
import { DailyCard } from '@/features/challenges/DailyCard';
import { NearbyCard } from '@/features/challenges/NearbyCard';
import { LinkRow } from '@/features/navigation/LinkRow';
import { SectionHeading } from '@/features/navigation/SectionHeading';
import { useRanking } from '@/features/ranking/RankingProvider';
import { WeeklyPodium } from '@/features/ranking/WeeklyPodium';
import { useTabBarInsets } from '@/lib/tabBar';
import { useTheme } from '@/lib/theme';

/**
 * What the player can aim for: the place of the day, the badges within
 * reach, the closest place to capture, the podium of the week and the
 * leaderboards.
 */
export default function ChallengesScreen() {
  const theme = useTheme();
  const tabBarInsets = useTabBarInsets();
  const router = useRouter();
  const ranking = useRanking();
  return (
    <>
      <Stack.Screen options={{ title: 'Défis', headerLargeTitle: true }} />
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        {...tabBarInsets}
      >
        <DailyCard />
        <WithinReach />
        <NearbyCard />
        {ranking.available && <SectionHeading>Classement</SectionHeading>}
        {ranking.available && ranking.username !== null && <WeeklyPodium />}
        {ranking.available && ranking.username === null && (
          <LinkRow
            icon="list.number"
            title="Rejoindre le classement"
            onPress={() => router.push('/leaderboard')}
          />
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
    paddingTop: 8,
  },
});
