import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, View } from 'react-native';
import type { KeyboardMetrics, StyleProp, ViewStyle } from 'react-native';
import { spacing } from '../theme/spacing';
import { keyboardOverlap, offsetToReveal } from '../utils/keyboard';

type InputRef = RefObject<ComponentRef<typeof View> | null>;
type FormScrollApi = { onInputFocus: (input: InputRef) => void; onInputBlur: (input: InputRef) => void };

const FormScrollContext = createContext<FormScrollApi | null>(null);

/** For AppInput: tells the form which input is being typed in. Null outside a FormScroll. */
export const useFormScroll = () => useContext(FormScrollContext);

/**
 * The scrolling part of a form. When the keyboard or number pad opens, the form ends above it
 * and scrolls so that the input being typed in, with its label, can be seen.
 *
 * KeyboardAvoidingView is not used: new Android versions do not shrink the app for the keyboard,
 * and it does not count the height of the bar and title above the form.
 */
export default function FormScroll(props: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const [overlap, setOverlap] = useState(0);
  const overlapNow = useRef(0);
  const frame = useRef<ComponentRef<typeof View>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const focused = useRef<InputRef | null>(null);
  const keyboard = useRef<KeyboardMetrics | null>(null);

  const reveal = useCallback(() => {
    if (!keyboard.current) return;
    frame.current?.measureInWindow((_x, top, _w, height) => {
      focused.current?.current?.measureInWindow((_ix, inputTop, _iw, inputHeight) => {
        const y = offsetToReveal({
          inputTop,
          inputBottom: inputTop + inputHeight,
          visibleTop: top,
          visibleBottom: top + height - overlapNow.current,
          offset: offset.current,
          gap: spacing.sm,
        });
        if (y !== null) scroll.current?.scrollTo({ y, animated: true });
      });
    });
  }, []);

  const updateOverlap = useCallback(() => {
    frame.current?.measureInWindow((_x, top, _w, height) => {
      const next = keyboard.current ? keyboardOverlap(top + height, keyboard.current.screenY) : 0;
      if (next === overlapNow.current) {
        reveal();
        return;
      }
      overlapNow.current = next;
      setOverlap(next); // the ScrollView's onLayout then calls reveal
    });
  }, [reveal]);

  useEffect(() => {
    keyboard.current = Keyboard.isVisible() ? Keyboard.metrics() ?? null : null;
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      keyboard.current = e.endCoordinates;
      if (ios) Keyboard.scheduleLayoutAnimation(e);
      updateOverlap();
    });
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => {
      keyboard.current = null;
      if (ios) Keyboard.scheduleLayoutAnimation(e);
      updateOverlap();
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [updateOverlap]);

  const api = useMemo<FormScrollApi>(
    () => ({
      onInputFocus: (input) => {
        focused.current = input;
        reveal(); // moving to another input while the keyboard is already open
      },
      onInputBlur: (input) => {
        if (focused.current === input) focused.current = null;
      },
    }),
    [reveal]
  );

  return (
    <FormScrollContext.Provider value={api}>
      <View ref={frame} style={styles.frame} onLayout={updateOverlap} collapsable={false}>
        <ScrollView
          ref={scroll}
          style={{ marginBottom: overlap }}
          contentContainerStyle={props.contentContainerStyle}
          keyboardShouldPersistTaps="handled"
          onLayout={reveal}
          onScroll={(e) => {
            offset.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
        >
          {props.children}
        </ScrollView>
      </View>
    </FormScrollContext.Provider>
  );
}

const styles = StyleSheet.create({ frame: { flex: 1 } });
