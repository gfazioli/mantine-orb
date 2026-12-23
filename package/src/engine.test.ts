import type { OrbDrawing, OrbDrawingProps } from './engine';

/** A WebGL that accepts everything, links every program and draws nothing. */
function createGl() {
  const known: Record<string, unknown> = {
    LINK_STATUS: 'link',
    getProgramParameter: (_program: unknown, name: unknown) => (name === 'link' ? true : 0),
    isContextLost: () => false,
  };
  const calls: Record<string, jest.Mock> = {};
  return new Proxy(calls, {
    get: (_target, name: string) =>
      name in known
        ? known[name]
        : (calls[name] ??= jest.fn(() => (name.startsWith('create') ? {} : undefined))),
  });
}

let engine: typeof import('./engine');
let frames: FrameRequestCallback[] = [];
let now = 0;
let contexts: { canvas: HTMLCanvasElement; gl: ReturnType<typeof createGl> }[] = [];
let refuse = false;
let onIntersect: ((visible: boolean) => void)[] = [];
let media: Record<string, { matches: boolean; change?: () => void }> = {};

/** Runs the frames asked for so far, `ms` after the last ones; answers how many there were. */
function frame(ms = 1000 / 60) {
  now += ms;
  const due = frames;
  frames = [];
  due.forEach((callback) => callback(now));
  return due.length;
}

const run = (count: number, ms?: number) => {
  for (let i = 0; i < count; i += 1) {
    frame(ms);
  }
};

const PROPS: OrbDrawingProps = {
  state: 'listening',
  variant: 'fluid',
  level: 0,
  glow: 1,
  speed: 1,
  colors: null,
};

function mount(props: Partial<OrbDrawingProps> = {}, width = 100) {
  const root = document.createElement('span');
  const canvas = document.createElement('canvas');
  Object.defineProperty(root, 'offsetWidth', { value: width, configurable: true });
  root.append(canvas);
  document.body.append(root);
  let all = { ...PROPS, ...props };
  const drawing = new engine.OrbDrawing(root, canvas, all);
  return {
    root,
    canvas,
    drawing,
    update: (next: Partial<OrbDrawingProps>) => {
      all = { ...all, ...next };
      drawing.update(all);
    },
  };
}

const shape = (drawing: OrbDrawing) => drawing.uniforms(0, 0).uShape;
const flow = (drawing: OrbDrawing) => drawing.uniforms(0, 0).uFlow;

beforeEach(() => {
  frames = [];
  now = 1000;
  contexts = [];
  refuse = false;
  onIntersect = [];
  media = {};
  document.body.innerHTML = '';

  (window as any).WebGLRenderingContext = class {};
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(
    this: HTMLCanvasElement,
    type: string
  ) {
    if (type === '2d') {
      return { canvas: this, clearRect: jest.fn(), drawImage: jest.fn() } as any;
    }
    if (refuse) {
      return null;
    }
    const gl = createGl();
    contexts.push({ canvas: this, gl });
    return gl as any;
  });
  jest
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((callback) => frames.push(callback));
  jest.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        get matches() {
          return media[query]?.matches ?? false;
        },
        addEventListener: (_type: string, change: () => void) => {
          media[query] = { matches: media[query]?.matches ?? false, change };
        },
      }) as unknown as MediaQueryList
  );
  (window as any).IntersectionObserver = class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      onIntersect.push((isIntersecting) => callback([{ isIntersecting }]));
    }
    observe() {
      onIntersect[onIntersect.length - 1](true);
    }
    disconnect() {}
  };
  jest.isolateModules(() => {
    engine = require('./engine');
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  delete (window as any).WebGLRenderingContext;
  delete (window as any).IntersectionObserver;
});

function setMedia(query: string, matches: boolean) {
  media[query] = { ...media[query], matches };
  media[query].change?.();
}

describe('the shared renderer', () => {
  it('draws sixty orbs with one context and one frame loop', () => {
    const orbs = Array.from({ length: 60 }, () => mount());
    expect(contexts).toHaveLength(1);
    for (let i = 0; i < 10; i += 1) {
      expect(frame()).toBe(1);
    }
    expect(orbs.every(({ root }) => root.hasAttribute('data-ready'))).toBe(true);
  });

  it('does not start a second loop when a frame wakes it', () => {
    const { update } = mount({
      level: {
        get: () => {
          update({ glow: 0.5 });
          return 0.5;
        },
      },
    });
    for (let i = 0; i < 10; i += 1) {
      expect(frame()).toBe(1);
    }
  });

  it('stops off screen and starts again in view', () => {
    const { root } = mount();
    run(3);
    onIntersect[0](false);
    expect(root).toHaveAttribute('data-offscreen');
    run(2);
    expect(frame()).toBe(0);
    onIntersect[0](true);
    expect(root).not.toHaveAttribute('data-offscreen');
    expect(frame()).toBe(1);
  });

  it('stops when the last orb is gone', () => {
    const { drawing, root } = mount();
    run(3);
    drawing.destroy();
    run(2);
    expect(frame()).toBe(0);
    expect(root).not.toHaveAttribute('data-ready');
  });

  it('shows the CSS drawing while the context is lost, and comes back', () => {
    const { root } = mount({ level: 1 });
    run(3);
    const { canvas } = contexts[0];
    const lost = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true);
    expect(root).toHaveAttribute('data-css');
    run(60);
    expect(root).not.toHaveAttribute('data-ready');
    expect(root.style.getPropertyValue('--orb-level')).toBe('1.000');

    canvas.dispatchEvent(new Event('webglcontextrestored'));
    run(2);
    expect(root).toHaveAttribute('data-ready');
    expect(root).not.toHaveAttribute('data-css');
    expect(contexts).toHaveLength(1);
  });

  it('leaves the picture to CSS where WebGL is refused', () => {
    refuse = true;
    const { root } = mount({ state: 'idle' });
    expect(root).toHaveAttribute('data-css');
    run(2);
    expect(root).not.toHaveAttribute('data-ready');
    expect(frame()).toBe(0);
  });

  it('asks for no context where the browser has no WebGL', () => {
    delete (window as any).WebGLRenderingContext;
    const { root } = mount();
    expect(root).toHaveAttribute('data-css');
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
  });

  it('moves the CSS drawing with the level, and only while somebody talks', () => {
    refuse = true;
    const { root, update } = mount({ level: 1 });
    run(60);
    expect(root.style.getPropertyValue('--orb-level')).toBe('1.000');
    update({ state: 'thinking' });
    run(120);
    // Back to its own size, or it stays swollen for the whole of the next state.
    expect(root.style.getPropertyValue('--orb-level')).toBe('0.000');
    expect(frame()).toBe(0);
  });

  it('survives a level that throws', () => {
    let broken = true;
    const get = () => {
      if (broken) {
        throw new Error('no voice yet');
      }
      return 0.5;
    };
    const { root, update } = mount({ level: { get } });
    expect(() => frame()).toThrow('no voice yet');
    broken = false;
    update({ glow: 0.5 });
    run(2);
    expect(root).toHaveAttribute('data-ready');
  });

  it('leaves forced colors to CSS', () => {
    const { root } = mount();
    run(2);
    setMedia('(forced-colors: active)', true);
    expect(root).toHaveAttribute('data-css');
    expect(root).not.toHaveAttribute('data-ready');
    setMedia('(forced-colors: active)', false);
    run(2);
    expect(root).not.toHaveAttribute('data-css');
    expect(root).toHaveAttribute('data-ready');
  });

  it('keeps its density at 30 and at 24 frames a second', () => {
    const { drawing } = mount();
    const { pixels } = drawing;
    run(300, 1000 / 30);
    run(300, 1000 / 24);
    expect(drawing.pixels).toBe(pixels);
  });

  it('steps down on a slow machine, then hands over to CSS for good', () => {
    const { drawing, root } = mount();
    const { pixels } = drawing;
    run(40, 60);
    expect(drawing.pixels).toBe(Math.round(pixels * 0.7));
    run(31, 60);
    expect(drawing.pixels).toBe(Math.round(pixels * 0.5));
    expect(root).not.toHaveAttribute('data-css');
    run(31, 60);
    expect(root).toHaveAttribute('data-css');
    expect(mount().root).toHaveAttribute('data-css');
  });

  it('takes a long pause for a pause', () => {
    const { drawing } = mount();
    const { pixels } = drawing;
    run(100, 2000);
    expect(drawing.pixels).toBe(pixels);
  });
});

describe('an orb', () => {
  it('smooths a level given as a number', () => {
    const { drawing, update } = mount();
    run(2);
    update({ level: 1 });
    frame();
    const first = shape(drawing)[3];
    expect(first).toBeGreaterThan(0.2);
    expect(first).toBeLessThan(0.5);
    run(60);
    expect(shape(drawing)[3]).toBeCloseTo(1, 3);
  });

  it('uses the level of the hook as it is', () => {
    let value = 0;
    const { drawing } = mount({ level: { get: () => value } });
    run(2);
    value = 0.8;
    frame();
    expect(shape(drawing)[3]).toBe(0.8);
  });

  it('hears nothing when it is idle or thinking', () => {
    const { drawing } = mount({ state: 'thinking', level: 1 });
    run(60);
    expect(shape(drawing)[3]).toBe(0);
  });

  it.each([NaN, -2, Infinity, 7])('survives a level of %p', (level) => {
    const { drawing } = mount({ level });
    run(60);
    expect(shape(drawing).every(Number.isFinite)).toBe(true);
    expect(shape(drawing)[3]).toBeLessThanOrEqual(1);
  });

  it('eases into a state and arrives', () => {
    const { drawing, update } = mount({ state: 'idle' });
    run(3);
    const idle = shape(drawing)[2];
    update({ state: 'speaking' });
    frame();
    const next = shape(drawing)[2];
    expect(next).toBeGreaterThan(idle);
    expect(next).toBeLessThan(1.35);
    run(120);
    expect(shape(drawing)[2]).toBeCloseTo(1.35, 3);
  });

  it('draws half the frames when it is idle', () => {
    mount({ state: 'idle' });
    run(5);
    const { gl } = contexts[0];
    const before = gl.drawArrays.mock.calls.length;
    run(60);
    const drawn = gl.drawArrays.mock.calls.length - before;
    expect(drawn).toBeGreaterThanOrEqual(28);
    expect(drawn).toBeLessThanOrEqual(32);
  });

  it('draws one still picture under reduced motion, the same for every level', () => {
    media['(prefers-reduced-motion: reduce)'] = { matches: true };
    const { drawing, root, update } = mount({ level: 0.1 });
    frame();
    expect(root).toHaveAttribute('data-ready');
    expect(frame()).toBe(0);
    const picture = shape(drawing);
    update({ level: 0.9 });
    frame();
    expect(shape(drawing)).toEqual(picture);
    expect(frame()).toBe(0);
  });

  it('stops where it is when speed becomes 0, and goes on from there', () => {
    const { drawing, update } = mount();
    run(30);
    const before = flow(drawing);
    update({ speed: 0 });
    frame();
    expect(flow(drawing)).toEqual(before);
    expect(frame()).toBe(0);
    update({ speed: 1 });
    frame();
    expect(flow(drawing)[1]).toBeGreaterThan(before[1]);
    expect(flow(drawing)[1] - before[1]).toBeLessThan(0.02);
  });

  it('draws a square, even where the canvas has the width already', () => {
    const { canvas, drawing } = mount({}, 125);
    drawing.pixels = 300; // the width of a canvas that nobody has sized
    run(1);
    expect([canvas.width, canvas.height]).toEqual([300, 300]);
  });

  it('gives a still orb the level of its pose only when none is asked for', () => {
    refuse = true;
    const levelOf = (level?: number) => {
      const { root } = mount({ speed: 0, level });
      frame();
      return root.style.getPropertyValue('--orb-level');
    };
    const pose = Number(levelOf());
    expect(pose).toBeGreaterThan(0.1);
    expect(levelOf(0)).toBe('0.000');
    expect(levelOf(0.01)).toBe('0.010');
  });

  it('gives a still orb the picture of its state, at the level asked for', () => {
    const first = mount({ speed: 0, level: 0.7 }).drawing;
    const second = mount({ speed: 0, level: 0.7 }).drawing;
    frame();
    expect(shape(first)).toEqual(shape(second));
    expect(flow(first)).toEqual(flow(second));
    expect(shape(first)[3]).toBe(0.7);
  });

  it('paints a still orb again only for a change', () => {
    const { update } = mount({ speed: 0 });
    run(3);
    update({});
    expect(frame()).toBe(0);
    update({ glow: 0.5 });
    expect(frame()).toBe(1);
  });

  it('changes the picture of a still orb with its state', () => {
    const { drawing, update } = mount({ speed: 0 });
    frame();
    update({ state: 'thinking' });
    frame();
    expect(shape(drawing)[0]).toBeCloseTo(0.84, 5);
    expect(frame()).toBe(0);
  });

  it('sends a ripple out for each syllable, and one a second when the speech pauses', () => {
    let value = 0;
    const { drawing } = mount({
      state: 'speaking',
      level: { get: () => value },
    });
    /** The radii of the ripples on screen, the youngest first. */
    const ripples = () =>
      Array.from(drawing.uniforms(0, 0)['uPulse[0]'])
        .filter((radius, i) => i % 4 === 0 && radius > 0)
        .sort((a, b) => a - b);
    frame();
    const [first] = ripples();
    run(30);
    expect(ripples()).toHaveLength(1);
    expect(ripples()[0]).toBeGreaterThan(first);

    value = 0.9;
    run(3);
    expect(ripples()).toHaveLength(2);

    value = 0;
    run(75);
    expect(ripples().length).toBeGreaterThanOrEqual(1);
  });

  it('keeps still when the ripples of a pose are drawn', () => {
    const { drawing } = mount({ state: 'speaking', speed: 0 });
    frame();
    const pulses = Array.from(drawing.uniforms(0, 0)['uPulse[0]']);
    expect(pulses.some((value) => value > 0)).toBe(true);
    run(10);
    expect(Array.from(drawing.uniforms(0, 0)['uPulse[0]'])).toEqual(pulses);
  });
});
