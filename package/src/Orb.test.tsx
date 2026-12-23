import { createTheme, MantineProvider } from '@mantine/core';
import { act, fireEvent, render as testingRender, screen } from '@testing-library/react';
import React, { createRef, Profiler, StrictMode, useState } from 'react';
import { Orb, type OrbButtonProps, type OrbLevel, type OrbProps } from './index';

// jsdom has no PointerEvent
class PointerEventMock extends MouseEvent {
  pointerId: number;
  isPrimary: boolean;
  pointerType: string;
  pressure: number;
  width: number;
  height: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.isPrimary = init.isPrimary ?? true;
    this.pointerType = init.pointerType ?? 'mouse';
    this.pressure = init.pressure ?? 0.5;
    this.width = init.width ?? 1;
    this.height = init.height ?? 1;
  }
}
window.PointerEvent ??= PointerEventMock as unknown as typeof PointerEvent;

const ui = (node: React.ReactNode, theme = {}) => (
  <MantineProvider theme={theme}>{node}</MantineProvider>
);
const render = (node: React.ReactNode, theme = {}) => {
  const view = testingRender(ui(node, theme));
  return { ...view, update: (next: React.ReactNode) => view.rerender(ui(next, theme)) };
};
const root = () => document.querySelector<HTMLElement>('.mantine-Orb-root')!;
const variable = (name: string) => root().style.getPropertyValue(name);
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('Orb', () => {
  it('has a display name, its styles and its button', () => {
    expect(Orb.displayName).toBe('Orb');
    expect(Orb.Button.displayName).toBe('OrbButton');
    expect(Orb.extend({})).toEqual({});
  });

  it('gives the ref, the class, the style and other props to the root', () => {
    const ref = createRef<HTMLSpanElement>();
    render(
      <Orb ref={ref} className="mine" style={{ margin: 3 }} id="orb" data-test="yes" mt={8} />
    );
    expect(ref.current).toBe(root());
    expect(root()).toHaveClass('mine');
    expect(root()).toHaveStyle({ margin: '3px' });
    expect(root()).toHaveAttribute('id', 'orb');
    expect(root()).toHaveAttribute('data-test', 'yes');
  });

  it('is a span, so that it can sit in a line of text and in a button', () => {
    render(<Orb labels={{ idle: 'Ready' }} />);
    expect(root().tagName).toBe('SPAN');
    expect(root().querySelector('div, p')).toBeNull();
  });

  it('puts state, variant and a stopped clock in data attributes', () => {
    const { update } = render(<Orb />);
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(root()).toHaveAttribute('data-variant', 'fluid');
    expect(root()).not.toHaveAttribute('data-frozen');
    update(<Orb state="thinking" variant="rings" speed={0} mod={{ mine: true }} />);
    expect(root()).toHaveAttribute('data-state', 'thinking');
    expect(root()).toHaveAttribute('data-variant', 'rings');
    expect(root()).toHaveAttribute('data-frozen');
    expect(root()).toHaveAttribute('data-mine');
  });

  it('takes the Styles API', () => {
    render(
      <Orb
        classNames={{ canvas: 'c', fallback: 'f', fallbackLayer: 'l' }}
        styles={{ canvas: { opacity: 0.5 } }}
        vars={() => ({ root: { '--orb-glow': '7' } })}
        attributes={{ canvas: { 'data-mine': 'yes' } }}
      />
    );
    expect(root().querySelector('canvas')).toHaveClass('c', 'mantine-Orb-canvas');
    expect(root().querySelector('canvas')).toHaveStyle({ opacity: '0.5' });
    expect(root().querySelector('canvas')).toHaveAttribute('data-mine', 'yes');
    expect(root().querySelectorAll('.f > .l')).toHaveLength(4);
    expect(variable('--orb-glow')).toBe('7');
  });

  it('takes its default props from the theme', () => {
    render(
      <Orb />,
      createTheme({ components: { Orb: { defaultProps: { variant: 'particles', size: 'xl' } } } })
    );
    expect(root()).toHaveAttribute('data-variant', 'particles');
    expect(variable('--orb-size')).toContain('--orb-size-xl');
  });

  describe('size', () => {
    it.each([
      ['sm', 'var(--orb-size-sm, calc(2.5rem * var(--mantine-scale)))'],
      [48, 'calc(3rem * var(--mantine-scale))'],
      ['6em', '6em'],
      ['var(--mine)', 'var(--mine)'],
    ])('%p is %p', (size, value) => {
      render(<Orb size={size} />);
      expect(variable('--orb-size')).toBe(value);
    });

    it('is medium by default', () => {
      render(<Orb />);
      expect(variable('--orb-size')).toContain('--orb-size-md');
    });

    it('changes with the viewport in media queries, never in a render', () => {
      render(<Orb size={{ base: 'sm', md: 200 }} />);
      expect(variable('--orb-size')).toBe('');
      const css = document.querySelector('style[data-mantine-styles="inline"]')!.textContent!;
      const name = css.match(/\.([^{\s]+)\s*\{/)![1];
      expect(root()).toHaveClass(name);
      expect(css).toContain('--orb-size-sm');
      expect(css).toMatch(/@media\s*\(min-width: 62em\)/);
      expect(css).toContain('--orb-size:calc(12.5rem * var(--mantine-scale))');
    });
  });

  describe('colors', () => {
    const colors = () => [1, 2, 3].map((index) => variable(`--orb-color-${index}`));

    it('has a palette for each state', () => {
      const { update } = render(<Orb />);
      const idle = colors();
      expect(idle).toEqual([
        'var(--mantine-color-indigo-7)',
        'var(--mantine-color-violet-5)',
        'var(--mantine-color-cyan-4)',
      ]);
      update(<Orb state="listening" />);
      expect(colors()).not.toEqual(idle);
    });

    it('makes deep and light out of one color', () => {
      render(<Orb colors={['blue']} />);
      expect(colors()).toEqual([
        'color-mix(in oklab, var(--mantine-color-blue-5), black 22%)',
        'var(--mantine-color-blue-5)',
        'color-mix(in oklab, var(--mantine-color-blue-5), white 45%)',
      ]);
    });

    it('puts the mix of two in the middle', () => {
      render(<Orb colors={['blue.8', '#fff']} />);
      expect(colors()).toEqual([
        'var(--mantine-color-blue-8)',
        'color-mix(in oklab, var(--mantine-color-blue-8), #fff)',
        '#fff',
      ]);
    });

    it('takes the first three of many', () => {
      render(<Orb colors={['red.1', 'red.2', 'red.3', 'red.4']} />);
      expect(colors()).toEqual([
        'var(--mantine-color-red-1)',
        'var(--mantine-color-red-2)',
        'var(--mantine-color-red-3)',
      ]);
    });

    it('takes a list for each state, and the palette where there is none', () => {
      const lists: OrbProps['colors'] = { idle: ['red.1', 'red.2', 'red.3'], thinking: [] };
      const { update } = render(<Orb colors={lists} />);
      expect(colors()[0]).toBe('var(--mantine-color-red-1)');
      update(<Orb colors={lists} state="thinking" />);
      const thinking = colors();
      update(<Orb state="thinking" />);
      expect(colors()).toEqual(thinking);
    });
  });

  describe('what a screen reader finds', () => {
    it('is nothing without a name or labels', () => {
      render(<Orb />);
      expect(root()).toHaveAttribute('aria-hidden', 'true');
    });

    it('is a picture with a name', () => {
      render(<Orb aria-label="Assistant" />);
      expect(screen.getByRole('img', { name: 'Assistant' })).toBe(root());
      expect(root()).not.toHaveAttribute('aria-hidden');
    });

    it('is a status with labels, and a named group with both', () => {
      const labels = { idle: 'Ready' };
      const { update } = render(<Orb labels={labels} />);
      expect(root()).not.toHaveAttribute('aria-hidden');
      expect(root()).not.toHaveAttribute('role');
      expect(screen.getByRole('status')).toHaveTextContent('Ready');
      update(<Orb labels={labels} aria-label="Assistant" />);
      expect(screen.getByRole('group', { name: 'Assistant' })).toBe(root());
    });

    it('says a state only once it has settled', () => {
      const labels = { idle: 'Ready', listening: 'Listening', speaking: 'Speaking' };
      const { update } = render(<Orb labels={labels} />);
      const status = screen.getByRole('status');

      update(<Orb labels={labels} state="listening" />);
      wait(400);
      expect(status).toHaveTextContent('Ready');
      update(<Orb labels={labels} state="speaking" />);
      wait(400);
      expect(status).toHaveTextContent('Ready');
      wait(100);
      expect(status).toHaveTextContent('Speaking');

      update(<Orb labels={labels} state="thinking" />);
      wait(500);
      expect(status).toBeEmptyDOMElement();
    });
  });

  it('never renders while the level moves', () => {
    let value = 0;
    const listeners = new Set<(level: number) => void>();
    const level: OrbLevel = {
      get: () => value,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    };
    const renders = jest.fn();
    render(
      <Profiler id="orb" onRender={renders}>
        <Orb state="speaking" level={level} />
      </Profiler>
    );
    const before = renders.mock.calls.length;
    for (let i = 0; i < 50; i += 1) {
      value = i / 50;
      act(() => listeners.forEach((listener) => listener(value)));
      wait(16);
    }
    expect(renders).toHaveBeenCalledTimes(before);
  });

  it('comes and goes twice in strict mode without a word', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = render(
      <StrictMode>
        <Orb state="speaking" level={0.5} />
      </StrictMode>
    );
    expect(root()).toHaveAttribute('data-css');
    unmount();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('is in the page from the server, with the colors of its state', () => {
    const globals = globalThis as any;
    const { MessageChannel, TextEncoder } = globals;
    globals.TextEncoder ??= require('util').TextEncoder;
    globals.MessageChannel ??= class {
      port1 = {};
      port2 = { postMessage() {} };
    };
    const { renderToString } = require('react-dom/server');
    const html = renderToString(ui(<Orb state="thinking" colors={['pink.4']} size={64} />));
    expect(html).toContain('data-state="thinking"');
    expect(html).toContain('--orb-color-2:var(--mantine-color-pink-4)');
    expect(html).not.toContain('data-ready');
    expect(html.match(/mantine-Orb-fallbackLayer/g)).toHaveLength(4);
    globals.TextEncoder = TextEncoder;
    globals.MessageChannel = MessageChannel;
  });
});

describe('Orb.Button', () => {
  const changes = jest.fn();
  const button = () => screen.getByRole('button');
  const talk = (props: Partial<OrbButtonProps> = {}) =>
    render(<Orb.Button aria-label="Talk" onPressedChange={changes} {...props} />);
  const said = () => changes.mock.calls.map((call) => call.join(' '));
  const pressed = () => button().getAttribute('aria-pressed') === 'true';

  /** The click of a real press has a `detail` of 1. */
  const press = (ms: number) => {
    fireEvent.pointerDown(button());
    wait(ms);
    fireEvent.pointerUp(button());
    fireEvent.click(button(), { detail: 1 });
  };
  const space = (ms: number) => {
    const down = fireEvent.keyDown(button(), { key: ' ' });
    wait(ms);
    const up = fireEvent.keyUp(button(), { key: ' ' });
    return { down, up };
  };
  /** What Enter, a screen reader and a voice command send: a click and nothing before it. */
  const click = () => fireEvent.click(button(), { detail: 0 });

  beforeEach(() => changes.mockClear());

  it('is a button with a constant name and a pressed state', () => {
    talk({ labels: { idle: 'Ready', listening: 'Listening' } });
    expect(button()).toHaveAttribute('type', 'button');
    expect(button()).toHaveAttribute('aria-pressed', 'false');
    expect(button().querySelector('.mantine-Orb-root')).toHaveAttribute('aria-hidden', 'true');
    // The status is beside the button: what is inside one is presentational.
    expect(button()).not.toContainElement(screen.getByRole('status'));
    click();
    expect(button()).toHaveAttribute('aria-pressed', 'true');
    expect(button()).toHaveAccessibleName('Talk');
  });

  it('listens while it is on, unless the app has a better idea', () => {
    const { update } = talk({ defaultPressed: true });
    expect(root()).toHaveAttribute('data-state', 'listening');
    update(<Orb.Button aria-label="Talk" defaultPressed state="thinking" />);
    expect(root()).toHaveAttribute('data-state', 'thinking');
  });

  describe('auto', () => {
    it('talks while it is held', () => {
      talk();
      press(450);
      expect(said()).toEqual(['true pointer', 'false release']);
    });

    it('stays open after a short press, until the next one', () => {
      talk();
      press(100);
      expect(said()).toEqual(['true pointer', 'true latch']);
      expect(pressed()).toBe(true);
      wait(1000);
      press(100);
      expect(said()).toEqual(['true pointer', 'true latch', 'false toggle']);
    });

    it('does the same with Space, and never scrolls the page', () => {
      talk();
      expect(space(100)).toEqual({ down: false, up: false });
      expect(said()).toEqual(['true keyboard', 'true latch']);
      wait(1000);
      space(100);
      expect(said()).toHaveLength(3);
      changes.mockClear();
      space(500);
      expect(said()).toEqual(['true keyboard', 'false release']);
    });

    it('ignores the repeats of a held key', () => {
      talk();
      fireEvent.keyDown(button(), { key: ' ' });
      wait(500);
      expect(fireEvent.keyDown(button(), { key: ' ', repeat: true })).toBe(false);
      expect(fireEvent.keyDown(button(), { key: 'Enter', repeat: true })).toBe(false);
      expect(said()).toEqual(['true keyboard']);
    });
  });

  describe('hold', () => {
    it('stops with the finger, however short the press', () => {
      talk({ mode: 'hold' });
      press(100);
      expect(said()).toEqual(['true pointer', 'false release']);
    });

    it('can still be left open without holding a key', () => {
      talk({ mode: 'hold' });
      click();
      click();
      expect(said()).toEqual(['true toggle', 'false toggle']);
    });
  });

  describe('toggle', () => {
    it('starts with a press and stops with the next', () => {
      talk({ mode: 'toggle' });
      press(450);
      press(50);
      expect(said()).toEqual(['true toggle', 'false toggle']);
    });

    it('leaves Space to the browser', () => {
      talk({ mode: 'toggle' });
      expect(space(50)).toEqual({ down: true, up: true });
      expect(said()).toEqual([]);
    });

    it('survives the loss of focus', () => {
      talk({ mode: 'toggle' });
      click();
      fireEvent.blur(button());
      fireEvent(window, new Event('blur'));
      expect(pressed()).toBe(true);
    });
  });

  it.each(['auto', 'hold', 'toggle'] as const)(
    'throws the talk away with Escape, in %s',
    (mode) => {
      const outside = jest.fn();
      render(
        <div role="presentation" onKeyDown={outside}>
          <Orb.Button aria-label="Talk" mode={mode} onPressedChange={changes} />
        </div>
      );
      fireEvent.keyDown(button(), { key: 'Escape' });
      expect(outside).toHaveBeenCalledTimes(1);
      click();
      fireEvent.keyDown(button(), { key: 'Escape' });
      expect(said()).toEqual(['true toggle', 'false cancel']);
      // A dialog around it stays open.
      expect(outside).toHaveBeenCalledTimes(1);
    }
  );

  it.each([
    ['the button', () => fireEvent.blur(button())],
    ['the window', () => fireEvent(window, new Event('blur'))],
    [
      'the tab',
      () => {
        const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        fireEvent(document, new Event('visibilitychange', { bubbles: true }));
        hidden.mockRestore();
      },
    ],
  ])('ends a held press when %s loses focus', (_what, leave) => {
    talk();
    fireEvent.pointerDown(button());
    act(leave);
    fireEvent.pointerUp(button());
    expect(said()).toEqual(['true pointer', 'false blur']);
  });

  it('keeps an open talk when focus moves on', () => {
    talk();
    press(100);
    fireEvent.blur(button());
    expect(pressed()).toBe(true);
  });

  it('throws the talk away when the browser takes the gesture', () => {
    talk();
    fireEvent.pointerDown(button());
    fireEvent.pointerCancel(button());
    expect(said()).toEqual(['true pointer', 'false cancel']);
  });

  it('answers to the primary button of the first finger only', () => {
    talk();
    fireEvent.pointerDown(button(), { button: 2 });
    fireEvent.pointerDown(button(), { isPrimary: false });
    expect(said()).toEqual([]);
    fireEvent.pointerDown(button());
    fireEvent.pointerUp(button(), { isPrimary: false });
    fireEvent.pointerCancel(button(), { isPrimary: false });
    expect(said()).toEqual(['true pointer']);
  });

  it('opens no menu while it is held', () => {
    talk();
    expect(fireEvent.contextMenu(button())).toBe(true);
    fireEvent.pointerDown(button());
    expect(fireEvent.contextMenu(button())).toBe(false);
  });

  it('throws the talk away when it is disabled', () => {
    const { update } = talk({ defaultPressed: true });
    update(<Orb.Button aria-label="Talk" onPressedChange={changes} disabled />);
    expect(said()).toEqual(['false cancel']);
    expect(button()).toBeDisabled();
    expect(root()).toHaveAttribute('data-frozen');
    expect(variable('--orb-color-1')).toBe('var(--mantine-color-gray-7)');
  });

  it('takes no press while it is disabled', () => {
    talk({ disabled: true });
    press(100);
    press(450);
    expect(said()).toEqual([]);
  });

  it('answers to Enter right after a press', () => {
    talk();
    press(100);
    click();
    expect(said()).toEqual(['true pointer', 'true latch', 'false toggle']);
  });

  it.each([
    ['VoiceOver on iOS', 'iPhone', { width: 0, height: 0, pointerType: 'touch' }],
    ['TalkBack', 'Android', { width: 1, height: 1, pointerType: 'mouse', pressure: 0 }],
  ])('opens and closes with the double tap of %s, where others hold', (_name, agent, tap) => {
    const userAgent = jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
    talk({ mode: 'hold' });
    for (let i = 0; i < 2; i += 1) {
      fireEvent.pointerDown(button(), tap);
      fireEvent.pointerUp(button(), tap);
      fireEvent.click(button(), { detail: 1 });
    }
    expect(said()).toEqual(['true toggle', 'false toggle']);
    userAgent.mockRestore();
  });

  it('keeps Escape from a dialog around it only while it is on', () => {
    talk();
    expect(button()).not.toHaveAttribute('data-mantine-stop-propagation');
    press(100);
    expect(button()).toHaveAttribute('data-mantine-stop-propagation', 'true');
  });

  it('keeps Escape from a dialog during a press that the app has not answered yet', () => {
    talk({ pressed: false });
    fireEvent.pointerDown(button());
    expect(button()).toHaveAttribute('data-mantine-stop-propagation', 'true');
  });

  it('can have the focus in Safari too, where Escape would miss it', () => {
    talk();
    expect(button()).toHaveAttribute('tabindex', '0');
  });

  it('says nothing when it mounts disabled', () => {
    talk({ disabled: true });
    expect(said()).toEqual([]);
  });

  describe('controlled', () => {
    it('shows what the app says', () => {
      talk({ pressed: false });
      click();
      expect(said()).toEqual(['true toggle']);
      expect(pressed()).toBe(false);
      // Refused once, it asks again: it does not believe that it is on.
      click();
      expect(said()).toEqual(['true toggle', 'true toggle']);
    });

    it('stays off when the app ends the talk during a held press', () => {
      let stop = () => {};
      function App() {
        const [on, setOn] = useState(false);
        stop = () => setOn(false);
        return (
          <Orb.Button
            aria-label="Talk"
            pressed={on}
            onPressedChange={(next, reason) => {
              setOn(next);
              changes(next, reason);
            }}
          />
        );
      }
      render(<App />);
      fireEvent.pointerDown(button());
      wait(400);
      act(() => stop());
      fireEvent.pointerUp(button());
      fireEvent.click(button(), { detail: 1 });
      expect(said()).toEqual(['true pointer']);
      expect(pressed()).toBe(false);
    });

    it.each([
      ['hold', 150, 'false release'],
      ['auto', 150, 'true latch'],
      ['auto', 400, 'false release'],
    ] as const)(
      'tells the end of a press that the app has not answered yet, in %s after %d ms',
      (mode, ms, last) => {
        talk({ mode, pressed: false });
        press(ms);
        expect(said()).toEqual(['true pointer', last]);
      }
    );

    it('can be left and cancelled before the app answers', () => {
      talk({ pressed: false });
      fireEvent.pointerDown(button());
      fireEvent.blur(button());
      fireEvent.pointerDown(button());
      fireEvent.keyDown(button(), { key: 'Escape' });
      expect(said()).toEqual(['true pointer', 'false blur', 'true pointer', 'false cancel']);
    });
  });

  it("runs the app's own handlers too", () => {
    const onClick = jest.fn();
    const onPointerDown = jest.fn();
    talk({ onClick, onPointerDown });
    press(50);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(said()).toEqual(['true pointer', 'true latch']);
  });

  it('asks for a name', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    talk();
    expect(warn).not.toHaveBeenCalled();
    render(<Orb.Button />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('aria-label'));
    warn.mockRestore();
  });

  it('has one size for the button and its orb, responsive too', () => {
    const { update } = talk({ size: 'lg' });
    expect(button().style.getPropertyValue('--orb-button-size')).toContain('--orb-size-lg');
    expect(variable('--orb-size')).toBe('var(--orb-button-size)');
    update(<Orb.Button aria-label="Talk" size={{ base: 40, sm: 80 }} />);
    expect(button().style.getPropertyValue('--orb-button-size')).toBe('');
    expect(document.querySelector('style[data-mantine-styles="inline"]')!.textContent).toContain(
      '--orb-button-size:calc(5rem'
    );
  });
});
