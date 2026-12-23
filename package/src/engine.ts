import type { OrbLevel } from './audio-level';
import { FS_AURA, FS_DOTS, FS_FLUID, FS_RINGS, VS_DOTS, VS_QUAD } from './shaders';
import {
  BODY_RATIO,
  CANVAS_RATIO,
  hears,
  MOTION,
  MOTION_KEYS,
  OMEGA,
  POSES,
  type Motion,
  type OrbState,
  type OrbVariant,
} from './states';

const TAU = Math.PI * 2;

/** Half the canvas, in rest radii. */
const HALF = CANVAS_RATIO / 2 / BODY_RATIO;

/** Smoothing of a level given as a number, in seconds. */
const ATTACK = 0.045;
const RELEASE = 0.18;

/** The largest atlas, and the most dots of an orb. */
const MAX_ATLAS = 4096;
const MAX_DOTS = 900;

/**
 * A frame longer than this is slow, in ms. Safari's Low Power Mode caps a page at 30 frames a
 * second and a film monitor runs at 24: neither is a slow machine.
 */
const SLOW_FRAME = 45;
const SLOW_FRAMES = 30;

type Lab = [number, number, number];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** 0 to 1, and 0 for whatever is not a number. */
const unit = (value: number) => (value > 0 ? Math.min(1, value) : 0);

function srgbToLab(rgb: number[]): Lab {
  const [r, g, b] = rgb.map((channel) => {
    const value = clamp(channel, 0, 1);
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** The channels of a computed color, `rgb(…)` or `color(srgb …)`. */
function parseColor(color: string): Lab {
  const numbers = (color.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).slice(0, 3).map(Number);
  return srgbToLab(color.startsWith('rgb') ? numbers.map((value) => value / 255) : numbers);
}

interface Program {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

type Uniforms = Record<string, number[] | Float32Array>;

/**
 * One WebGL context, on a canvas that is never in the document, and one frame loop for every orb
 * of the page. A context per orb would stop at about 16, where browsers drop the oldest ones,
 * other people's included.
 */
class OrbRenderer {
  /** WebGL is missing, refused or too slow: the stylesheet draws, for the life of the page. */
  failed = false;
  reduced = false;
  forcedColors = false;

  private gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private copy: CanvasRenderingContext2D | null = null;
  private programs: Record<'fluid' | 'rings' | 'aura' | 'dots', Program> | null = null;
  private quad: WebGLBuffer | null = null;
  private indices: WebGLBuffer | null = null;
  private lost = false;

  private orbs = new Set<OrbDrawing>();
  private pages: OrbDrawing[][] = [];
  private layout = '';
  private watching = false;

  /** 0 at rest, -1 inside a tick: a `wake` from there must not start a second loop. */
  private frame = 0;
  private lastTick = 0;
  private slowFrames = 0;
  private density = 1;
  private pixelRatio = 1;

  add(orb: OrbDrawing) {
    this.watch();
    this.orbs.add(orb);
  }

  remove(orb: OrbDrawing) {
    this.orbs.delete(orb);
  }

  wake() {
    if (this.frame === 0) {
      this.lastTick = 0;
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  usesGl() {
    return !this.forcedColors && !this.failed && !this.lost && (this.gl !== null || this.start());
  }

  /** Pixels a side for a canvas of this layout size. */
  pixels(size: number, still: boolean) {
    const ratio = window.devicePixelRatio || 1;
    if (still) {
      // Drawn once, so at the density of the screen.
      return Math.min(1600, Math.round(size * CANVAS_RATIO * Math.min(4, ratio)));
    }
    // Sharp where it is small, 1.5 where it is large: the picture is soft, the pixels four times as many.
    const cap = 2 - 0.5 * clamp((size - 96) / 64, 0, 1);
    return Math.min(960, Math.round(size * CANVAS_RATIO * Math.min(cap, ratio) * this.density));
  }

  private watch() {
    if (this.watching) {
      return;
    }
    this.watching = true;

    const follow = (query: string, set: (matches: boolean) => void) => {
      const media = window.matchMedia(query);
      set(media.matches);
      media.addEventListener('change', () => {
        set(media.matches);
        this.orbs.forEach((orb) => orb.refresh());
      });
    };
    follow('(prefers-reduced-motion: reduce)', (matches) => (this.reduced = matches));
    follow('(forced-colors: active)', (matches) => (this.forcedColors = matches));

    // Mantine writes the scheme here, for `setColorScheme` and for the system's own change alike.
    new MutationObserver(() => this.orbs.forEach((orb) => orb.readColors(true))).observe(
      document.documentElement,
      { attributes: true, attributeFilter: ['data-mantine-color-scheme'] }
    );

    // Zoom, or a window moved to another screen.
    this.pixelRatio = window.devicePixelRatio;
    window.addEventListener('resize', () => {
      if (window.devicePixelRatio !== this.pixelRatio) {
        this.pixelRatio = window.devicePixelRatio;
        this.orbs.forEach((orb) => orb.measure());
      }
    });
  }

  private start(): boolean {
    // Asked first, so that a test in jsdom gets no "not implemented" error for every orb.
    if (typeof WebGLRenderingContext === 'undefined') {
      this.failed = true;
      return false;
    }
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        failIfMajorPerformanceCaveat: true,
        powerPreference: 'low-power',
      });
      if (!gl) {
        this.failed = true;
        return false;
      }
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.lost = true;
        this.orbs.forEach((orb) => orb.refresh());
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.lost = false;
        this.layout = '';
        this.build();
        this.orbs.forEach((orb) => orb.refresh());
      });
      this.gl = gl;
      this.canvas = canvas;
      this.copy = document.createElement('canvas').getContext('2d');
      this.build();
    } catch {
      this.gl = null;
      this.failed = true;
    }
    return !this.failed;
  }

  private build() {
    const gl = this.gl!;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const link = (vertex: string, attribute: string, fragment: string): Program => {
      const program = gl.createProgram()!;
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
      gl.bindAttribLocation(program, 0, attribute);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getProgramInfoLog(program) ?? 'link failed');
      }
      const uniforms: Program['uniforms'] = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0;
      for (let i = 0; i < count; i += 1) {
        const { name } = gl.getActiveUniform(program, i)!;
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      return { program, uniforms };
    };
    const buffer = (data: Float32Array<ArrayBuffer>) => {
      const created = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, created);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return created;
    };

    this.programs = {
      fluid: link(VS_QUAD, 'p', FS_FLUID),
      rings: link(VS_QUAD, 'p', FS_RINGS),
      aura: link(VS_QUAD, 'p', FS_AURA),
      dots: link(VS_DOTS, 'aI', FS_DOTS),
    };
    this.quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.indices = buffer(Float32Array.from({ length: MAX_DOTS }, (_, index) => index));
    gl.enableVertexAttribArray(0);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  private tick = (now: number) => {
    this.frame = -1;
    const elapsed = this.lastTick ? now - this.lastTick : 1000 / 60;
    this.lastTick = now;
    this.judge(elapsed);

    const seconds = Math.min(0.05, elapsed / 1000);
    let again = false;
    try {
      this.orbs.forEach((orb) => {
        if (orb.visible && orb.step(seconds)) {
          again = true;
        }
      });
      this.paint();
    } finally {
      this.frame = 0; // a `level` of the app may throw, and the next `wake` must find the loop at rest
    }
    if (again) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  /** Too slow: two steps down in density, then the stylesheet takes over. Never back up. */
  private judge(elapsed: number) {
    // Longer than a quarter of a second is a pause (a hidden tab, a debugger), not a slow frame.
    if (elapsed <= SLOW_FRAME || elapsed > 250) {
      this.slowFrames = Math.max(0, this.slowFrames - 2);
      return;
    }
    this.slowFrames += 1;
    if (this.slowFrames <= SLOW_FRAMES) {
      return;
    }
    this.slowFrames = 0;
    if (this.density > 0.5) {
      this.density = this.density > 0.7 ? 0.7 : 0.5;
      this.orbs.forEach((orb) => orb.measure());
    } else {
      this.failed = true;
      this.orbs.forEach((orb) => orb.refresh());
    }
  }

  /** Gives every visible orb a cell of the atlas; again only when the set or a size changes. */
  private pack(orbs: OrbDrawing[]) {
    const layout = orbs.map((orb) => `${orb.id}:${orb.pixels}`).join();
    if (layout === this.layout) {
      return;
    }
    this.layout = layout;
    this.pages = [];

    const area = orbs.reduce((sum, orb) => sum + orb.pixels * orb.pixels, 0);
    const side = clamp(Math.ceil(Math.sqrt(area) * 1.05), 1200, MAX_ATLAS);
    let page: OrbDrawing[] | null = null;
    let x = 0;
    let y = 0;
    let row = 0;
    let width = 0;
    let height = 0;

    [...orbs]
      .sort((a, b) => b.pixels - a.pixels)
      .forEach((orb) => {
        if (x > 0 && x + orb.pixels > side) {
          x = 0;
          y += row;
          row = 0;
        }
        if (!page || y + orb.pixels > MAX_ATLAS) {
          page = [];
          this.pages.push(page);
          x = 0;
          y = 0;
          row = 0;
        }
        orb.cell = [x, y];
        page.push(orb);
        x += orb.pixels;
        row = Math.max(row, orb.pixels);
        width = Math.max(width, x);
        height = Math.max(height, y + row);
      });

    const canvas = this.canvas!;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      this.copy!.canvas.width = width;
      this.copy!.canvas.height = height;
    }
  }

  private paint() {
    const orbs = [...this.orbs].filter((orb) => orb.visible && orb.pixels > 0);
    if (!orbs.length || !this.usesGl()) {
      return;
    }
    this.pack(orbs);
    this.pages.forEach((page) => {
      const due = page.filter((orb) => orb.dirty);
      if (!due.length) {
        return;
      }
      due.forEach((orb) => this.draw(orb));
      // The atlas is copied once and every orb takes its cell from the copy. It looks redundant and
      // is not: reading the WebGL canvas once per orb costs 60 orbs their frame rate in every
      // engine, and Firefox 74 ms a frame with twelve.
      const copy = this.copy!;
      copy.globalCompositeOperation = 'copy';
      copy.drawImage(this.canvas!, 0, 0);
      due.forEach((orb) => orb.take(copy.canvas));
    });
  }

  private draw(orb: OrbDrawing) {
    const gl = this.gl!;
    const programs = this.programs!;
    const size = orb.pixels;
    const x = orb.cell[0];
    const y = this.canvas!.height - orb.cell[1] - size;
    gl.viewport(x, y, size, size);
    gl.scissor(x, y, size, size);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const uniforms = orb.uniforms(x, y);
    const use = ({ program, uniforms: locations }: Program) => {
      gl.useProgram(program);
      Object.keys(locations).forEach((name) => {
        const value = uniforms[name];
        if (value) {
          if (value.length === 2) {
            gl.uniform2fv(locations[name], value);
          } else if (value.length === 3) {
            gl.uniform3fv(locations[name], value);
          } else {
            gl.uniform4fv(locations[name], value);
          }
        }
      });
    };
    const drawQuad = (program: Program) => {
      use(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    if (orb.variant !== 'particles') {
      drawQuad(programs[orb.variant]);
      return;
    }
    drawQuad(programs.aura);
    // Points are placed inside the viewport, the other programs by the coordinates of the atlas.
    uniforms.uBox[0] = size / 2;
    uniforms.uBox[1] = size / 2;
    use(programs.dots);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.indices);
    gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, uniforms.uDots[0]);
  }
}

export const renderer = new OrbRenderer();

export interface OrbDrawingProps {
  state: OrbState;
  variant: OrbVariant;
  /** Without one a still picture has the level of its pose */
  level: number | Pick<OrbLevel, 'get'> | undefined;
  glow: number;
  speed: number;
  /** Changes when the three colors may have changed */
  colors: unknown;
}

interface Ripple {
  /** 0 when it starts, 1 when it is gone */
  life: number;
  /** 1 leaves the orb, -1 comes to it */
  direction: 1 | -1;
  opacity: number;
}

let drawings = 0;

/** What one orb is doing. It knows nothing of React, so that a plain React twin can share it. */
export class OrbDrawing {
  readonly id: number;
  visible = false;
  dirty = true;
  pixels = 0;
  cell: [number, number] = [0, 0];

  private context: CanvasRenderingContext2D | null = null;
  private resize: ResizeObserver;
  private intersection: IntersectionObserver | null = null;
  private ready = false;
  private size = 0;

  private motion: Motion;
  private velocity: Motion;
  private lab: Lab[] = [];
  private labVelocity: Lab[] = [];
  private labGoal: Lab[] = [];
  private dark = 1;

  /** Phases are integrated, never read off the clock: a new speed does not jump. */
  private time: number;
  private spin: number;
  private head = 0;
  private stream = 0;
  private breath = 0;

  private level = 0;
  private averageLevel = 0;
  private ripples: Ripple[] = [];
  private stillRipples: [number, number][] | null = null;
  private sinceRipple = 9;
  private pending = 0;
  /** It has moved since it entered this state, so a freeze keeps the frame it finds. */
  private moved = false;

  constructor(
    private root: HTMLElement,
    private canvas: HTMLCanvasElement,
    private props: OrbDrawingProps
  ) {
    drawings += 1;
    this.id = drawings;
    // Two orbs never turn in step, and the same page always draws the same picture.
    this.time = (this.id * 7.31) % 40;
    this.spin = (this.id * 2.17) % TAU;
    this.motion = { ...MOTION[props.state] };
    this.velocity = Object.fromEntries(MOTION_KEYS.map((key) => [key, 0])) as unknown as Motion;

    renderer.add(this);
    this.readColors(true);

    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(root);
    this.measure();

    if (typeof IntersectionObserver === 'undefined') {
      this.show(true);
    } else {
      this.intersection = new IntersectionObserver(
        (entries) => this.show(entries[entries.length - 1].isIntersecting),
        { rootMargin: '64px' }
      );
      this.intersection.observe(root);
    }
    this.refresh();
  }

  destroy() {
    this.resize.disconnect();
    this.intersection?.disconnect();
    renderer.remove(this);
    this.setReady(false);
    this.root.removeAttribute('data-css');
    this.root.removeAttribute('data-offscreen');
  }

  get variant() {
    return this.props.variant;
  }

  update(props: OrbDrawingProps) {
    const old = this.props;
    if ((Object.keys(props) as (keyof OrbDrawingProps)[]).every((key) => props[key] === old[key])) {
      return;
    }
    this.props = props;
    const entered = props.state !== old.state;
    if (entered || props.colors !== old.colors) {
      this.readColors(!entered);
    }
    if (entered && this.still) {
      this.moved = false;
    }
    if (props.variant !== old.variant) {
      this.setReady(false);
    }
    if ((props.speed === 0) !== (old.speed === 0)) {
      this.measure();
    }
    this.redraw();
  }

  /** After a change that concerns the whole page: a media query, or the loss of WebGL. */
  refresh() {
    const css = !renderer.usesGl();
    this.root.toggleAttribute('data-css', css);
    if (css) {
      this.setReady(false);
    }
    this.root.style.removeProperty('--orb-level');
    this.measure();
    this.redraw();
  }

  redraw() {
    this.dirty = true;
    renderer.wake();
  }

  setReady(ready: boolean) {
    if (ready !== this.ready) {
      this.ready = ready;
      this.root.toggleAttribute('data-ready', ready);
    }
  }

  /**
   * A canvas cannot read a CSS variable. The canvas element carries the three colors in three color
   * properties that paint nothing on it, each through `color-mix(in srgb, …)`: the computed value
   * is always in sRGB, whatever was written (hex, oklch, a virtual color, a variable).
   */
  readColors(snap: boolean) {
    const style = getComputedStyle(this.canvas);
    const goal = [style.color, style.columnRuleColor, style.outlineColor].map(parseColor);
    const changed = goal.join() !== this.labGoal.join();
    this.labGoal = goal;
    this.dark = getComputedStyle(this.root).colorScheme.includes('dark') ? 1 : 0;
    if (snap && changed) {
      this.settleColors();
    }
    this.redraw();
  }

  measure() {
    this.size = this.root.offsetWidth;
    const pixels = renderer.pixels(this.size, this.still);
    if (pixels !== this.pixels) {
      // The canvas itself is resized by `take`: here it would be blank until the next frame.
      this.pixels = pixels;
      this.redraw();
    }
  }

  /** Copies its cell of the atlas into its own canvas. */
  take(atlas: HTMLCanvasElement) {
    const size = this.pixels;
    if (this.canvas.width !== size || this.canvas.height !== size) {
      this.canvas.width = size;
      this.canvas.height = size;
    }
    this.context ??= this.canvas.getContext('2d');
    this.context!.clearRect(0, 0, size, size);
    this.context!.drawImage(atlas, ...this.cell, size, size, 0, 0, size, size);
    this.dirty = false;
    this.setReady(true);
  }

  /** One step in time; answers whether it needs another frame. */
  step(seconds: number): boolean {
    if (this.still) {
      if (this.dirty) {
        this.freeze();
      }
      return false;
    }
    const { state, level, speed } = this.props;

    this.pending += seconds;
    if (state === 'idle' && this.moved && !this.changing && this.pending < 1 / 32) {
      return true; // idle needs 30 frames a second, not 60
    }
    const dt = Math.min(0.05, this.pending);
    this.pending = 0;
    this.moved = true;
    this.stillRipples = null;

    this.ease(dt);
    const listens = hears(state);
    const heard = listens ? this.heard() : 0;
    if (typeof level !== 'object' || !listens) {
      this.level +=
        (heard - this.level) * (1 - Math.exp(-dt / (heard > this.level ? ATTACK : RELEASE)));
    } else {
      this.level = heard; // an OrbLevel is already smooth
    }

    const clock = dt * Math.max(0, speed);
    this.time += clock * (this.motion.flow + (listens ? 0.35 * this.level : 0));
    this.spin += clock * this.motion.spin;
    this.head += clock * this.motion.head;
    this.stream = (this.stream + clock * (0.16 + 0.22 * this.level)) % 1;
    this.breath += (clock * TAU) / 4.2;
    this.stepRipples(clock);
    this.dirty = true;

    if (!renderer.usesGl()) {
      this.shareLevel();
      return listens || this.level >= 0.0005; // until the drawing is back to its size
    }
    return true;
  }

  uniforms(x: number, y: number): Uniforms {
    const { motion, level, pixels, size } = this;
    const small = 1 - clamp((size - 40) / 56, 0, 1);
    const glow = Math.max(0, this.props.glow) * (motion.glow + 0.35 * level);
    const wobble = (motion.wobble + motion.wobbleLevel * level) * (1 + 0.35 * small);
    const pixelRatio = pixels / (size * CANVAS_RATIO);
    return {
      uBox: [x + pixels / 2, y + pixels / 2, pixels / 2 / HALF, HALF],
      uShape: [
        motion.scale * (1 + motion.breath * Math.sin(this.breath)) + motion.swell * level,
        wobble,
        motion.frequency,
        level,
      ],
      uFlow: [this.time, this.spin, motion.warp, motion.swirl],
      uRing: [motion.ring, motion.ringRadius, clamp(motion.fullness, 0, 1), this.head],
      uTone: [glow, this.dark, small, 1],
      // Speaking, the strands of `rings` are the ripples.
      'uPulse[0]':
        this.variant === 'rings' && motion.stream > 0.02 ? new Float32Array(16) : this.rippleData(),
      uK1: this.lab[0],
      uK2: this.lab[1],
      uK3: this.lab[2],
      uStrand: [motion.tilt, motion.spread * (1 + 1.4 * level), motion.stream, this.stream],
      uStrand2: [motion.strandRadius, motion.glass],
      uDots: [
        Math.round(clamp(size * 3.4, 90, MAX_DOTS)),
        Math.max(1.7, 1.15 + size * 0.0125) * pixelRatio,
        motion.galaxy,
        motion.dots,
      ],
      uView: [pixels, pixels],
    };
  }

  private get still() {
    return renderer.reduced || this.props.speed === 0;
  }

  /** On its way to the figure or the colors of its state. */
  private get changing() {
    const goal = MOTION[this.props.state];
    return (
      MOTION_KEYS.some((key) => Math.abs(this.motion[key] - goal[key]) > 0.004) ||
      this.lab.some((color, i) =>
        color.some((channel, j) => Math.abs(channel - this.labGoal[i][j]) > 0.002)
      )
    );
  }

  private show(visible: boolean) {
    this.visible = visible;
    this.root.toggleAttribute('data-offscreen', !visible);
    if (visible) {
      this.redraw();
    }
  }

  private heard() {
    const { level = 0 } = this.props;
    return unit(typeof level === 'number' ? level : level.get());
  }

  /** A critically damped spring in closed form: a change of mind half-way jumps in nothing. */
  private ease(dt: number) {
    const omega = OMEGA[this.props.state];
    const decay = Math.exp(-omega * dt);
    const spring = (value: number, velocity: number, goal: number) => {
      const distance = value - goal;
      const c = velocity + omega * distance;
      return [goal + (distance + c * dt) * decay, (velocity - omega * c * dt) * decay];
    };
    const goal = MOTION[this.props.state];
    MOTION_KEYS.forEach((key) => {
      [this.motion[key], this.velocity[key]] = spring(
        this.motion[key],
        this.velocity[key],
        goal[key]
      );
    });
    this.lab.forEach((color, i) => {
      color.forEach((channel, j) => {
        [color[j], this.labVelocity[i][j]] = spring(
          channel,
          this.labVelocity[i][j],
          this.labGoal[i][j]
        );
      });
    });
  }

  private settleColors() {
    this.lab = this.labGoal.map((color) => [...color] as Lab);
    this.labVelocity = this.labGoal.map(() => [0, 0, 0]);
  }

  /** The picture of an orb that does not move. */
  private freeze() {
    const { state, level } = this.props;
    this.settleColors();
    if (this.moved && !renderer.reduced) {
      return; // stopped by `speed={0}` while it was moving: it stays as it is
    }
    const pose = POSES[state];
    this.moved = false;
    this.motion = { ...MOTION[state] };
    MOTION_KEYS.forEach((key) => (this.velocity[key] = 0));
    this.time = pose.time;
    this.spin = pose.time * 0.37;
    this.head = 0.9;
    this.stream = 0.08;
    this.breath = 0;
    this.ripples = [];
    this.stillRipples = pose.ripples;
    // A picture may be asked for at a level; under reduced motion the state is what it says.
    const asked = !renderer.reduced && hears(state) && typeof level === 'number';
    this.level = asked ? unit(level) : pose.level;
    if (!renderer.usesGl()) {
      this.shareLevel();
    }
  }

  /** For the CSS drawing. */
  private shareLevel() {
    this.root.style.setProperty('--orb-level', (renderer.reduced ? 0 : this.level).toFixed(3));
  }

  /** A syllable is an onset: the level rises above its own average, not too soon after the last. */
  private stepRipples(dt: number) {
    const { state } = this.props;
    this.averageLevel += (this.level - this.averageLevel) * (1 - Math.exp(-dt / 0.22));
    this.sinceRipple += dt;
    const onset = this.level - this.averageLevel > 0.1 && this.sinceRipple > 0.17;
    if (state === 'listening' && onset) {
      this.ripple(-1, 0.25 + this.level * 0.55);
    } else if (state === 'speaking' && onset) {
      this.ripple(1, 0.35 + this.level * 0.6);
    } else if (state === 'speaking' && this.sinceRipple > 1.1) {
      this.ripple(1, 0.28); // a pause in the speech must not look like idle
    }
    this.ripples.forEach((ripple) => (ripple.life += dt / (ripple.direction > 0 ? 0.95 : 0.6)));
    this.ripples = this.ripples.filter(({ life }) => life < 1);
  }

  private ripple(direction: Ripple['direction'], opacity: number) {
    this.sinceRipple = 0;
    this.ripples = [...this.ripples, { life: 0, direction, opacity }].slice(-4);
  }

  private rippleData() {
    const data = new Float32Array(16);
    const rings =
      this.stillRipples ??
      this.ripples.map(({ life, direction, opacity }) =>
        direction > 0
          ? [
              1.02 + 0.6 * (1 - (1 - life) ** 1.6),
              opacity * (1 - life) ** 1.4 * clamp(life / 0.1, 0, 1),
            ]
          : [
              1.6 - 0.56 * life ** 1.25,
              opacity * clamp(life / 0.35, 0, 1) * (1 - clamp((life - 0.82) / 0.18, 0, 1)),
            ]
      );
    rings.forEach(([radius, opacity], i) => data.set([radius, opacity, 0.02], i * 4));
    return data;
  }
}
