import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '../theme/colors';

type Props = { size?: number };

export default function Logo({ size = 56 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <Rect width="56" height="56" rx="14" fill={colors.primary} />
      <Path
        d="M17 39 C17 26 25 17 40 17 C40 31 32 39 17 39 Z"
        stroke="#FFFFFF"
        strokeWidth={2.4}
        strokeLinejoin="round"
        fill="none"
      />
      <Path d="M17 39 L30 26" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}