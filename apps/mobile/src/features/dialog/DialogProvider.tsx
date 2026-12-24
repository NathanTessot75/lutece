import { type ReactNode, createContext, use, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const COME = { duration: 240, easing: Easing.out(Easing.back(1.4)) };
const GO = { duration: 150, easing: Easing.in(Easing.quad) };
// The card grows from this share of its size.
const FROM = 0.92;

type Dialog = {
  /** Show this card over the whole app, in place of the one shown if any. */
  open: (card: ReactNode) => void;
  /** Put the card away. */
  close: () => void;
};

const DialogContext = createContext<Dialog | null>(null);

/** The way to show a card over the app: a question, a message, a badge. */
export function useDialog(): Dialog {
  const dialog = use(DialogContext);
  if (dialog === null) {
    throw new Error('A dialog needs a DialogProvider.');
  }
  return dialog;
}

/** Shows the cards of the app over its pages, one at a time, in place of the alerts of iOS. */
export function DialogProvider({ children }: { children: ReactNode }) {
  // Kept until it is out of sight: an empty card would fade away.
  const [card, setCard] = useState<ReactNode>(null);
  const [shown, setShown] = useState(false);
  const come = useSharedValue(0);
  const dialog = useMemo(
    () => ({
      open: (next: ReactNode) => {
        setCard(next);
        setShown(true);
      },
      close: () => setShown(false),
    }),
    [],
  );

  useEffect(() => {
    if (shown) {
      come.set(withTiming(1, COME));
      return;
    }
    come.set(
      withTiming(0, GO, (finished) => {
        if (finished) {
          scheduleOnRN(setCard, null);
        }
      }),
    );
  }, [shown, come]);

  const shade = useAnimatedStyle(() => ({ opacity: Math.min(come.get(), 1) }));
  const grown = useAnimatedStyle(() => ({
    opacity: Math.min(come.get(), 1),
    transform: [{ scale: FROM + (1 - FROM) * come.get() }],
  }));
  return (
    <DialogContext value={dialog}>
      {children}
      <Modal visible={card !== null} transparent animationType="none" onRequestClose={dialog.close}>
        <KeyboardAvoidingView style={styles.screen} behavior="padding">
          <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
          {/* Beside the card, a touch puts it away: VoiceOver has its buttons. */}
          <Pressable style={StyleSheet.absoluteFill} onPress={dialog.close} accessible={false} />
          <Animated.View style={grown}>
            <View accessibilityViewIsModal onAccessibilityEscape={dialog.close}>
              {card}
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    </DialogContext>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  // The ink of the texts, for the page to stay in sight behind the card.
  shade: {
    backgroundColor: 'rgba(36, 39, 43, 0.45)',
  },
});
