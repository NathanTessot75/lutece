import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { useDialog } from './DialogProvider';

type Action = {
  label: string;
  onPress: () => void;
  /** Beside what the card offers to do: the way out. */
  quiet?: boolean;
  disabled?: boolean;
};

type CardProps = {
  title: string;
  children: ReactNode;
  /** One or two, side by side. */
  actions: readonly Action[];
};

/** A card of polished stone in the middle of the screen: a title, what it says, its buttons. */
export function DialogCard({ title, children, actions }: CardProps) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
        {title}
      </Text>
      {children}
      <View style={styles.actions}>
        {actions.map(({ label, onPress, quiet = false, disabled = false }) => (
          <Pressable
            key={label}
            style={({ pressed }) => [
              styles.action,
              { backgroundColor: quiet ? theme.background : theme.accent },
              (pressed || disabled) && styles.dimmed,
            ]}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ disabled }}
          >
            <Text
              style={[styles.actionLabel, { color: quiet ? theme.text : theme.onAccent }]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

type MessageProps = {
  title: string;
  message: string;
  /** What the card asks to confirm; without it, it only says something. */
  confirm?: { label: string; onPress: () => void };
};

/** A message to close, or a question to confirm. */
export function MessageCard({ title, message, confirm }: MessageProps) {
  const theme = useTheme();
  const { close } = useDialog();
  const actions =
    confirm === undefined
      ? [{ label: 'Fermer', onPress: close }]
      : [
          { label: 'Annuler', onPress: close, quiet: true },
          {
            label: confirm.label,
            onPress: () => {
              close();
              confirm.onPress();
            },
          },
        ];
  return (
    <DialogCard title={title} actions={actions}>
      <Text style={[styles.message, { color: theme.secondaryText }]}>{message}</Text>
    </DialogCard>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: CARD_RADIUS,
    padding: 20,
    gap: 10,
    ...RAISED,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  action: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  dimmed: {
    opacity: 0.6,
  },
  actionLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
