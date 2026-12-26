import { type ReactNode, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

/** What every page is given. */
export type PageProps = {
  /** Whether the page is the one before the player. */
  shown: boolean;
  onNext: () => void;
};

/** The room for the picture of a page. */
export type Room = { width: number; height: number };

// The bars that tell how far the player is stand above the title.
export const BARS_TOP = 8;
const TITLE_TOP = 34;
const MARGIN = 24;
// Narrower than this, the lines that a text sets for itself do not fit.
const OWN_LINES_FROM = 390;

/** Draws its child once it knows the room there is for it. */
export function Measured({ children }: { children: (room: Room) => ReactNode }) {
  const [room, setRoom] = useState<Room | null>(null);
  return (
    <View
      style={styles.room}
      onLayout={({ nativeEvent: { layout } }) =>
        setRoom({ width: layout.width, height: layout.height })
      }
    >
      {room !== null && children(room)}
    </View>
  );
}

type FrameProps = {
  title: string;
  text: string;
  /** What the page shows between its words and its button, over the whole width. */
  children: ReactNode;
  footer: ReactNode;
};

/** A page: its title, a sentence, a picture, and the way on. */
export function PageFrame({ title, text, children, footer }: FrameProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View
      style={[styles.page, { paddingTop: insets.top + TITLE_TOP, paddingBottom: insets.bottom + 12 }]}
    >
      <Text
        style={[styles.title, { color: theme.text }]}
        accessibilityRole="header"
        accessibilityLabel={title.replace('\n', ' ')}
      >
        {title}
      </Text>
      <Text style={[styles.text, { color: theme.secondaryText }]}>
        {width < OWN_LINES_FROM ? text.replaceAll('\n', ' ') : text}
      </Text>
      {children}
      <View style={styles.footer}>{footer}</View>
    </View>
  );
}

type FullFrameProps = {
  title: string;
  /** Whether the title is the name of the app. */
  name?: boolean;
  text: string;
  /** The picture over the whole screen, whose bottom third is left to the words. */
  picture: ImageSourcePropType;
  footer: ReactNode;
};

/** The first page and the last: a picture over the whole screen, the words at its foot. */
export function FullFrame({ title, name = false, text, picture, footer }: FullFrameProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  return (
    <View style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom + 12 }]}>
      <Image
        source={picture}
        style={[styles.picture, { width, height }]}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.room} />
      <Text
        style={[styles.title, styles.foot, name && styles.name, { color: theme.text }]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {/* The paler ink of the other pages would be lost on the picture. */}
      <Text style={[styles.text, styles.last, { color: theme.text }]}>{text}</Text>
      <View style={styles.footer}>{footer}</View>
    </View>
  );
}

/** What is good to know before the button, in small. */
export function Note({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[styles.note, { color: theme.secondaryText }]}>{children}</Text>;
}

/** The button at the foot of a page. */
export function NextButton({
  label,
  busy = false,
  onPress,
}: {
  label: string;
  busy?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.accent },
        (pressed || busy) && styles.pressed,
      ]}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
    >
      <Text style={[styles.buttonLabel, { color: theme.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  room: {
    flex: 1,
  },
  picture: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 34,
    lineHeight: 42,
    textAlign: 'center',
    paddingHorizontal: MARGIN,
  },
  foot: {
    marginTop: 12,
  },
  name: {
    marginTop: 0,
    fontSize: 56,
    lineHeight: 68,
  },
  text: {
    fontSize: 17,
    lineHeight: 25,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: MARGIN + 8,
  },
  last: {
    marginBottom: 22,
  },
  footer: {
    gap: 12,
    paddingHorizontal: MARGIN,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  button: {
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 15,
  },
  pressed: {
    opacity: 0.7,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '600',
  },
});
