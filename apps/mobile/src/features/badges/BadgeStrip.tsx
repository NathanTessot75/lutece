import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { showcase } from '@/features/game/badges';
import { SHADOW_ROOM } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { BadgeTile } from './BadgeBook';
import { useBadgeBook } from './useBadgeBook';

const SHOWN = 12;
const TILE = 108;

/** The badges of the player, those won first, then those within reach, and the way to all of them. */
export function BadgeStrip() {
  const theme = useTheme();
  const router = useRouter();
  const states = useBadgeBook();
  const won = states?.filter((state) => state.wonAt !== null).length ?? 0;
  return (
    <View style={styles.strip}>
      <Pressable
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
        onPress={() => router.push('/badges')}
        accessibilityRole="button"
        accessibilityLabel={
          states === null ? 'Tous les badges' : `Tous les badges, ${won} gagnés sur ${states.length}`
        }
      >
        <Text style={[styles.heading, { color: theme.secondaryText }]}>
          Badges{states === null ? '' : ` · ${won}/${states.length}`}
        </Text>
        <Text style={[styles.all, { color: theme.accent }]}>Tout voir</Text>
        <SymbolView name="chevron.right" size={12} tintColor={theme.accent} type="monochrome" />
      </Pressable>
      {states !== null && (
        <FlatList
          horizontal
          data={showcase(states, SHOWN)}
          keyExtractor={(state) => state.badge.slug}
          showsHorizontalScrollIndicator={false}
          style={styles.scroller}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={Gap}
          renderItem={({ item }) => <BadgeTile state={item} width={TILE} theme={theme} />}
        />
      )}
    </View>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  strip: {
    gap: 8,
    paddingTop: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 32,
    // Over the list, which reaches up under it to leave room for the shadows
    // of its tiles: otherwise the list takes the touches meant for « Tout voir ».
    zIndex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  heading: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  all: {
    fontSize: 15,
    fontWeight: '600',
  },
  scroller: {
    marginVertical: -SHADOW_ROOM,
  },
  list: {
    paddingHorizontal: 16,
    paddingVertical: SHADOW_ROOM,
  },
  gap: {
    width: 10,
  },
});
