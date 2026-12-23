import type { OrbButtonFactory, OrbFactory } from '@gfazioli/mantine-orb';
import type { StylesApiData } from '../components/styles-api.types';

export const OrbStylesApi: StylesApiData<OrbFactory> = {
  selectors: {
    root: 'Root element, a square of the size asked for',
    canvas: 'The drawing, 1.6 times the root and out of flow, so that halo and ripples have room',
    fallback: 'The CSS drawing: before the first frame, without WebGL and in forced colors',
    fallbackLayer: 'One of the four layers of the CSS drawing',
  },

  vars: {
    root: {
      '--orb-size': 'Side of the root',
      '--orb-color-1': 'Deep color of the state',
      '--orb-color-2': 'Main color of the state',
      '--orb-color-3': 'Light color of the state',
      '--orb-glow': 'Strength of the halo in the CSS drawing',
      '--orb-speed': 'Speed of the CSS drawing',
    },
  },

  modifiers: [
    { modifier: 'data-state', selector: 'root', value: 'Value of the `state` prop' },
    { modifier: 'data-variant', selector: 'root', value: 'Value of the `variant` prop' },
    { modifier: 'data-frozen', selector: 'root', condition: '`speed` is `0`' },
    { modifier: 'data-ready', selector: 'root', condition: 'The canvas has its first frame' },
    { modifier: 'data-css', selector: 'root', condition: 'The CSS drawing is the final one' },
    { modifier: 'data-offscreen', selector: 'root', condition: 'The orb is out of the viewport' },
  ],
};

export const OrbButtonStylesApi: StylesApiData<OrbButtonFactory> = {
  selectors: {
    root: 'Root element, the button',
    orb: 'Root element of the orb inside',
  },

  vars: {
    root: {
      '--orb-button-size': 'Side of the button and of its orb',
    },
  },

  modifiers: [
    { modifier: 'data-mode', selector: 'root', value: 'Value of the `mode` prop' },
    { modifier: 'data-held', selector: 'root', condition: 'A pointer or a key holds the button' },
  ],
};
