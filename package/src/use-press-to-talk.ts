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
  /** The app has shown it as pressed. Until then it may still be asking for the microphone. */
  granted: boolean;
  since: number;
}

/**
 * A double tap in VoiceOver on iOS or in TalkBack sends a press too, over before anybody could talk:
 * the click that follows it is the one to answer. The signs are those that React Aria looks for.
 */
function isScreenReaderTap({ width, height, pressure, pointerType }: PointerEvent) {
  return /android/i.test(navigator.userAgent)
    ? pointerType === 'mouse' && width === 1 && height === 1 && pressure === 0
    : width === 0 && height === 0;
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
  const pointer = useRef({ down: false, at: -Infinity });
  // Two events may come before the next render, so the handlers read this, not `value`.
  const on = useRef(value);
  on.current = value;
  if (hold.current && value) {
    hold.current.granted = true;
  }

  // `hold` and `on` are refs, and an app that refuses a change renders nothing: this renders.
  const [, render] = useReducer((count: number) => count + 1, 0);

  const set = (next: boolean, reason: OrbPressReason) => {
    on.current = next;
    setValue(next, reason);
    render();
  };

  /** On, or asked for by the press in progress and not answered yet: its end must be told too. */
  const isTalking = () => on.current || hold.current?.granted === false;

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
    hold.current = { by, ends: on.current, granted: on.current, since: performance.now() };
    render();
    if (!on.current) {
      set(true, by);
    }
  };

  const up = (by: Hold['by']) => {
    if (hold.current?.by !== by) {
      return;
    }
    const talking = isTalking();
    const { ends, since } = letGo()!;
    if (!talking) {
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
    const talking = isTalking();
    letGo();
    if (talking) {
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
        if (event.button !== 0 || !event.isPrimary || isScreenReaderTap(event)) {
          return;
        }
        // React keeps the mouse events of a disabled button to itself, but not these.
        if (event.currentTarget.matches(':disabled')) {
          return;
        }
        pointer.current = { down: true, at: performance.now() };
        if (mode !== 'toggle') {
          // Sliding off the button keeps talking.
          event.currentTarget.setPointerCapture?.(event.pointerId);
          down('pointer');
        }
      },
      onPointerUp: (event: PointerEvent) => {
        if (event.isPrimary && pointer.current.down) {
          pointer.current = { down: false, at: performance.now() };
          up('pointer');
        }
      },
      onPointerCancel: (event: PointerEvent) => event.isPrimary && hold.current && end('cancel'),
      onContextMenu: (event: MouseEvent) => hold.current && event.preventDefault(),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'Escape' && isTalking()) {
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
      // `detail` counts the presses of a click: 0 is nobody's, even right after one of ours.
      onClick: (event: MouseEvent) => {
        const ours = event.detail > 0 && performance.now() - pointer.current.at < OWN_CLICK;
        if (mode === 'toggle' || !ours) {
          set(!on.current, 'toggle');
        }
      },
      onBlur: leave,
    },
  };
}
