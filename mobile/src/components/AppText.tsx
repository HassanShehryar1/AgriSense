import { StyleSheet, Text } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';

const URDU_REGULAR = 'NotoNastaliqUrdu_400Regular';
const URDU_BOLD = 'NotoNastaliqUrdu_700Bold';

type Props = TextProps & {
  // Text that is always English (like the brand name): never uses the Urdu font
  latin?: boolean;
  // Text that is always Urdu (like the "اردو" card): always uses the Urdu font
  urdu?: boolean;
};

// A Text that uses the Nastaliq font, right alignment and taller lines in Urdu mode.
export default function AppText({ style, latin = false, urdu = false, ...rest }: Props) {
  const { isUrdu } = useLanguage();
  const uiIsUrdu = isUrdu && !latin;
  const useUrduFont = urdu || uiIsUrdu;

  if (!useUrduFont) return <Text style={style} {...rest} />;

  const flat = StyleSheet.flatten(style) ?? {};
  const size = typeof flat.fontSize === 'number' ? flat.fontSize : 16;
  const weight = flat.fontWeight;
  const bold =
    weight === 'bold' || (typeof weight === 'string' && Number(weight) >= 600);

  // Nastaliq letters are tall, so the line height must be larger or they get cut off
  const extra: TextStyle = {
    fontFamily: bold ? URDU_BOLD : URDU_REGULAR,
    fontWeight: 'normal',
    lineHeight: Math.round(size * 1.9),
    ...(uiIsUrdu
      ? {
          writingDirection: 'rtl' as const,
          textAlign: (flat.textAlign === 'center' ? 'center' : 'right') as
            | 'center'
            | 'right',
        }
      : {}),
  };

  return <Text style={[style, extra]} {...rest} />;
}