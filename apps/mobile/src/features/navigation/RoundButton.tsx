import { type SFSymbol, SymbolView } from 'expo-symbols';
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme';

/** The side of the button. */
export const ROUND_BUTTON = 40;

type Props = {
  icon: SFSymbol;
  /** Not shown: read by VoiceOver. */
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

/** A round button of polished stone, for the way out of a page. */
export function RoundButton({ icon, label, onPress, style }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.surface },
        style,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
    >
      <SymbolView name={icon} size={17} tintColor={theme.text} weight="semibold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    borderRadius: ROUND_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  pressed: {
    transform: [{ scale: 0.92 }],
  },
});
