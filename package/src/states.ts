export const ORB_STATES = ['idle', 'listening', 'thinking', 'speaking'] as const;

export type OrbState = (typeof ORB_STATES)[number];

export const ORB_VARIANTS = ['fluid', 'rings', 'particles'] as const;

export type OrbVariant = (typeof ORB_VARIANTS)[number];

/** The canvas is this many times the layout box, so halo and ripples have room. */
export const CANVAS_RATIO = 1.6;

/** The radius of the body at rest, as a part of the layout box: the unit of the shaders. */
export const BODY_RATIO = 0.45;

/** Deep, main and light color of each state. */
export const PALETTES: Record<OrbState, [string, string, string]> = {
  idle: ['indigo.7', 'violet.5', 'cyan.4'],
  listening: ['cyan.8', 'teal.5', 'green.2'],
  thinking: ['violet.8', 'grape.5', 'pink.4'],
  speaking: ['pink.7', 'red.5', 'orange.4'],
};

/** The state is told by the figure: rest, in, round, out. All of it interpolates. */
export interface Motion {
  /** Radius of the body, in rest radii */
  scale: number;
  /** Breathing, ± of the radius */
  breath: number;
  /** Outline wobble in silence, and what a full level adds to it */
  wobble: number;
  wobbleLevel: number;
  /** Radius added by a full level */
  swell: number;
  /** Lobes round the outline */
  frequency: number;
  /** Speed of the fluid, units a second */
  flow: number;
  /** Turn, rad a second */
  spin: number;
  /** How far the fluid folds */
  warp: number;
  /** Twist from the rim to the center, rad */
  swirl: number;
  /** The signal ring: opacity, radius, 1 a whole circle or 0 an arc with a tail, and its speed */
  ring: number;
  ringRadius: number;
  fullness: number;
  head: number;
  /** Halo */
  glow: number;
  /** Rings: tilt, spacing and radius of the strands, fill behind them, strands that travel outward */
  tilt: number;
  spread: number;
  strandRadius: number;
  glass: number;
  stream: number;
  /** Particles: sphere 0 or galaxy 1; -1 dots come in, 1 dots go out */
  galaxy: number;
  dots: number;
}

export const MOTION: Record<OrbState, Motion> = {
  idle: {
    scale: 0.96,
    breath: 0.022,
    wobble: 0.012,
    wobbleLevel: 0,
    swell: 0,
    frequency: 0.75,
    flow: 0.13,
    spin: 0.1,
    warp: 0.75,
    swirl: 0,
    ring: 0,
    ringRadius: 1.1,
    fullness: 1,
    head: 0.6,
    glow: 0.62,
    tilt: 0.52,
    spread: 0.1,
    strandRadius: 0.98,
    glass: 1,
    stream: 0,
    galaxy: 0,
    dots: 0,
  },
  listening: {
    scale: 0.98,
    breath: 0.006,
    wobble: 0.016,
    wobbleLevel: 0.16,
    swell: 0.06,
    frequency: 1.05,
    flow: 0.3,
    spin: 0.16,
    warp: 0.95,
    swirl: 0,
    ring: 1,
    ringRadius: 1.27,
    fullness: 1,
    head: 1.2,
    glow: 0.8,
    tilt: 0.16,
    spread: 0.26,
    strandRadius: 0.94,
    glass: 1,
    stream: 0,
    galaxy: 0,
    dots: -1,
  },
  thinking: {
    scale: 0.84,
    breath: 0,
    wobble: 0.01,
    wobbleLevel: 0,
    swell: 0,
    frequency: 0.9,
    flow: 0.34,
    spin: 1.5,
    warp: 1.15,
    swirl: 3.4,
    ring: 1,
    ringRadius: 1.04,
    fullness: 0,
    head: 4.2,
    glow: 0.66,
    tilt: 1.22,
    spread: 0.12,
    strandRadius: 1.24,
    glass: 0,
    stream: 0,
    galaxy: 1,
    dots: 0,
  },
  speaking: {
    scale: 0.98,
    breath: 0,
    wobble: 0.022,
    wobbleLevel: 0.125,
    swell: 0.12,
    frequency: 1.35,
    flow: 0.44,
    spin: 0.22,
    warp: 1.05,
    swirl: 0.4,
    ring: 0,
    ringRadius: 1.4,
    fullness: 1,
    head: 1.6,
    glow: 0.95,
    tilt: 0,
    spread: 0.1,
    strandRadius: 0.94,
    glass: 0.6,
    stream: 1,
    galaxy: 0,
    dots: 1,
  },
};

export const MOTION_KEYS = Object.keys(MOTION.idle) as (keyof Motion)[];

/** Stiffness of the critically damped spring into each state, per second: listening answers a finger. */
export const OMEGA: Record<OrbState, number> = {
  idle: 7,
  listening: 13,
  thinking: 8,
  speaking: 10,
};

export interface Pose {
  time: number;
  level: number;
  /** Radius and opacity of the ripples in the picture */
  ripples: [number, number][];
}

/** The still frame of each state, for reduced motion and `speed={0}`: a phase chosen by eye. */
export const POSES: Record<OrbState, Pose> = {
  idle: { time: 21, level: 0, ripples: [] },
  listening: { time: 7.4, level: 0.42, ripples: [] },
  thinking: { time: 12.3, level: 0, ripples: [] },
  speaking: {
    time: 9.1,
    level: 0.6,
    ripples: [
      [1.24, 0.62],
      [1.48, 0.3],
    ],
  },
};

/** The states that follow a voice. */
export const hears = (state: OrbState) => state === 'listening' || state === 'speaking';
