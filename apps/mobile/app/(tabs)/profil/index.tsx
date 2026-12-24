import Constants from 'expo-constants';
import { Stack, useRouter } from 'expo-router';
import { Animated, StyleSheet } from 'react-native';

import { BadgeStrip } from '@/features/badges/BadgeStrip';
import { useContribution } from '@/features/contribute/ContributeProvider';
import { HeaderArt } from '@/features/navigation/HeaderArt';
import { LinkRow } from '@/features/navigation/LinkRow';
import { PageScroll } from '@/features/navigation/Pager';
import { Stone, useStone } from '@/features/navigation/Stone';
import { PlayerCard } from '@/features/profile/PlayerCard';
import { useTabBarInsets } from '@/lib/tabBar';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

// The fountain of the Observatoire, its four figures raising the globe.
const HEADER_ART: number = require('../../../assets/headers/profil.webp');

function Heading({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[styles.heading, { color: theme.secondaryText }]}>{children}</Text>;
}

/** The player: who they are, what they have done, their badges, their settings, and what Lutèce owes to others. */
export default function ProfileScreen() {
  const theme = useTheme();
  const tabBarInsets = useTabBarInsets();
  const router = useRouter();
  const stone = useStone();
  const contribution = useContribution();
  return (
    <>
      <Stack.Screen options={{ title: 'Profil', headerLargeTitle: true }} />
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
          {/* A little smaller and lower than elsewhere: the globe just under the status bar, the jets above the first card. */}
          <HeaderArt source={HEADER_ART} title="Profil" focus={0.6} height={180} foot={52} />
          <PlayerCard />
          <BadgeStrip />

          <Heading>Vos données</Heading>
          {contribution.available && (
            <LinkRow
              icon="camera.fill"
              title="Contribuer mes photos"
              detail={contribution.enabled ? 'Activé' : 'Désactivé'}
              onPress={() => router.push('/contribute')}
            />
          )}
          <LinkRow
            icon="lock.fill"
            title="Confidentialité"
            onPress={() => router.push('/privacy')}
          />

          <Heading>À propos</Heading>
          <LinkRow
            icon="hand.wave.fill"
            title="Revoir l’introduction"
            onPress={() => router.push('/welcome')}
          />
          <LinkRow
            icon="book.pages.fill"
            title="Crédits et licences"
            onPress={() => router.push('/credits')}
          />
          <Text style={[styles.version, { color: theme.secondaryText }]}>
            Lutèce {Constants.expoConfig?.version ?? ''}
          </Text>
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
  heading: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingHorizontal: 32,
    paddingTop: 14,
  },
  version: {
    fontSize: 13,
    textAlign: 'center',
    paddingTop: 10,
  },
});
