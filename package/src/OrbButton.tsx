import {
  createVarsResolver,
  factory,
  UnstyledButton,
  useProps,
  useRandomClassName,
  useStyles,
  type BoxProps,
  type ElementProps,
  type Factory,
  type StylesApiProps,
} from '@mantine/core';
import React, { useEffect } from 'react';
import { Orb, type OrbBaseProps } from './Orb';
import { getFixedSize, OrbMediaVariables } from './OrbMediaVariables';
import { OrbStatus } from './OrbStatus';
import type { OrbState, OrbVariant } from './states';
import { usePressToTalk, type OrbButtonMode, type OrbPressReason } from './use-press-to-talk';
import classes from './OrbButton.module.css';

export type OrbButtonStylesNames = 'root' | 'orb';

export type OrbButtonCssVariables = {
  root: '--orb-button-size';
};

export interface OrbButtonBaseProps extends OrbBaseProps {
  /** What the orb shows. By default `listening` while the talk is open, and `idle` while it is not. */
  state?: OrbState;

  /** `auto`: hold to talk, and a short press stays open until the next one. `hold`: only while held. `toggle`: a press starts, a press stops. @default auto */
  mode?: OrbButtonMode;

  /** Whether the talk is open, controlled. */
  pressed?: boolean;

  /** Whether the talk is open at first. @default false */
  defaultPressed?: boolean;

  /** Called when the talk opens or closes, with the reason. */
  onPressedChange?: (pressed: boolean, reason: OrbPressReason) => void;

  /** Gray and still; a talk that was open is cancelled. */
  disabled?: boolean;
}

export interface OrbButtonProps
  extends
    BoxProps,
    OrbButtonBaseProps,
    Omit<StylesApiProps<OrbButtonFactory>, 'variant'>,
    ElementProps<'button', 'children' | 'color' | 'disabled'> {}

export type OrbButtonFactory = Factory<{
  props: OrbButtonProps;
  ref: HTMLButtonElement;
  stylesNames: OrbButtonStylesNames;
  vars: OrbButtonCssVariables;
  variant: OrbVariant;
}>;

const defaultProps = {
  mode: 'auto',
} satisfies Partial<OrbButtonProps>;

const DISABLED = { colors: ['gray.7', 'gray.6', 'gray.5'], glow: 0, speed: 0 };

/** The app's handler, then ours. */
const chain =
  <E,>(theirs: ((event: E) => void) | undefined, ours: (event: E) => void) =>
  (event: E) => {
    theirs?.(event);
    ours(event);
  };

const varsResolver = createVarsResolver<OrbButtonFactory>((_theme, { size }) => ({
  root: { '--orb-button-size': getFixedSize(size) },
}));

export const OrbButton = factory<OrbButtonFactory>((_props) => {
  const props = useProps('OrbButton', defaultProps, _props);
  const {
    state,
    level,
    variant,
    colors,
    size,
    glow,
    speed,
    labels,
    mode,
    pressed,
    defaultPressed,
    onPressedChange,
    disabled,
    classNames,
    className,
    style,
    styles,
    unstyled,
    vars,
    attributes,
    mod,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onContextMenu,
    onKeyDown,
    onKeyUp,
    onClick,
    onBlur,
    ...others
  } = props;

  const getStyles = useStyles<OrbButtonFactory>({
    name: 'OrbButton',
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

  const responsiveClassName = useRandomClassName();
  const talk = usePressToTalk({ mode, disabled, pressed, defaultPressed, onPressedChange });
  const shown = state ?? (talk.pressed ? 'listening' : 'idle');

  const named = Boolean(others['aria-label'] || others['aria-labelledby'] || others.title);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && !named) {
      // oxlint-disable-next-line no-console
      console.warn(
        '[@gfazioli/mantine-orb] Orb.Button has no words of its own: give it an aria-label.'
      );
    }
  }, [named]);

  return (
    <>
      <OrbMediaVariables
        size={size}
        variable="--orb-button-size"
        selector={`.${responsiveClassName}`}
      />
      <UnstyledButton
        aria-pressed={talk.pressed}
        // Safari focuses a button on a click only with a tabindex, and Escape goes to what has the focus.
        // Never `focus()` on the press: Safari answers with a blur, which ends it.
        tabIndex={0}
        // Escape ends the talk, not the Modal around it, which listens before any handler here.
        data-mantine-stop-propagation={talk.pressed || talk.held || undefined}
        {...getStyles('root', { className: responsiveClassName })}
        disabled={disabled}
        mod={[{ held: talk.held, mode }, mod]}
        onPointerDown={chain(onPointerDown, talk.handlers.onPointerDown)}
        onPointerUp={chain(onPointerUp, talk.handlers.onPointerUp)}
        onPointerCancel={chain(onPointerCancel, talk.handlers.onPointerCancel)}
        onContextMenu={chain(onContextMenu, talk.handlers.onContextMenu)}
        onKeyDown={chain(onKeyDown, talk.handlers.onKeyDown)}
        onKeyUp={chain(onKeyUp, talk.handlers.onKeyUp)}
        onClick={chain(onClick, talk.handlers.onClick)}
        onBlur={chain(onBlur, talk.handlers.onBlur)}
        {...others}
      >
        <Orb
          {...getStyles('orb')}
          state={shown}
          level={level}
          variant={variant}
          colors={colors}
          glow={glow}
          speed={speed}
          {...(disabled ? DISABLED : undefined)}
          size="var(--orb-button-size)"
        />
      </UnstyledButton>
      {/* Beside the button: what is inside one is presentational. */}
      {labels && <OrbStatus state={shown} labels={labels} />}
    </>
  );
});

OrbButton.classes = classes;
OrbButton.varsResolver = varsResolver;
OrbButton.displayName = 'OrbButton';
