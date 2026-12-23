import {
  Box,
  createVarsResolver,
  factory,
  useMantineTheme,
  useProps,
  useRandomClassName,
  useStyles,
  type BoxProps,
  type ElementProps,
  type Factory,
  type StylesApiProps,
} from '@mantine/core';
import { useMergedRef } from '@mantine/hooks';
import React, { useEffect, useMemo, useRef } from 'react';
import type { OrbLevel } from './audio-level';
import { resolveColors, type OrbColors } from './colors';
import { OrbDrawing } from './engine';
import { OrbButton } from './OrbButton';
import { getFixedSize, OrbMediaVariables, type OrbSize } from './OrbMediaVariables';
import { OrbStatus, type OrbLabels } from './OrbStatus';
import type { OrbState, OrbVariant } from './states';
import classes from './Orb.module.css';

export type OrbStylesNames = 'root' | 'canvas' | 'fallback' | 'fallbackLayer';

export type OrbCssVariables = {
  root:
    | '--orb-size'
    | '--orb-color-1'
    | '--orb-color-2'
    | '--orb-color-3'
    | '--orb-glow'
    | '--orb-speed';
};

export interface OrbBaseProps {
  /** What the assistant is doing. @default idle */
  state?: OrbState;

  /** The voice, from `0` to `1`: a number, or an object with a `get` method such as the `level` of `useAudioLevel`. Only `listening` and `speaking` follow it. @default 0 */
  level?: number | Pick<OrbLevel, 'get'>;

  /** The figure. @default fluid */
  variant?: OrbVariant;

  /** One to three colors of the theme or CSS colors, or a list for each state. Each state has a palette of its own by default. */
  colors?: OrbColors;

  /** Side of the layout box: a key of the scale, a CSS value, or an object with breakpoints. @default md */
  size?: OrbSize;

  /** Strength of the halo, from `0` to `2`. @default 1 */
  glow?: number;

  /** Multiplies every movement; `0` is a still picture. @default 1 */
  speed?: number;

  /** What a screen reader says when the state changes. A state without a label is silent. */
  labels?: OrbLabels;
}

export interface OrbProps
  extends
    BoxProps,
    OrbBaseProps,
    Omit<StylesApiProps<OrbFactory>, 'variant'>,
    ElementProps<'span', 'children' | 'color'> {}

export type OrbFactory = Factory<{
  props: OrbProps;
  ref: HTMLSpanElement;
  stylesNames: OrbStylesNames;
  vars: OrbCssVariables;
  variant: OrbVariant;
  staticComponents: {
    Button: typeof OrbButton;
  };
}>;

const defaultProps = {
  state: 'idle',
  variant: 'fluid',
  size: 'md',
  glow: 1,
  speed: 1,
} satisfies Partial<OrbProps>;

const varsResolver = createVarsResolver<OrbFactory>(
  (theme, { state, colors, size, glow, speed }) => {
    const [deep, main, light] = resolveColors(colors, state!, theme);
    return {
      root: {
        '--orb-size': getFixedSize(size),
        '--orb-color-1': deep,
        '--orb-color-2': main,
        '--orb-color-3': light,
        '--orb-glow': String(glow),
        '--orb-speed': String(speed),
      },
    };
  }
);

export const Orb = factory<OrbFactory>((_props) => {
  const props = useProps('Orb', defaultProps, _props);
  const {
    state,
    level,
    variant,
    colors,
    size,
    glow,
    speed,
    labels,
    classNames,
    className,
    style,
    styles,
    unstyled,
    vars,
    attributes,
    mod,
    ref,
    ...others
  } = props;

  const getStyles = useStyles<OrbFactory>({
    name: 'Orb',
    classes,
    props,
    className,
    style,
    classNames,
    styles,
    unstyled,
    attributes,
    vars,
    varsResolver,
  });

  const theme = useMantineTheme();
  const responsiveClassName = useRandomClassName();
  const root = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<OrbDrawing | null>(null);
  const mergedRef = useMergedRef(root, ref);

  const rootStyles = getStyles('root', { className: responsiveClassName });
  const look = JSON.stringify([rootStyles.className, rootStyles.style]);
  // A new object when the three colors may have changed: the drawing reads them from the page.
  const paint = useMemo(() => ({ look, theme }), [look, theme]);
  const drawn = { state, level, variant, glow, speed, colors: paint };

  useEffect(() => {
    const created = new OrbDrawing(root.current!, canvas.current!, drawn);
    drawing.current = created;
    return () => {
      drawing.current = null;
      created.destroy();
    };
    // Mounted once: the effect below hands over every later change.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => drawing.current?.update(drawn));

  const named = Boolean(others['aria-label'] || others['aria-labelledby']);

  return (
    <>
      <OrbMediaVariables size={size} variable="--orb-size" selector={`.${responsiveClassName}`} />
      <Box
        component="span"
        aria-hidden={named || labels ? undefined : true}
        role={named ? (labels ? 'group' : 'img') : undefined}
        {...rootStyles}
        variant={variant}
        mod={[{ state, frozen: speed === 0 }, mod]}
        {...others}
        ref={mergedRef}
      >
        <span {...getStyles('fallback')} aria-hidden>
          <span {...getStyles('fallbackLayer')} />
          <span {...getStyles('fallbackLayer')} />
          <span {...getStyles('fallbackLayer')} />
          <span {...getStyles('fallbackLayer')} />
        </span>
        <canvas {...getStyles('canvas')} ref={canvas} aria-hidden />
        {labels && <OrbStatus state={state} labels={labels} />}
      </Box>
    </>
  );
});

Orb.classes = classes;
Orb.varsResolver = varsResolver;
Orb.displayName = 'Orb';
Orb.Button = OrbButton;
