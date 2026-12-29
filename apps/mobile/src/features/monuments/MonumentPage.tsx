import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Capture } from '@/db/captures';
import type { MonumentDetails } from '@/db/monuments';
import { photoUri } from '@/features/capture/photos';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { advancesOf, formatProgress, isComplete } from '@/features/game/progress';
import { tierLabel } from '@/features/game/rarity';
import { useShowOnMap } from '@/features/map/useShowOnMap';
import { capitalize, formatArrondissement, formatCentury } from '@/lib/format';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';

import { useGroups } from '@/features/progress/useGroups';
import { Text, fonts } from '@/lib/typography';

import { Anecdotes } from './Anecdotes';
import { drawingOf } from './drawings';
import { Plate } from './Plate';

// A notice may list several addresses, separated this way.
const ADDRESS_SEPARATOR = ';';

type Fact = { label: string; value: string };
type Source = { label: string; url: string };

function listFacts(monument: MonumentDetails): Fact[] {
  const facts: Fact[] = [];
  if (monument.officialTitle !== null && monument.officialTitle !== monument.title) {
    facts.push({ label: 'Nom officiel', value: monument.officialTitle });
  }
  if (monument.category) {
    facts.push({ label: 'Genre', value: capitalize(monument.category) });
  }
  if (monument.century) {
    facts.push({ label: 'Époque', value: formatCentury(monument.century) });
  }
  if (monument.architects.length > 0) {
    facts.push({
      label: monument.architects.length > 1 ? 'Architectes' : 'Architecte',
      value: monument.architects.join(', '),
    });
  }
  facts.push({
    label: 'Protection',
    value: monument.protection
      ? `${capitalize(monument.protection)} au titre des monuments historiques`
      : 'Aucune : ce lieu n’est pas un monument historique',
  });
  return facts;
}

function listSources(monument: MonumentDetails): Source[] {
  // First what the anecdotes were written from, with the licence of each.
  const sources: Source[] = monument.storySources.map(({ label, url, licence }) => ({
    label: `${label} (${licence})`,
    url,
  }));
  const cites = (site: string) => sources.some((source) => source.url.includes(site));
  if (monument.wikipedia && !cites('wikipedia.org')) {
    const page = encodeURIComponent(monument.wikipedia.replaceAll(' ', '_'));
    sources.push({ label: 'Wikipédia', url: `https://fr.wikipedia.org/wiki/${page}` });
  }
  if (monument.merimeeId && !cites('pop.culture.gouv.fr')) {
    sources.push({
      label: 'Notice Mérimée (ministère de la Culture)',
      url: `https://pop.culture.gouv.fr/notice/merimee/${monument.merimeeId}`,
    });
  }
  if (monument.wikidataQid) {
    sources.push({
      label: 'Wikidata',
      url: `https://www.wikidata.org/wiki/${monument.wikidataQid}`,
    });
  }
  return sources;
}

function describeLocation(monument: MonumentDetails): string[] {
  const lines = (monument.address ?? '')
    .split(ADDRESS_SEPARATOR)
    .map((address) => address.trim())
    .filter(Boolean)
    // « Avenue de l'Observatoire », as a line should start.
    .map(capitalize);
  if (monument.arrondissement !== null) {
    lines.push(`Paris, ${formatArrondissement(monument.arrondissement)}`);
  }
  return lines;
}

type Status = { text: string; background: string; color: string };

/** Whether the monument is captured, can be, or cannot and why. */
function describeStatus(monument: MonumentDetails, capture: Capture | null, theme: Theme): Status {
  if (capture !== null) {
    return {
      text: 'Capturé',
      background: theme.captured,
      color: theme.onCaptured,
    };
  }
  if (monument.readiness !== 'not_ready') {
    // In the gilding, as the places to capture on the map.
    return { text: 'À capturer', background: theme.gold, color: theme.onGold };
  }
  return {
    text:
      monument.visibility === 'non_visible'
        ? 'Consultation seule : sous terre'
        : 'Consultation seule : emplacement à préciser',
    background: theme.muted,
    color: theme.onAccent,
  };
}

/** What a player should know before aiming at a monument, if anything. */
function describeCaveat(monument: MonumentDetails): string | null {
  if (monument.readiness !== 'not_ready' && monument.visibility === 'non_visible') {
    return 'Ce qui est protégé ici est à l’intérieur ou sur cour : de la rue, on voit le bâtiment qui l’abrite.';
  }
  return null;
}

/** Who wrote the anecdotes, and under which licence. */
function describeCredit(monument: MonumentDetails): string {
  const written = 'Anecdotes rédigées avec l’aide d’une IA à partir de ces sources';
  // What is drawn from Wikipedia keeps its licence (SPEC §5.4).
  return monument.wikipedia !== null ? `${written}, et diffusées sous licence CC BY-SA 4.0.` : `${written}.`;
}

function Section({ title, theme }: { title: string; theme: Theme }) {
  return <Text style={[styles.section, { color: theme.secondaryText }]}>{title}</Text>;
}

type Props = {
  monument: MonumentDetails;
  /** The capture of the monument by the player, if any. */
  capture: Capture | null;
};

/**
 * The page of a monument, to make one want to read it: its plate, its name
 * and its place, then what is surprising about it, the facts, the progress it
 * brings and the sources.
 */
export function MonumentPage({ monument, capture }: Props) {
  const theme = useTheme();
  const status = describeStatus(monument, capture, theme);
  const caveat = describeCaveat(monument);
  const tier = monument.rarityTier;
  const router = useRouter();
  const showOnMap = useShowOnMap();
  const groups = useGroups();
  const { byMonument } = useCaptures();
  const advances = groups === null ? [] : advancesOf(monument, groups, byMonument);
  const ownPhoto = capture?.photoFile ? photoUri(capture.photoFile) : null;
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <Plate drawing={drawingOf(monument.id)} veiled={capture === null} ownPhoto={ownPhoto} />
      <View style={styles.heading}>
        <Text style={[styles.title, { color: theme.text }]}>{monument.title}</Text>
        {describeLocation(monument).map((line) => (
          <Text key={line} style={[styles.location, { color: theme.secondaryText }]}>
            {line}
          </Text>
        ))}
        <View style={styles.badges}>
          <View style={[styles.status, { backgroundColor: status.background }]}>
            <Text style={[styles.statusText, { color: status.color }]}>{status.text}</Text>
          </View>
          {tier !== null && (
            <View style={[styles.status, styles.tier, { borderColor: theme.rarity[tier] }]}>
              <Text style={[styles.statusText, { color: theme.rarity[tier] }]}>
                {tierLabel(tier)}
              </Text>
            </View>
          )}
          <Pressable
            style={({ pressed }) => [
              styles.status,
              styles.map,
              { backgroundColor: theme.surface },
              pressed && styles.pressed,
            ]}
            onPress={() => showOnMap(monument.id)}
            accessibilityRole="button"
            accessibilityLabel="Voir sur la carte"
            hitSlop={8}
          >
            <SymbolView name="map.fill" size={14} tintColor={theme.accent} type="monochrome" />
            <Text style={[styles.statusText, { color: theme.accent }]}>Voir sur la carte</Text>
          </Pressable>
        </View>
        {caveat !== null && (
          <Text style={[styles.caveat, { color: theme.secondaryText }]}>{caveat}</Text>
        )}
      </View>

      <Section title="Anecdotes" theme={theme} />
      {monument.anecdotes.length > 0 ? (
        <Anecdotes monument={monument} capture={capture} />
      ) : (
        <View style={[styles.group, { backgroundColor: theme.surface }]}>
          <Text style={[styles.note, { color: theme.secondaryText }]}>
            Les anecdotes de ce lieu ne sont pas encore écrites.
          </Text>
        </View>
      )}

      <Section title="En bref" theme={theme} />
      <View style={[styles.group, { backgroundColor: theme.surface }]}>
        {listFacts(monument).map((fact, index) => (
          <View
            key={fact.label}
            style={[
              styles.row,
              index > 0 && styles.following,
              { borderColor: theme.separator },
            ]}
          >
            <Text style={[styles.label, { color: theme.secondaryText }]}>{fact.label}</Text>
            <Text style={[styles.value, { color: theme.text }]}>{fact.value}</Text>
          </View>
        ))}
      </View>

      {advances.length > 0 && (
        <>
          <Section title="Progression" theme={theme} />
          <View style={[styles.group, { backgroundColor: theme.surface }]}>
            {advances.map((advance, index) => (
              <Pressable
                key={`${advance.kind}-${advance.key}`}
                style={[
                  styles.row,
                  styles.advance,
                  index > 0 && styles.following,
                  { borderColor: theme.separator },
                ]}
                onPress={() =>
                  advance.kind === 'series'
                    ? router.push({
                        pathname: '/series/[slug]',
                        params: { slug: advance.key, sheet: '1' },
                      })
                    : router.push({
                        pathname: '/arrondissement/[number]',
                        params: { number: advance.key, sheet: '1' },
                      })
                }
                accessibilityRole="button"
              >
                <Text style={[styles.link, styles.advanceLabel, { color: theme.accent }]}>
                  {advance.label}
                </Text>
                <Text style={[styles.value, { color: theme.secondaryText }]}>
                  {isComplete(advance.progress) ? '✓ ' : ''}
                  {formatProgress(advance.progress)}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <Section title="Sources" theme={theme} />
      <View style={[styles.group, { backgroundColor: theme.surface }]}>
        {listSources(monument).map((source, index) => (
          <Pressable
            key={source.url}
            style={[styles.row, index > 0 && styles.following, { borderColor: theme.separator }]}
            onPress={() => void Linking.openURL(source.url)}
            accessibilityRole="link"
          >
            <Text style={[styles.link, { color: theme.accent }]}>{source.label}</Text>
          </Pressable>
        ))}
      </View>
      {monument.anecdotes.length > 0 && (
        <Text style={[styles.credit, { color: theme.secondaryText }]}>
          {describeCredit(monument)}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  heading: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 28,
    lineHeight: 34,
    marginBottom: 6,
  },
  location: {
    fontSize: 15,
    lineHeight: 21,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  status: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  // Outlined, as tall as the status beside it.
  tier: {
    borderWidth: 1.5,
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
  },
  // A button, apart from what the chips say: on the right, raised like the cards.
  map: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 'auto',
    ...RAISED,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  caveat: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
  },
  section: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 6,
  },
  group: {
    marginHorizontal: 16,
    borderRadius: CARD_RADIUS,
    paddingHorizontal: 14,
    ...RAISED,
  },
  row: {
    paddingVertical: 11,
  },
  following: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 13,
    marginBottom: 2,
  },
  value: {
    fontSize: 16,
  },
  credit: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  note: {
    fontSize: 15,
    lineHeight: 21,
    paddingVertical: 12,
  },
  link: {
    fontSize: 16,
  },
  advance: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
  },
  advanceLabel: {
    flex: 1,
  },
});
