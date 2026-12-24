import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { DialogCard } from '@/features/dialog/DialogCard';
import { useDialog } from '@/features/dialog/DialogProvider';
import { PseudonymRefused, pseudonymProblem } from '@/features/ranking/send';
import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

type Props = {
  current: string;
  rename: (username: string) => Promise<void>;
};

/** Asks for a new pseudonym, the current one written in; what is wrong with it shows under it. */
export function NameCard({ current, rename }: Props) {
  const theme = useTheme();
  const { close } = useDialog();
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Closed while the server answers, the card has nothing more to close.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const save = async () => {
    const username = name.trim();
    if (username === current) {
      close();
      return;
    }
    const refused = pseudonymProblem(username);
    if (refused !== null) {
      setProblem(refused);
      return;
    }
    setBusy(true);
    try {
      await rename(username);
      if (open.current) {
        close();
      }
    } catch (error) {
      setProblem(
        error instanceof PseudonymRefused
          ? error.message
          : 'Impossible de le changer pour l’instant (pas de réseau ?).',
      );
      setBusy(false);
    }
  };

  return (
    <DialogCard
      title="Changer de pseudo"
      actions={[
        { label: 'Annuler', onPress: close, quiet: true },
        { label: 'Enregistrer', onPress: () => void save(), disabled: busy },
      ]}
    >
      <Text style={[styles.note, { color: theme.secondaryText }]}>
        Il apparaît dans les classements.
      </Text>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: theme.background,
            borderColor: problem === null ? theme.separator : theme.accent,
            color: theme.text,
          },
        ]}
        value={name}
        onChangeText={(typed) => {
          setName(typed);
          setProblem(null);
        }}
        selectionColor={theme.accent}
        maxLength={20}
        autoFocus
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="done"
        // The keyboard stays: the name may be refused.
        submitBehavior="submit"
        onSubmitEditing={() => void save()}
        editable={!busy}
        accessibilityLabel="Votre pseudo"
      />
      {problem !== null && (
        <Text style={[styles.problem, { color: theme.accent }]}>{problem}</Text>
      )}
    </DialogCard>
  );
}

const styles = StyleSheet.create({
  note: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  input: {
    height: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    marginTop: 4,
    paddingHorizontal: 14,
    fontFamily: fonts.title,
    fontSize: 20,
    textAlign: 'center',
  },
  problem: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
    textAlign: 'center',
  },
});
