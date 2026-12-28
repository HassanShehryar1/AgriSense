// Sums used by FormScroll to keep the input being typed in above the keyboard.
// All numbers are screen positions in dp, measured from the top.

/**
 * How much of the form the keyboard covers. The form reaches the bottom of the screen, so this is
 * the keyboard height, less what the phone already shrank the app by (older Android versions).
 */
export function keyboardOverlap(keyboardHeight: number, shrunkBy: number): number {
  return Math.max(0, keyboardHeight - shrunkBy);
}

type Reveal = {
  inputTop: number;
  inputBottom: number;
  visibleTop: number;
  visibleBottom: number;
  offset: number; // how far the form is scrolled now
  gap: number; // space to leave around the input
};

/** The new scroll offset that shows the whole input, or null if it can be seen already. */
export function offsetToReveal({ inputTop, inputBottom, visibleTop, visibleBottom, offset, gap }: Reveal): number | null {
  const below = inputBottom + gap - visibleBottom;
  const above = inputTop - gap - visibleTop;
  // If the input is taller than the space, show its bottom: that is where the box is
  if (below > 0) return offset + below;
  if (above < 0 && inputBottom + gap - above <= visibleBottom) return Math.max(0, offset + above);
  return null;
}
