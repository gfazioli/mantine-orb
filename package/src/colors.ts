import {
  getThemeColor,
  parseThemeColor,
  type MantineColor,
  type MantineTheme,
} from '@mantine/core';
import { PALETTES, type OrbState } from './states';

/** One to three colors, deep, main and light, for every state or state by state. */
export type OrbColors = MantineColor[] | Partial<Record<OrbState, MantineColor[]>>;

/** A theme color with no shade is its shade 5: the filled one is too dull, in dark, for a light. */
function toCss(color: MantineColor, theme: MantineTheme): string {
  const parsed = parseThemeColor({ color, theme });
  if (parsed.isThemeColor && parsed.shade === undefined) {
    return `var(--mantine-color-${parsed.color}-5)`;
  }
  return getThemeColor(color, theme);
}

/** The three colors of a state, as CSS: what is not given is mixed from what is. */
export function resolveColors(
  colors: OrbColors | undefined,
  state: OrbState,
  theme: MantineTheme
): [string, string, string] {
  const given = Array.isArray(colors) ? colors : colors?.[state];
  const [first, second, third] = (given?.length ? given : PALETTES[state]).map((color) =>
    toCss(color, theme)
  );
  if (!second) {
    return [
      `color-mix(in oklab, ${first}, black 22%)`,
      first,
      `color-mix(in oklab, ${first}, white 45%)`,
    ];
  }
  return third
    ? [first, second, third]
    : [first, `color-mix(in oklab, ${first}, ${second})`, second];
}
