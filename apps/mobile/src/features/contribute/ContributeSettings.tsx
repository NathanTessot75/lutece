import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { MessageCard } from '@/features/dialog/DialogCard';
import { useDialog } from '@/features/dialog/DialogProvider';
import { formatCount } from '@/lib/format';
import { RAISED, TILE_RADIUS } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Toggle } from '@/lib/Toggle';
import { Text } from '@/lib/typography';

import { useContribution } from './ContributeProvider';

function photos(count: number): string {
  return `${formatCount(count)} ${count > 1 ? 'photos' : 'photo'}`;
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
        message={`${
          sent > 1
            ? `Vos ${photos(sent)} seront effacées du serveur avec leurs informations`
            : 'Votre photo sera effacée du serveur avec ses informations'
        }, et la contribution s’arrêtera. Votre collection reste sur le téléphone.`}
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
        Vos photos aident Lutèce à mieux reconnaître les monuments.
      </Text>
      <Text style={[styles.note, { color: theme.secondaryText }]}>
        Les photos de vos captures partent, même celles déjà faites, avec l’heure, votre position et
        votre cap. Seul le développeur les voit.
      </Text>
      <Text style={[styles.note, { color: theme.secondaryText }]}>
        Évitez les visages de près. Avant de supprimer l’app, effacez vos photos ici : après, vous ne
        pourrez plus.
      </Text>
      <Pressable
        style={[styles.group, styles.switchRow, { backgroundColor: theme.surface }]}
        onPress={() => void setEnabled(!enabled)}
        disabled={erasing}
        accessibilityRole="switch"
        accessibilityState={{ checked: enabled, disabled: erasing }}
      >
        <Text style={[styles.title, { color: theme.text }]}>Contribuer mes photos</Text>
        <Toggle on={enabled} />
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
