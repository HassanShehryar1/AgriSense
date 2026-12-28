import { useRef } from 'react';
import type { ComponentRef } from 'react';
import { Animated, StyleSheet, TextInput, View } from 'react-native';
import type { KeyboardTypeOptions } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import AppText from './AppText';
import { useFormScroll } from './FormScroll';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secure?: boolean;
  capitalize?: 'none' | 'words';
  keyboardType?: KeyboardTypeOptions;
  rtl?: boolean;
  error?: string;
};

export default function AppInput({
  label,
  value,
  onChangeText,
  placeholder,
  secure = false,
  capitalize = 'none',
  keyboardType = 'default',
  rtl,
  error,
}: Props) {
  const { isRTL } = useLanguage();
  const form = useFormScroll();
  const wrapper = useRef<ComponentRef<typeof View>>(null);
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
  const borderWidth = focus.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2],
  });

  const align = (rtl ?? isRTL) ? ({ textAlign: 'right' } as const) : undefined;

  return (
    <View ref={wrapper} style={styles.wrapper} collapsable={false}>
      <AppText style={styles.label}>{label}</AppText>
      <Animated.View
        style={[
          styles.field,
          { borderColor: error ? colors.error : borderColor, borderWidth },
        ]}
      >
        <TextInput
          style={[styles.input, align]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9AA09B"
          secureTextEntry={secure}
          autoCapitalize={capitalize}
          autoCorrect={false}
          keyboardType={keyboardType}
          onFocus={() => {
            animateTo(1);
            form?.onInputFocus(wrapper);
          }}
          onBlur={() => {
            animateTo(0);
            form?.onInputBlur(wrapper);
          }}
        />
      </Animated.View>
      {error ? <AppText style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  field: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 56,
    justifyContent: 'center',
  },
  input: { fontSize: 17, color: colors.textPrimary },
  error: { color: colors.error, fontSize: 13, marginTop: spacing.xs },
});