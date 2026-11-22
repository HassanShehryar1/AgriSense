import { useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  secure?: boolean;
  error?: string;
};

export default function AppInput({
  label,
  value,
  onChangeText,
  secure = false,
  error,
}: Props) {
  const [hidden, setHidden] = useState(secure);
  const focus = useRef(new Animated.Value(0)).current;

  const animateTo = (toValue: number) =>
    Animated.timing(focus, {
      toValue,
      duration: 200,
      useNativeDriver: false,
    }).start();

  const borderColor = focus.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.border, colors.primary],
  });

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <Animated.View
        style={[
          styles.field,
          { borderColor: error ? colors.error : borderColor },
        ]}
      >
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={hidden}
          autoCapitalize="none"
          onFocus={() => animateTo(1)}
          onBlur={() => animateTo(0)}
        />
        {secure && (
          <Pressable onPress={() => setHidden(!hidden)} hitSlop={10}>
            <Text style={styles.toggle}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        )}
      </Animated.View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 56,
  },
  input: { flex: 1, fontSize: 16, color: colors.textPrimary },
  toggle: { color: colors.accent, fontWeight: '600' },
  error: { color: colors.error, fontSize: 13, marginTop: spacing.xs },
});