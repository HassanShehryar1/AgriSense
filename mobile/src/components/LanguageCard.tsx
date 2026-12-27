import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import AppText from './AppText';

type Props = {
  title: string;
  subtitle: string;
  selected: boolean;
  onPress: () => void;
  // true for the Urdu card, so its text uses the Urdu font
  urdu?: boolean;
};

export default function LanguageCard({ title, subtitle, selected, onPress, urdu = false }: Props) {
  const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const dot = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: selected ? 1 : 0,
      duration: 220,
      useNativeDriver: false,
    }).start();
    Animated.spring(dot, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 20,
      bounciness: 8,
    }).start();
  }, [selected, progress, dot]);

  const backgroundColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.surface, colors.selected],
  });
  const borderColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.border, colors.primary],
  });
  const radioBorder = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['#6F746F', colors.primary],
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <Animated.View style={[styles.card, { backgroundColor, borderColor }]}>
        <Animated.View style={[styles.radio, { borderColor: radioBorder }]}>
          <Animated.View style={[styles.dot, { transform: [{ scale: dot }] }]} />
        </Animated.View>
        <View style={styles.texts}>
          <AppText latin={!urdu} urdu={urdu} style={styles.title}>
            {title}
          </AppText>
          <AppText latin={!urdu} urdu={urdu} style={styles.subtitle}>
            {subtitle}
          </AppText>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  radio: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.primary,
  },
  texts: { flex: 1 },
  title: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
});