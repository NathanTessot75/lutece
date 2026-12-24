import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { MessageCard } from '@/features/dialog/DialogCard';
import { useDialog } from '@/features/dialog/DialogProvider';
import { formatCount } from '@/lib/format';
import { RAISED, TILE_RADIUS } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { useContribution } from './ContributeProvider';

function photos(count: number): string {
  return `${formatCount(count)} ${count > 1 ? 'photos' : 'photo'}`;
}

function Section({ title, children, theme }: { title: string; children: string; theme: Theme }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.heading, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.note, { color: theme.secondaryText }]}>{children}</Text>
    </View>
  );
}

/** What contributing sends, the switch to agree, and the way to take it all back. */
export function ContributeSettings() {
  const theme = useTheme();
  const { available, enabled, setEnabled, sent, waiting, sending, failed, retry, erase } =
    useContribution();
  const { open } = useDialog();
  const [erasing, setErasing] = useState(false);

  const confirmErase = () =>
    open(
      <MessageCard
        title="Supprimer vos contributions ?"
        message={`Les ${photos(sent)} envoyées seront effacées du serveur avec leurs informations, et la contribution s’arrêtera. Votre collection reste sur le téléphone.`}
        confirm={{
          label: 'Supprimer',
          onPress: () => {
            setErasing(true);
            erase()
              .catch(() =>
                open(
                  <MessageCard
                    title="Suppression impossible"
                    message="Le serveur n’a pas répondu. Vérifiez votre connexion et réessayez."
                  />,
                ),
              )
              .finally(() => setErasing(false));
          },
        }}
      />,
    );

  if (!available) {
    return (
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <Text style={[styles.note, { color: theme.secondaryText }]}>
          Cette version de Lutèce n’envoie rien : elle ne connaît aucun serveur.
        </Text>
      </ScrollView>
    );
  }

  let status: string | null = null;
  if (erasing) {
    status = 'Suppression en cours…';
  } else if (sending) {
    status = 'Envoi en cours…';
  } else if (enabled) {
    status = `${photos(sent)} envoyée${sent > 1 ? 's' : ''} · ${formatCount(waiting)} en attente`;
  } else if (sent > 0) {
    status = `${photos(sent)} envoyée${sent > 1 ? 's' : ''}`;
  }
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.lead, { color: theme.text }]}>
        Envoyez vos photos pour aider Lutèce à mieux reconnaître les monuments. C’est facultatif :
        vous pouvez arrêter et tout supprimer quand vous voulez.
      </Text>
      <Section title="Ce qui part" theme={theme}>
        Chaque photo prise pour une capture ou en mode collecte, réduite à 1 600 pixels, y compris
        celles déjà prises. Avec elle : l’heure, votre position et votre cap au moment de la photo,
        et ce que Lutèce a reconnu. Votre position dit où vous étiez et quand.
      </Section>
      <Section title="Qui les reçoit" theme={theme}>
        Le développeur de Lutèce, sur un serveur Supabase en Europe (Paris). Elles ne sont pas
        publiques : elles servent à mesurer et à améliorer la reconnaissance.
      </Section>
      <Section title="Sans compte" theme={theme}>
        Lutèce vous donne un identifiant anonyme, sans nom ni adresse e-mail, gardé sur ce
        téléphone. Si vous supprimez l’app, vous ne pourrez plus effacer vos photos : supprimez-les
        d’abord ici.
      </Section>
      <Section title="Les autres" theme={theme}>
        Évitez de photographier des personnes de près : leur visage partirait avec la photo.
      </Section>
      <Pressable
        style={[styles.group, styles.switchRow, { backgroundColor: theme.surface }]}
        onPress={() => void setEnabled(!enabled)}
        disabled={erasing}
        accessibilityRole="switch"
        accessibilityState={{ checked: enabled, disabled: erasing }}
      >
        <Text style={[styles.title, { color: theme.text }]}>Contribuer mes photos</Text>
        <Switch
          value={enabled}
          onValueChange={(next) => void setEnabled(next)}
          disabled={erasing}
          trackColor={{ true: theme.accent }}
        />
      </Pressable>
      {status !== null && <Text style={[styles.status, { color: theme.text }]}>{status}</Text>}
      {enabled && failed !== null && !sending && (
        <View style={styles.section}>
          <Text style={[styles.note, { color: theme.secondaryText }]}>
            Le dernier envoi a échoué (pas de réseau ?). Lutèce réessaiera à votre retour dans l’app.
          </Text>
          <Pressable onPress={retry} accessibilityRole="button" hitSlop={8}>
            <Text style={[styles.action, { color: theme.accent }]}>Réessayer</Text>
          </Pressable>
        </View>
      )}
      {sent > 0 && (
        <Pressable
          style={[styles.group, styles.button, { backgroundColor: theme.surface }]}
          onPress={confirmErase}
          disabled={erasing}
          accessibilityRole="button"
          accessibilityState={{ disabled: erasing }}
        >
          <Text style={[styles.action, { color: theme.accent }]}>Supprimer mes contributions</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  lead: { fontSize: 16, lineHeight: 22 },
  section: { gap: 4 },
  heading: { fontSize: 15, fontWeight: '600' },
  note: { fontSize: 14, lineHeight: 20 },
  group: { borderRadius: TILE_RADIUS, ...RAISED },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 8,
  },
  title: { fontSize: 17, fontWeight: '600' },
  status: { fontSize: 15 },
  button: { paddingHorizontal: 14, paddingVertical: 12, marginTop: 8 },
  action: { fontSize: 17 },
});
