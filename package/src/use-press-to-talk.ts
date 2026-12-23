import { useUncontrolled, useWindowEvent } from '@mantine/hooks';
import {
  useEffect,
  useReducer,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';

export const ORB_BUTTON_MODES = ['auto', 'hold', 'toggle'] as const;

export type OrbButtonMode = (typeof ORB_BUTTON_MODES)[number];

/**
 * Why the button was pressed or released.
 *
 * - `pointer`, `keyboard`: the start of a press
 * - `latch`: with `pressed: true` for the second time, a short press that stays open
 * - `toggle`: a press that starts or ends an open talk
 * - `release`: the end of a held press
 * - `blur`: the button, the window or the tab was left during a held press
 * - `cancel`: Escape, a gesture taken over by the browser, or `disabled`: throw the recording away
 */
export type OrbPressReason =
  | 'pointer'
  | 'keyboard'
  | 'latch'
  | 'toggle'
  | 'release'
  | 'blur'
  | 'cancel';

/** A press shorter than this stays open, in `auto`, in ms. */
const LATCH = 300;

/** The browser's own click comes within this time from the press it belongs to, in ms. */
const OWN_CLICK = 700;

interface Hold {
  by: 'pointer' | 'keyboard';
  /** The press found the talk open: letting go ends it */
  ends: boolean;
  since: number;
}

interface UsePressToTalkOptions {
  mode: OrbButtonMode;
  disabled: boolean | undefined;
  pressed: boolean | undefined;
  defaultPressed: boolean | undefined;
  onPressedChange: ((pressed: boolean, reason: OrbPressReason) => void) | undefined;
}

export function usePressToTalk({
  mode,
  disabled,
  pressed,
  defaultPressed,
  onPressedChange,
}: UsePressToTalkOptions) {
  const [value, setValue] = useUncontrolled({
    value: pressed,
    defaultValue: defaultPressed,
    finalValue: false,
    onChange: onPressedChange as ((pressed: boolean, ...payload: any[]) => void) | undefined,
  });
  const hold = useRef<Hold | null>(null);
  const lastPointer = useRef(-Infinity);
  // Two events may come before the next render, so the handlers read this, not `value`.
  const on = useRef(value);
  on.current = value;

  // `hold` and `on` are refs, and an app that refuses a change renders nothing: this renders.
  const [, render] = useReducer((count: number) => count + 1, 0);

  const set = (next: boolean, reason: OrbPressReason) => {
    on.current = next;
    setValue(next, reason);
    render();
  };

  const letGo = () => {
    const last = hold.current;
    hold.current = null;
    render();
    return last;
  };

  const down = (by: Hold['by']) => {
    if (hold.current) {
      return;
    }
    hold.current = { by, ends: on.current, since: performance.now() };
    render();
    if (!on.current) {
      set(true, by);
    }
  };

  const up = (by: Hold['by']) => {
    if (hold.current?.by !== by) {
      return;
    }
    const { ends, since } = letGo()!;
    if (!on.current) {
      return; // the app ended the talk meanwhile
    }
    if (ends) {
      set(false, 'toggle');
    } else if (mode === 'auto' && performance.now() - since < LATCH) {
      set(true, 'latch');
    } else {
      set(false, 'release');
    }
  };

  const end = (reason: 'blur' | 'cancel') => {
    letGo();
    if (on.current) {
      set(false, reason);
    }
  };

  const leave = () => {
    if (hold.current) {
      end('blur');
    }
  };

  useWindowEvent('blur', leave);
  useWindowEvent('visibilitychange', () => document.hidden && leave());

  useEffect(() => {
    if (disabled) {
      end('cancel');
    }
    // Only when it is disabled: `end` reads the refs, so an older one does the same.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  return {
    pressed: value,
    held: hold.current !== null,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0 || !event.isPrimary) {
          return;
        }
        lastPointer.current = performance.now();
        if (mode !== 'toggle') {
          // Sliding off the button keeps talking.
          event.currentTarget.setPointerCapture?.(event.pointerId);
          down('pointer');
        }
      },
      onPointerUp: () => {
        lastPointer.current = performance.now();
        up('pointer');
      },
      onPointerCancel: () => hold.current && end('cancel'),
      onContextMenu: (event: MouseEvent) => hold.current && event.preventDefault(),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'Escape' && on.current) {
          event.stopPropagation();
          end('cancel');
        } else if (event.key === 'Enter' && event.repeat) {
          event.preventDefault();
        } else if (event.key === ' ' && mode !== 'toggle') {
          event.preventDefault();
          if (!event.repeat) {
            down('keyboard');
          }
        }
      },
      onKeyUp: (event: KeyboardEvent) => {
        if (event.key === ' ' && mode !== 'toggle') {
          event.preventDefault();
          up('keyboard');
        }
      },
      // Enter, a screen reader and a voice command arrive as a click with no press of ours before it.
      onClick: () => {
        if (mode === 'toggle' || performance.now() - lastPointer.current > OWN_CLICK) {
          set(!on.current, 'toggle');
        }
      },
      onBlur: leave,
    },
  };
}
