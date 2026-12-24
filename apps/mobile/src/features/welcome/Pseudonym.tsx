import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '@/features/ranking/Avatar';
import { randomAvatar, randomPseudonym } from '@/features/ranking/pseudonym';
import { useRanking } from '@/features/ranking/RankingProvider';
import { PseudonymRefused, pseudonymProblem } from '@/features/ranking/send';
import { RAISED_LOW } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { Appear } from './Appear';
import { Measured, NextButton, PageFrame, type PageProps } from './PageFrame';

const AVATAR = 150;
// Under this size, as when the keyboard is up on a small phone, the picture goes.
const LEAST_AVATAR = 56;
// A network this slow counts as none: the name leaves later.
const PATIENCE_MS = 8000;

function inTime<T>(work: Promise<T>): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, refuse) => {
      setTimeout(() => refuse(new Error('The server is slow to answer')), PATIENCE_MS);
    }),
  ]);
}

/**
 * The name of the player in the leaderboard, one at random to keep or to change.
 * Everyone enters it here; the page of the leaderboard lets one leave.
 */
export function Pseudonym({ shown, onNext }: PageProps) {
  const theme = useTheme();
  const { username, avatar, chooseAvatar, join, joinLater, rename } = useRanking();
  const [name, setName] = useState(() => username ?? randomPseudonym());
  const [picture] = useState(() => avatar ?? randomAvatar());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const keep = async () => {
    const typed = name.trim();
    const refused = pseudonymProblem(typed);
    if (refused !== null) {
      setProblem(refused);
      return;
    }
    Keyboard.dismiss();
    if (typed === username) {
      onNext();
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      if (username !== null) {
        await inTime(rename(typed));
      } else {
        if (picture !== null) {
          await chooseAvatar(picture);
        }
        await inTime(join(typed));
      }
      onNext();
    } catch (error) {
      if (error instanceof PseudonymRefused) {
        setProblem(error.message);
      } else if (username !== null) {
        setProblem('Impossible de le changer pour l’instant (pas de réseau ?).');
      } else {
        // No network: the game goes on, and the name leaves when there is one.
        await joinLater(typed);
        onNext();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <PageFrame
        title={'Choisissez\nvotre pseudo'}
        text="Les autres joueurs le verront dans le classement, avec vos points."
        footer={
          <NextButton label="Continuer" busy={busy} onPress={() => void keep()} />
        }
      >
        <Measured>
          {({ height }) => {
            const size = Math.min(AVATAR, height - 110);
            return (
              <View style={styles.middle}>
                {size >= LEAST_AVATAR && (
                  <Appear shown={shown} delay={150} from={0.6}>
                    <Avatar place={picture} name={name} size={size} ring={theme.gold} theme={theme} />
                  </Appear>
                )}
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface, borderColor: theme.separator, color: theme.text },
                  ]}
                  value={name}
                  onChangeText={(typed) => {
                    setName(typed);
                    setProblem(null);
                  }}
                  placeholder="Votre pseudo"
                  placeholderTextColor={theme.secondaryText}
                  selectionColor={theme.accent}
                  maxLength={20}
                  autoCorrect={false}
                  autoCapitalize="none"
                  selectTextOnFocus
                  returnKeyType="done"
                  onSubmitEditing={() => void keep()}
                  editable={!busy}
                  accessibilityLabel="Votre pseudo"
                />
                <Text style={[styles.problem, { color: theme.accent }]}>{problem ?? ' '}</Text>
              </View>
            );
          }}
        </Measured>
      </PageFrame>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  input: {
    alignSelf: 'stretch',
    height: 58,
    borderRadius: 16,
    borderWidth: 1.5,
    marginTop: 18,
    paddingHorizontal: 16,
    fontFamily: fonts.title,
    fontSize: 23,
    textAlign: 'center',
    ...RAISED_LOW,
  },
  problem: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
  },
});
