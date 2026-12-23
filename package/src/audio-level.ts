/** What a level can be measured from. */
export type AudioLevelSource = MediaStream | HTMLMediaElement | AnalyserNode;

export interface AudioLevelOptions {
  /** Time to rise to a louder sound, in ms, `45` by default */
  attack?: number;

  /** Time to fall back after it, in ms, `180` by default */
  release?: number;

  /** The loudness, in decibels, read as `0`, `-50` by default */
  minDecibels?: number;

  /** The loudness, in decibels, read as `1`, `-12` by default */
  maxDecibels?: number;
}

/** A level that is read when it is needed, with no React render behind it. */
export interface OrbLevel {
  /** The smoothed level now, from `0` to `1` */
  get: () => number;

  /** Calls `listener` on every frame in which the level moves; returns the function that stops it */
  subscribe: (listener: (level: number) => void) => () => void;
}

/**
 * - `idle`: nothing to measure yet, or an element that has not played
 * - `suspended`: the page may not use sound yet, or the system stopped it: a press or a key resumes it
 * - `running`: the level is live
 * - `error`: see `error`
 */
export type AudioLevelStatus = 'idle' | 'suspended' | 'running' | 'error';

/**
 * - `no-audio-track`: the stream carries no sound
 * - `cross-origin`: the media comes from another origin without CORS, and measuring would mute it
 * - `in-use`: other code already feeds the element to Web Audio; pass its `AnalyserNode` instead
 * - `unsupported`: the browser has no Web Audio
 */
export type AudioLevelError = 'no-audio-track' | 'cross-origin' | 'in-use' | 'unsupported';

const MESSAGES: Record<AudioLevelError, string> = {
  'no-audio-track': 'the stream has no audio track, so its level stays at 0.',
  'cross-origin':
    'the media comes from another origin without CORS, and measuring it would mute it. Serve it with CORS headers and set crossOrigin="anonymous" on the element.',
  'in-use':
    'this element already feeds another Web Audio graph. Pass the AnalyserNode of that graph instead of the element.',
  unsupported: 'this browser has no Web Audio, so the level stays at 0.',
};

const DEFAULTS: Required<AudioLevelOptions> = {
  attack: 45,
  release: 180,
  minDecibels: -50,
  maxDecibels: -12,
};

/** Two reads closer than this belong to the same frame. */
const SAME_FRAME = 4;

interface ElementGraph {
  context: AudioContext;
  source: MediaElementAudioSourceNode;
}

/**
 * The browser binds a media element to one Web Audio source for life, and from then on the element
 * is heard only through it. So the graph belongs to the element, not to the hook: it outlives an
 * unmount and serves every hook that reads the same element.
 */
const elementGraphs = new WeakMap<HTMLMediaElement, ElementGraph>();

function createContext(): AudioContext | null {
  const Context =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Context ? new Context() : null;
}

/**
 * Tells when the context starts to run and when the system stops it, as a call does on iOS. While it
 * does not run, every press asks again: it may be the one that lets the page use sound.
 */
function watch(context: AudioContext, onChange: (running: boolean) => void): () => void {
  let last: boolean | undefined;
  let watching = true;

  const askOnPress = (ask: boolean) =>
    ['pointerdown', 'keydown'].forEach((type) =>
      ask
        ? document.addEventListener(type, resume, true)
        : document.removeEventListener(type, resume, true)
    );
  const check = () => {
    const running = context.state === 'running';
    if (watching && running !== last) {
      last = running;
      askOnPress(!running);
      onChange(running);
    }
  };
  const resume = () => {
    context.resume().then(check, () => {});
  };

  context.addEventListener('statechange', check);
  askOnPress(true);
  resume();
  return () => {
    watching = false;
    context.removeEventListener('statechange', check);
    askOnPress(false);
  };
}

/** A cross-origin element without CORS falls silent as soon as Web Audio takes it. */
function wouldFallSilent(element: HTMLMediaElement): boolean {
  const url = element.currentSrc || element.src;
  if (!url || element.hasAttribute('crossorigin')) {
    return false;
  }
  const { protocol, origin } = new URL(url, window.location.href);
  return /^https?:$/.test(protocol) && origin !== window.location.origin;
}

function isAnalyser(source: AudioLevelSource): source is AnalyserNode {
  return 'getFloatTimeDomainData' in source;
}

function isElement(source: AudioLevelSource): source is HTMLMediaElement {
  return 'currentSrc' in source;
}

/** Measures one source. It knows nothing of React and runs no loop unless somebody subscribes. */
export class AudioLevelMeter implements OrbLevel {
  options: AudioLevelOptions = {};

  /** Told when the status changes: the level never goes through it */
  onStatus: (status: AudioLevelStatus, error: AudioLevelError | null) => void = () => {};

  private source: AudioLevelSource | null = null;
  private disconnect: () => void = () => {};
  private analyser: AnalyserNode | null = null;
  private samples: Float32Array<ArrayBuffer> | null = null;
  private value = 0;
  private readAt = 0;
  private frame = 0;
  private listeners = new Set<(level: number) => void>();

  /** Measures `source` from now on and lets go of the one before it; `null` only lets go. */
  connect(source: AudioLevelSource | null) {
    if (source === this.source) {
      return;
    }
    this.disconnect();
    this.source = source;
    this.disconnect = source ? this.open(source) : () => {};
    if (!source) {
      this.onStatus('idle', null);
    }
  }

  private open(source: AudioLevelSource): () => void {
    if (isAnalyser(source)) {
      this.analyser = source;
      this.onStatus('running', null);
      return () => this.release(source);
    }
    this.onStatus('idle', null);
    return isElement(source) ? this.connectElement(source) : this.connectStream(source);
  }

  get = (): number => {
    const now = performance.now();
    const elapsed = now - this.readAt;
    if (elapsed < SAME_FRAME) {
      return this.value;
    }
    this.readAt = now;

    const { attack = DEFAULTS.attack, release = DEFAULTS.release } = this.options;
    const target = this.measure();
    const time = target > this.value ? attack : release;
    this.value += (target - this.value) * (time > 0 ? 1 - Math.exp(-elapsed / time) : 1);
    if (target === 0 && this.value < 0.001) {
      this.value = 0;
    }
    return this.value;
  };

  subscribe = (listener: (level: number) => void): (() => void) => {
    const notify = (level: number) => listener(level); // the same listener twice is two
    this.listeners.add(notify);
    if (this.listeners.size === 1) {
      let last = NaN;
      const tick = () => {
        this.frame = requestAnimationFrame(tick);
        const level = this.get();
        if (level !== last) {
          last = level;
          this.listeners.forEach((tell) => tell(level));
        }
      };
      this.frame = requestAnimationFrame(tick);
    }
    return () => {
      this.listeners.delete(notify);
      if (this.listeners.size === 0) {
        cancelAnimationFrame(this.frame);
      }
    };
  };

  private measure(): number {
    const { analyser } = this;
    // In a context that does not run, an analyser repeats the last sound that it heard.
    if (analyser?.context.state !== 'running') {
      return 0;
    }
    if (this.samples?.length !== analyser.fftSize) {
      this.samples = new Float32Array(analyser.fftSize);
    }
    const samples = this.samples as Float32Array<ArrayBuffer>;
    analyser.getFloatTimeDomainData(samples);

    let sum = 0;
    for (let i = 0; i < samples.length; i += 1) {
      sum += samples[i] * samples[i];
    }
    const { minDecibels = DEFAULTS.minDecibels, maxDecibels = DEFAULTS.maxDecibels } = this.options;
    const decibels = 10 * Math.log10(sum / samples.length);
    return Math.min(1, Math.max(0, (decibels - minDecibels) / (maxDecibels - minDecibels)));
  }

  private listen(context: AudioContext, source: AudioNode): () => void {
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    this.analyser = analyser;
    return () => {
      source.disconnect(analyser);
      this.release(analyser);
    };
  }

  private release(analyser: AnalyserNode) {
    if (this.analyser === analyser) {
      this.analyser = null;
    }
  }

  private fail(error: AudioLevelError) {
    if (process.env.NODE_ENV !== 'production') {
      // oxlint-disable-next-line no-console
      console.warn(`[@gfazioli/mantine-orb] useAudioLevel: ${MESSAGES[error]}`);
    }
    this.onStatus('error', error);
  }

  private report(context: AudioContext) {
    const tell = (running: boolean) => this.onStatus(running ? 'running' : 'suspended', null);
    tell(context.state === 'running');
    return watch(context, tell);
  }

  private connectStream(stream: MediaStream): () => void {
    if (stream.getAudioTracks().length === 0) {
      this.fail('no-audio-track');
      return () => {};
    }
    const context = createContext();
    if (!context) {
      this.fail('unsupported');
      return () => {};
    }
    const stopListening = this.listen(context, context.createMediaStreamSource(stream));
    const stopWatching = this.report(context);
    return () => {
      stopWatching();
      stopListening();
      context.close().catch(() => {});
    };
  }

  private connectElement(element: HTMLMediaElement): () => void {
    let stop = () => {};
    let connected = false;

    const open = (graph: ElementGraph) => {
      connected = true;
      const stopListening = this.listen(graph.context, graph.source);
      const stopWatching = this.report(graph.context);
      stop = () => {
        stopWatching();
        stopListening(); // the context stays: the element is heard through it
      };
    };

    const take = (context: AudioContext) => {
      const taken = elementGraphs.get(element);
      if (taken) {
        // Another hook on this element was waiting for the same press.
        context.close().catch(() => {});
        open(taken);
        return;
      }
      try {
        const source = context.createMediaElementSource(element);
        source.connect(context.destination);
        const graph = { context, source };
        elementGraphs.set(element, graph);
        open(graph);
      } catch {
        context.close().catch(() => {});
        this.fail('in-use');
      }
    };

    // The element is taken only while it plays and the context runs: a suspended one would mute it.
    const onPlay = () => {
      const graph = elementGraphs.get(element);
      if (graph) {
        graph.context.resume().catch(() => {});
        if (!connected) {
          open(graph);
        }
        return;
      }
      if (connected) {
        return;
      }
      if (wouldFallSilent(element)) {
        this.fail('cross-origin');
        return;
      }
      const context = createContext();
      if (!context) {
        this.fail('unsupported');
        return;
      }
      connected = true;
      this.onStatus('suspended', null);
      const stopWatching = watch(context, (running) => {
        if (running) {
          stopWatching();
          take(context);
        }
      });
      stop = () => {
        stopWatching();
        context.close().catch(() => {});
      };
    };

    element.addEventListener('play', onPlay);
    if (!element.paused) {
      onPlay();
    }
    return () => {
      element.removeEventListener('play', onPlay);
      stop();
    };
  }
}
