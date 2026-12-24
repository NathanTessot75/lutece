import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useTheme } from '@/lib/theme';

import { SourceRow } from './Prose';

const SOURCES = [
  {
    name: 'Monuments',
    what: 'Base Mérimée, ministère de la Culture',
    licence: 'Licence Ouverte 2.0',
    url: 'https://pop.culture.gouv.fr',
  },
  {
    name: 'Bâtiments',
    what: '© les contributeurs d’OpenStreetMap',
    licence: 'ODbL',
    url: 'https://www.openstreetmap.org/copyright',
  },
  {
    name: 'Textes',
    what: 'D’après Wikipédia',
    licence: 'CC BY-SA 4.0',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr',
  },
];

/** The credits that the licences ask for, and the way to those of the photos and the software. */
export function Credits() {
  const theme = useTheme();
  const router = useRouter();
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      {SOURCES.map((source) => (
        <SourceRow key={source.name} source={source} />
      ))}
      <SourceRow
        source={{ name: 'Photos', what: 'Wikimedia Commons, auteurs et licences lieu par lieu' }}
        onPress={() => router.push('/photo-credits')}
      />
      <SourceRow
        source={{
          name: 'Dessins',
          what: 'Créés avec une IA d’après ces photos (CC\u00a0BY\u2011SA si la photo l’est)',
        }}
        onPress={() => router.push('/photo-credits')}
      />
      <SourceRow
        source={{ name: 'Logiciels et polices', what: 'Leurs licences' }}
        onPress={() => router.push('/licences')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 10,
  },
});
