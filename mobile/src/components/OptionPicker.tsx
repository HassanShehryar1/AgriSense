import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

const INSET = 4;

export default function OptionPicker<T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  const [width, setWidth] = useState(0);
  const index = options.findIndex((o) => o.value === value);
  const position = useRef(new Animated.Value(index)).current;

  useEffect(() => {
    Animated.spring(position, {
      toValue: index,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  }, [index, position]);

  const segment = width / options.length;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={styles.track}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 && (
          <Animated.View
            style={[
              styles.indicator,
              {
                width: segment - INSET * 2,
                transform: [
                  {
                    translateX: position.interpolate({
                      inputRange: [0, options.length - 1],
                      outputRange: [0, segment * (options.length - 1)],
                    }),
                  },
                ],
              },
            ]}
          />
        )}
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              style={styles.option}
              onPress={() => onChange(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
  track: {
    flexDirection: 'row',
    height: 56,
    borderRadius: radius.md,
    backgroundColor: '#E6EEE8',
  },
  indicator: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    left: INSET,
    borderRadius: radius.md - INSET,
    backgroundColor: colors.primary,
  },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  optionText: { fontSize: 16, fontWeight: '500', color: colors.textPrimary },
  optionTextSelected: { fontWeight: '800', color: colors.surface },
});