import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { type SFSymbol, SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { countMonuments } from '@/db/monuments';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { totalPoints } from '@/features/game/rarity';
import { useRanking } from '@/features/ranking/RankingProvider';
import { PseudonymRefused, pseudonymProblem } from '@/features/ranking/send';
import { formatCount } from '@/lib/format';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';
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

type FigureProps = {
  icon: SFSymbol;
  value: number;
  /** What it is out of, if anything. */
  outOf?: number;
  label: string;
  theme: Theme;
};

function Figure({ icon, value, outOf, label, theme }: FigureProps) {
  return (
    <View style={styles.figure}>
      <View style={styles.figureLine}>
        <SymbolView name={icon} size={24} tintColor={theme.accent} type="monochrome" />
        <Text
          style={[styles.value, { color: theme.text }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {formatCount(value)}
          {outOf !== undefined && (
            <Text style={[styles.outOf, { color: theme.secondaryText }]}>
              {' '}
              / {formatCount(outOf)}
            </Text>
          )}
        </Text>
      </View>
      <Text style={[styles.label, { color: theme.secondaryText }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Who the player is: their pseudonym, their points, the places captured, and the way to choose or change the pseudonym. */
export function PlayerCard() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const router = useRouter();
  const ranking = useRanking();
  const { captures } = useCaptures();
  const [places, setPlaces] = useState<number | null>(null);
  const name = ranking.username ?? 'Joueur anonyme';

  useEffect(() => {
    void countMonuments(db).then(setPlaces);
  }, [db]);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <View style={styles.who}>
        <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
          {ranking.username === null ? (
            <SymbolView
              name="building.columns.fill"
              size={34}
              tintColor={theme.onAccent}
              type="monochrome"
            />
          ) : (
            <Text style={[styles.initial, { color: theme.onAccent }]}>
              {ranking.username.charAt(0).toLocaleUpperCase('fr')}
            </Text>
          )}
        </View>
        {/* The pseudonym, and under it the two figures side by side. */}
        <View style={styles.side}>
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.figures}>
            <Figure icon="star.fill" value={totalPoints(captures)} label="Points" theme={theme} />
            <Pressable
              style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
              onPress={() => router.navigate('/collection')}
              accessibilityRole="button"
              accessibilityLabel={`Lieux capturés : ${formatCount(captures.length)}${
                places === null ? '' : ` sur ${formatCount(places)}`
              }`}
            >
              <Figure
                icon="building.columns.fill"
                value={captures.length}
                outOf={places ?? undefined}
                label={captures.length > 1 ? 'Lieux capturés' : 'Lieu capturé'}
                theme={theme}
              />
            </Pressable>
          </View>
        </View>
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
    borderRadius: CARD_RADIUS,
    ...RAISED,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingBottom: 16,
  },
  side: {
    flex: 1,
    gap: 8,
  },
  figures: {
    flexDirection: 'row',
    gap: 12,
  },
  pressable: {
    flex: 1,
  },
  figure: {
    flex: 1,
  },
  figureLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  value: {
    flexShrink: 1,
    fontFamily: fonts.title,
    fontSize: 26,
    lineHeight: 32,
    fontVariant: ['lining-nums'],
  },
  outOf: {
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  label: {
    fontSize: 13,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.title,
    fontSize: 38,
    lineHeight: 46,
  },
  name: {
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
