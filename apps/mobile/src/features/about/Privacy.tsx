import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useContribution } from '@/features/contribute/ContributeProvider';
import { useRanking } from '@/features/ranking/RankingProvider';
import { useTheme } from '@/lib/theme';

import { Lead, PageRow, Paragraph, Part, SourceRow } from './Prose';
import { PUBLISHER } from './publisher';

/** What Lutèce sends, to whom, for how long, and the rights of the player: what the law and Apple ask for, no more. */
export function Privacy() {
  const theme = useTheme();
  const router = useRouter();
  const ranking = useRanking();
  const contribution = useContribution();
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <Lead>
        Lutèce se joue sans compte, sans publicité et sans suivi. Votre position n’est lue que
        lorsque l’app est ouverte.
      </Lead>

      {ranking.available && (
        <Part title="Les classements">
          <Paragraph>
            Lutèce envoie votre pseudo, votre photo de profil, vos quiz, vos signalements, le tirage
            de votre lieu du jour et, pour chaque capture, le lieu, l’heure, votre position et ce
            qui sert à la vérifier. Les autres joueurs ne voient que votre pseudo, votre photo de
            profil et vos points. Quitter les classements efface tout.
          </Paragraph>
          <PageRow title="Classements" onPress={() => router.push('/leaderboard')} />
        </Part>
      )}

      {contribution.available && (
        <Part title="Vos photos, si vous les contribuez">
          <Paragraph>
            Elles partent avec l’heure, votre position et votre cap, pour améliorer la
            reconnaissance. Seul le développeur les voit.
          </Paragraph>
          <PageRow title="Contribuer mes photos" onPress={() => router.push('/contribute')} />
        </Part>
      )}

      <Part title="Où vont ces données">
        <Paragraph>
          {ranking.available || contribution.available
            ? 'Chez Supabase, à Paris, sous un identifiant anonyme. Elles y restent jusqu’à ce que vous les effaciez. '
            : ''}
          Apple (la carte) et Wikimedia (des photos) reçoivent aussi les demandes de votre
          téléphone.
        </Paragraph>
      </Part>

      <Part title="Vos droits">
        <Paragraph>
          Responsable : {PUBLISHER.name}. Écrivez-lui pour consulter, corriger ou effacer vos
          données. Vous pouvez aussi saisir la CNIL.
        </Paragraph>
        <SourceRow source={{ name: PUBLISHER.email, url: `mailto:${PUBLISHER.email}` }} />
      </Part>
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
