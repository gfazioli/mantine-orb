import {
  getBaseValue,
  getSize,
  getSortedBreakpoints,
  InlineStyles,
  keys,
  rem,
  useMantineTheme,
  type MantineSize,
  type StyleProp,
} from '@mantine/core';
import React from 'react';

export type OrbSize = StyleProp<MantineSize | (string & {}) | number>;

const SIZES: Record<string, number> = { xs: 24, sm: 40, md: 72, lg: 128, xl: 224 };

const DEFAULT_SIZE = 'md';

/** `--orb-size-md` and the others change the scale, for the page or for a part of it. */
function toCssSize(size: string | number): string {
  return size in SIZES
    ? `var(--orb-size-${size}, ${rem(SIZES[size])})`
    : getSize(size, 'orb-size')!;
}

/** The size as a CSS value, or `undefined` when it changes with the viewport. */
export function getFixedSize(size: OrbSize | undefined): string | undefined {
  return typeof size === 'object' && size !== null
    ? undefined
    : toCssSize((size as string | number | undefined) ?? DEFAULT_SIZE);
}

interface OrbMediaVariablesProps {
  size: OrbSize | undefined;
  variable: string;
  selector: string;
}

/** A responsive `size`, as media queries: a new breakpoint renders nothing. */
export function OrbMediaVariables({ size, variable, selector }: OrbMediaVariablesProps) {
  const theme = useMantineTheme();
  if (typeof size !== 'object' || size === null) {
    return null;
  }
  const values = size as Record<string, string | number | undefined>;
  const breakpoints = keys(theme.breakpoints).filter((name) => values[name] !== undefined);

  return (
    <InlineStyles
      selector={selector}
      styles={{ [variable]: toCssSize(getBaseValue(size) ?? DEFAULT_SIZE) }}
      media={getSortedBreakpoints(breakpoints, theme.breakpoints).map(({ value }) => ({
        query: `(min-width: ${theme.breakpoints[value]})`,
        styles: { [variable]: toCssSize(values[value]!) },
      }))}
    />
  );
}
