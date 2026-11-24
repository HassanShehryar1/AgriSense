import { useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import Buffalo from './Buffalo';

const SCREEN_WIDTH = Dimensions.get('window').width;

function Sky() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 280" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#7EC8F2" />
            <Stop offset="1" stopColor="#E8F6E0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="280" fill="url(#sky)" />
      </Svg>
    </View>
  );
}

type SunProps = { size: number; top: number };

function Sun({ size, top }: SunProps) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.1, duration: 1800, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 1800, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scale]);

  return (
    <Animated.View style={[styles.sun, { top, transform: [{ scale }] }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="48" fill="#FFD54F" opacity={0.35} />
        <Circle cx="50" cy="50" r="34" fill="#FFCA28" />
      </Svg>
    </Animated.View>
  );
}

type CloudProps = { top: number; width: number; duration: number; delay: number };

function Cloud({ top, width, duration, delay }: CloudProps) {
  const x = useRef(new Animated.Value(-150)).current;

  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(
        Animated.timing(x, {
          toValue: SCREEN_WIDTH + 50,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ),
    ]);
    anim.start();
    return () => anim.stop();
  }, [x, duration, delay]);

  return (
    <Animated.View style={[styles.cloud, { top, transform: [{ translateX: x }] }]}>
      <Svg width={width} height={width / 2} viewBox="0 0 100 50">
        <Ellipse cx="30" cy="32" rx="24" ry="14" fill="#FFFFFF" opacity={0.92} />
        <Circle cx="50" cy="22" r="18" fill="#FFFFFF" opacity={0.92} />
        <Ellipse cx="72" cy="32" rx="24" ry="14" fill="#FFFFFF" opacity={0.92} />
      </Svg>
    </Animated.View>
  );
}

function Hills() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 280" preserveAspectRatio="xMidYMax slice">
        <Path d="M0 190 Q100 140 200 175 T400 160 L400 280 L0 280 Z" fill="#8CCB7E" />
        <Path d="M0 225 Q120 185 240 215 T400 205 L400 280 L0 280 Z" fill="#4FA05A" />
        {[240, 255, 270].map((y) => (
          <Path
            key={y}
            d={`M0 ${y} Q120 ${y - 40} 240 ${y - 10} T400 ${y - 20}`}
            stroke="#2F7A3E"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray="1 9"
            fill="none"
          />
        ))}
      </Svg>
    </View>
  );
}

type Props = { height?: number; rounded?: boolean };

export default function FarmScene({ height = 280, rounded = false }: Props) {
  const compact = height < 200;

  return (
    <View style={[styles.scene, { height }, rounded && styles.rounded]}>
      <Sky />
      <Sun size={compact ? 64 : 100} top={compact ? 12 : 24} />
      <Cloud top={compact ? 16 : 30} width={compact ? 70 : 110} duration={26000} delay={0} />
      {!compact && <Cloud top={80} width={80} duration={34000} delay={6000} />}
      <Hills />
      {compact ? (
        <Buffalo scale={0.7} top={height - 84} duration={30000} />
      ) : (
        <>
          <Buffalo scale={0.5} top={height - 138} duration={42000} />
          <Buffalo scale={0.8} top={height - 92} duration={30000} delay={4000} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden', backgroundColor: '#7EC8F2' },
  rounded: { borderRadius: 16 },
  sun: { position: 'absolute', right: 28 },
  cloud: { position: 'absolute', left: 0 },
});