import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { type SFSymbol, SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { countMonuments } from '@/db/monuments';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { totalPoints } from '@/features/game/rarity';
import { Avatar } from '@/features/ranking/Avatar';
import { useRanking } from '@/features/ranking/RankingProvider';
import { PseudonymRefused, pseudonymProblem } from '@/features/ranking/send';
import { formatCount } from '@/lib/format';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

type Rename = (username: string) => Promise<void>;

const AVATAR_SIZE = 84;

/** Ask for a new pseudonym, the current one written in; asked again after a refusal. */
function askPseudonym(current: string, rename: Rename) {
  Alert.prompt(
    'Changer de nom',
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
            Alert.alert('Nom refusé', refused, [
              { text: 'OK', onPress: () => askPseudonym(username, rename) },
            ]);
            return;
          }
          rename(username).catch((error: unknown) => {
            if (error instanceof PseudonymRefused) {
              Alert.alert('Nom refusé', error.message, [
                { text: 'OK', onPress: () => askPseudonym(username, rename) },
              ]);
            } else {
              Alert.alert(
                'Nom inchangé',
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
  /** The colour of the icon, the accent unless said otherwise. */
  tint?: string;
};

function Figure({ icon, value, outOf, label, theme, tint }: FigureProps) {
  return (
    <View style={styles.figure}>
      <View style={styles.figureLine}>
        <SymbolView name={icon} size={24} tintColor={tint ?? theme.accent} type="monochrome" />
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
        {/* The picture, the drawing of a place: touched, the drawings to choose from. */}
        <Pressable
          style={({ pressed }) => pressed && styles.pressed}
          onPress={() => router.push('/avatar')}
          accessibilityRole="button"
          accessibilityLabel="Changer de photo de profil"
        >
          <Avatar place={ranking.avatar} name={name} size={AVATAR_SIZE} theme={theme} />
          <View style={[styles.edit, { backgroundColor: theme.accent, borderColor: theme.surface }]}>
            <SymbolView
              name="pencil"
              size={15}
              weight="bold"
              tintColor={theme.onAccent}
              type="monochrome"
            />
          </View>
        </Pressable>
        {/* The pseudonym, and under it the two figures side by side. */}
        <View style={styles.side}>
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.figures}>
            {/* Gilded like the points of the collection. */}
            <Figure
              icon="star.fill"
              value={totalPoints(captures)}
              label="Points"
              theme={theme}
              tint={theme.gold}
            />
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
            {ranking.username === null ? 'Choisir un nom' : 'Changer de nom'}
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
  edit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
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
