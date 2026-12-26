import { useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { radius } from '../theme/spacing';
import AppText from './AppText';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline';
  disabled?: boolean;
};

export default function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
}: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const outline = variant === 'outline';

  const animateTo = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 30,
      bounciness: 6,
    }).start();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => animateTo(0.96)}
      onPressOut={() => animateTo(1)}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <Animated.View
        style={[
          styles.button,
          outline && styles.outline,
          disabled && styles.disabled,
          { transform: [{ scale }] },
        ]}
      >
        <AppText style={[styles.text, outline && styles.textOutline]}>{title}</AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.primary,
    minHeight: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  outline: { backgroundColor: colors.surface },
  disabled: { opacity: 0.6 },
  text: { color: colors.surface, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  textOutline: { color: colors.primary },
});