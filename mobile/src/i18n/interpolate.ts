// Fills {name}-style placeholders in a text, e.g. "{name} will be hidden".
export function interpolate(
  text: string,
  vars: Record<string, string | number>
): string {
  return text.replace(/\{(\w+)\}/g, (match: string, key: string) =>
    key in vars ? String(vars[key]) : match
  );
}