import { useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

const SCREEN_WIDTH = Dimensions.get('window').width;
const BODY = '#3A3A40';
const DARK = '#2A2A2F';
const HOOF = '#17171A';
const HORN = '#E3DCC6';

type LegProps = {
  left: number;
  swing: Animated.Value;
  scale: number;
  reverse?: boolean;
};

function Leg({ left, swing, scale, reverse = false }: LegProps) {
  const height = 26 * scale;
  const rotate = swing.interpolate({
    inputRange: [0, 1],
    outputRange: reverse ? ['20deg', '-20deg'] : ['-20deg', '20deg'],
  });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: left * scale,
        top: 52 * scale,
        width: 9 * scale,
        height,
        borderRadius: 4 * scale,
        backgroundColor: DARK,
        overflow: 'hidden',
        // rotate around the top of the leg, not the middle
        transform: [{ translateY: -height / 2 }, { rotate }, { translateY: height / 2 }],
      }}
    >
      <View style={[styles.hoof, { height: 6 * scale }]} />
    </Animated.View>
  );
}

type Props = {
  scale?: number;
  top: number;
  duration: number;
  delay?: number;
};

export default function Buffalo({ scale = 1, top, duration, delay = 0 }: Props) {
  const width = 120 * scale;
  const height = 80 * scale;
  const x = useRef(new Animated.Value(-width)).current;
  const swing = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const walk = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(
        Animated.timing(x, {
          toValue: SCREEN_WIDTH + 20,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ),
    ]);
    const legs = Animated.loop(
      Animated.sequence([
        Animated.timing(swing, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(swing, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const bobbing = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -2 * scale, duration: 350, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 350, useNativeDriver: true }),
      ])
    );
    walk.start();
    legs.start();
    bobbing.start();
    return () => {
      walk.stop();
      legs.stop();
      bobbing.stop();
    };
  }, [x, swing, bob, scale, duration, delay]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        { top, width, height, transform: [{ translateX: x }, { translateY: bob }] },
      ]}
    >
      <Leg left={30} swing={swing} scale={scale} />
      <Leg left={40} swing={swing} scale={scale} reverse />
      <Leg left={78} swing={swing} scale={scale} reverse />
      <Leg left={88} swing={swing} scale={scale} />

      <Svg width={width} height={height} viewBox="0 0 120 80">
        <Ellipse cx="60" cy="78" rx="38" ry="3" fill="#000" opacity={0.12} />
        <Path d="M26 36 Q14 44 18 60" stroke={DARK} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Ellipse cx="60" cy="42" rx="37" ry="20" fill={BODY} />
        <Ellipse cx="78" cy="30" rx="16" ry="10" fill={BODY} />
        <Path d="M84 34 L104 40 L100 58 L82 56 Z" fill={BODY} />
        <Path d="M44 28 Q70 20 92 28" stroke="#FFFFFF" strokeWidth={2} opacity={0.15} fill="none" />
        <Ellipse cx="104" cy="50" rx="12" ry="9" fill={DARK} />
        <Ellipse cx="114" cy="55" rx="6" ry="5" fill="#55555C" />
        <Circle cx="116" cy="54" r="1" fill={HOOF} />
        <Circle cx="106" cy="47" r="1.6" fill="#F2F2F2" />
        <Circle cx="106.5" cy="47" r="0.8" fill="#000000" />
        <Ellipse cx="96" cy="42" rx="5" ry="2.5" fill={DARK} transform="rotate(-25 96 42)" />
        <Path d="M101 41 Q90 40 88 28" stroke={HORN} strokeWidth={3} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0 },
  hoof: { position: 'absolute', bottom: 0, width: '100%', backgroundColor: HOOF },
});