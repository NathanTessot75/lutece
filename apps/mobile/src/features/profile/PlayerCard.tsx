import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useRanking } from '@/features/ranking/RankingProvider';
import { PseudonymRefused, pseudonymProblem } from '@/features/ranking/send';
import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

type Rename = (username: string) => Promise<void>;

/** Ask for a new pseudonym, the current one written in; asked again after a refusal. */
function askPseudonym(current: string, rename: Rename) {
  Alert.prompt(
    'Changer de pseudonyme',
    'Il apparaît dans les classements.',
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Enregistrer',
        onPress: (typed?: string) => {
          const username = (typed ?? '').trim();
          if (username === current) {
            return;
          }
          const refused = pseudonymProblem(username);
          if (refused !== null) {
            Alert.alert('Pseudonyme refusé', refused, [
              { text: 'OK', onPress: () => askPseudonym(username, rename) },
            ]);
            return;
          }
          rename(username).catch((error: unknown) => {
            if (error instanceof PseudonymRefused) {
              Alert.alert('Pseudonyme refusé', error.message, [
                { text: 'OK', onPress: () => askPseudonym(username, rename) },
              ]);
            } else {
              Alert.alert(
                'Pseudonyme inchangé',
                'Impossible de le changer pour l’instant (pas de réseau ?).',
              );
            }
          });
        },
      },
    ],
    'plain-text',
    current,
  );
}

/** Who the player is: their pseudonym, and the way to choose or change it. */
export function PlayerCard() {
  const theme = useTheme();
  const router = useRouter();
  const ranking = useRanking();
  const name = ranking.username ?? 'Joueur anonyme';

  return (
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <View style={styles.who}>
        <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
          {ranking.username === null ? (
            <SymbolView
              name="building.columns.fill"
              size={28}
              tintColor={theme.onAccent}
              type="monochrome"
            />
          ) : (
            <Text style={[styles.initial, { color: theme.onAccent }]}>
              {ranking.username.charAt(0).toLocaleUpperCase('fr')}
            </Text>
          )}
        </View>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {name}
        </Text>
      </View>

      {ranking.available && (
        <Pressable
          style={({ pressed }) => [
            styles.choose,
            { borderTopColor: theme.separator },
            pressed && styles.pressed,
          ]}
          onPress={() => {
            const { username, rename } = ranking;
            if (username === null) {
              router.push('/leaderboard');
            } else {
              askPseudonym(username, rename);
            }
          }}
          accessibilityRole="button"
        >
          <Text style={[styles.chooseLabel, { color: theme.accent }]}>
            {ranking.username === null ? 'Choisir un pseudonyme' : 'Changer de pseudonyme'}
          </Text>
          <SymbolView
            name="chevron.right"
            size={13}
            tintColor={theme.secondaryText}
            weight="semibold"
            type="monochrome"
          />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    borderRadius: 22,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.title,
    fontSize: 30,
    lineHeight: 36,
  },
  name: {
    flex: 1,
    fontFamily: fonts.title,
    fontSize: 24,
    lineHeight: 30,
  },
  choose: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  chooseLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
