/** Truncates to at most `max` code points, never cutting a surrogate pair. */
export function truncate(text: string, max: number): string {
  const points = Array.from(text);
  return points.length <= max ? text : points.slice(0, max).join("");
}

export const codePoints = (text: string): number => Array.from(text).length;
