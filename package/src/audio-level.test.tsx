import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { AudioLevelMeter } from './audio-level';
import { useAudioLevel } from './use-audio-level';

/** Loudness of a constant signal of this amplitude, in decibels: 20 * log10(amplitude). */
const LOUD = 0.5; // -6 dB, above the default ceiling
const HALF = 10 ** (-31 / 20); // half way between -50 and -12 dB

let now = 0;
let contexts: FakeContext[] = [];
let allowed = true;

class FakeAnalyser {
  fftSize = 2048;
  amplitude = 0;
  constructor(readonly context: { state: string } = { state: 'running' }) {}
  getFloatTimeDomainData(samples: Float32Array) {
    samples.fill(this.amplitude);
  }
}

class FakeNode {
  outputs = new Set<unknown>();
  connect(node: unknown) {
    this.outputs.add(node);
  }
  disconnect(node: unknown) {
    this.outputs.delete(node);
  }
}

const taken = new WeakSet<object>();

class FakeContext extends EventTarget {
  state = 'suspended';
  destination = { name: 'speakers' };
  sources: FakeNode[] = [];
  analysers: FakeAnalyser[] = [];
  constructor() {
    super();
    contexts.push(this);
  }
  change(state: string) {
    if (state !== this.state && this.state !== 'closed') {
      this.state = state;
      this.dispatchEvent(new Event('statechange'));
    }
  }
  resume = jest.fn(async () => {
    if (!allowed) {
      return new Promise<void>(() => {});
    }
    await null; // the event of a real context never comes before `resume` returns
    this.change('running');
  });
  close = jest.fn(async () => {
    this.state = 'closed';
  });
  createAnalyser() {
    const analyser = new FakeAnalyser(this);
    this.analysers.push(analyser);
    return analyser;
  }
  createMediaStreamSource() {
    const node = new FakeNode();
    this.sources.push(node);
    return node;
  }
  createMediaElementSource(element: object) {
    if (taken.has(element)) {
      throw new DOMException('already connected', 'InvalidStateError');
    }
    taken.add(element);
    return this.createMediaStreamSource();
  }
}

const settle = () => act(async () => {});

function createAudio(src = 'https://example.test/voice.mp3', paused = false) {
  const audio = document.createElement('audio');
  Object.defineProperty(audio, 'currentSrc', { value: src });
  Object.defineProperty(audio, 'paused', { value: paused });
  return audio;
}

const createStream = (tracks = 1) =>
  ({ getAudioTracks: () => Array.from({ length: tracks }) }) as unknown as MediaStream;

const createAnalyser = (amplitude: number) => {
  const analyser = new FakeAnalyser();
  analyser.amplitude = amplitude;
  return analyser as FakeAnalyser & AnalyserNode;
};

beforeEach(() => {
  now = 1000;
  contexts = [];
  allowed = true;
  jest.spyOn(performance, 'now').mockImplementation(() => now);
  (window as any).AudioContext = FakeContext;
});

afterEach(() => {
  jest.restoreAllMocks();
  delete (window as any).AudioContext;
});

describe('AudioLevelMeter', () => {
  it('is 0 with nothing to measure', () => {
    expect(new AudioLevelMeter().get()).toBe(0);
  });

  it('maps loudness between the floor and the ceiling to 0..1', () => {
    const meter = new AudioLevelMeter();
    meter.options = { attack: 0, release: 0 };
    const analyser = createAnalyser(HALF);
    meter.connect(analyser);
    expect(meter.get()).toBeCloseTo(0.5, 5);

    now += 16;
    analyser.amplitude = LOUD;
    expect(meter.get()).toBe(1);

    now += 16;
    analyser.amplitude = 0;
    expect(meter.get()).toBe(0);
  });

  it('rises with attack and falls with release, the same at any frame rate', () => {
    const run = (step: number) => {
      const meter = new AudioLevelMeter();
      const analyser = createAnalyser(0);
      meter.connect(analyser);
      meter.get();
      analyser.amplitude = LOUD;
      for (let t = 0; t < 48; t += step) {
        now += step;
        meter.get();
      }
      const up = meter.get();
      analyser.amplitude = 0;
      for (let t = 0; t < 48; t += step) {
        now += step;
        meter.get();
      }
      return [up, meter.get()];
    };
    const [up, down] = run(16);
    expect(up).toBeCloseTo(1 - Math.exp(-48 / 45), 5);
    expect(down).toBeCloseTo(up * Math.exp(-48 / 180), 5);

    const [upFast, downFast] = run(8);
    expect(upFast).toBeCloseTo(up, 5);
    expect(downFast).toBeCloseTo(down, 5);
  });

  it('gives every reader of a frame the same level', () => {
    const meter = new AudioLevelMeter();
    const analyser = createAnalyser(LOUD);
    const read = jest.spyOn(analyser, 'getFloatTimeDomainData');
    meter.connect(analyser);
    const first = meter.get();
    now += 1;
    expect(meter.get()).toBe(first);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('ignores an option passed as undefined', () => {
    const meter = new AudioLevelMeter();
    meter.options = { attack: undefined, minDecibels: undefined };
    meter.connect(createAnalyser(LOUD));
    expect(meter.get()).toBeCloseTo(1, 5);
  });

  it('runs a frame loop only while somebody listens', () => {
    const request = jest.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    const meter = new AudioLevelMeter();
    meter.connect(createAnalyser(LOUD));
    expect(request).not.toHaveBeenCalled();

    const heard: number[] = [];
    const stopA = meter.subscribe((level) => heard.push(level));
    const stopB = meter.subscribe(() => {});
    expect(request).toHaveBeenCalledTimes(1);
    (request.mock.calls[0][0] as FrameRequestCallback)(now);
    expect(heard).toHaveLength(1);

    stopA();
    expect(cancel).not.toHaveBeenCalled();
    stopB();
    expect(cancel).toHaveBeenCalledTimes(1);

    // The same function twice runs one loop, and each call has its own end.
    request.mockClear();
    const same = () => {};
    const stops = [meter.subscribe(same), meter.subscribe(same)];
    expect(request).toHaveBeenCalledTimes(1);
    stops[0]();
    expect(cancel).toHaveBeenCalledTimes(1);
    stops[1]();
    expect(cancel).toHaveBeenCalledWith(7);
  });
});

describe('useAudioLevel', () => {
  it('measures a stream, never plays it, and closes its context', async () => {
    const stream = createStream();
    const { result, unmount } = renderHook(() => useAudioLevel(stream));
    await settle();
    const [context] = contexts;
    expect(context.state).toBe('running');
    expect(context.sources[0].outputs.has(context.destination)).toBe(false);
    expect(result.current.status).toBe('running');

    context.analysers[0].amplitude = LOUD;
    now += 1000;
    expect(result.current.level.get()).toBeCloseTo(1, 5);

    unmount();
    expect(context.close).toHaveBeenCalled();
    now += 5000;
    expect(result.current.level.get()).toBe(0);
  });

  it('says so when the system stops the sound, and goes on at the next press', async () => {
    const stream = createStream();
    const { result, unmount } = renderHook(() => useAudioLevel(stream));
    await settle();
    contexts[0].analysers[0].amplitude = LOUD;
    now += 1000;
    expect(result.current.level.get()).toBeCloseTo(1, 5);
    act(() => contexts[0].change('interrupted'));
    expect(result.current.status).toBe('suspended');
    now += 5000;
    expect(result.current.level.get()).toBe(0);
    document.dispatchEvent(new Event('pointerdown'));
    await settle();
    expect(result.current.status).toBe('running');

    unmount();
    contexts[0].resume.mockClear();
    document.dispatchEvent(new Event('pointerdown'));
    expect(contexts[0].resume).not.toHaveBeenCalled();
  });

  it('warns about a stream with no audio track', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const stream = createStream(0);
    const { result } = renderHook(() => useAudioLevel(stream));
    expect(result.current).toMatchObject({ status: 'error', error: 'no-audio-track' });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no audio track'));
    expect(contexts).toHaveLength(0);
  });

  it('keeps a playing element audible, unmounted and mounted again', async () => {
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    const first = renderHook(() => useAudioLevel(audio));
    await settle();
    const [context] = contexts;
    expect(context.sources[0].outputs.has(context.destination)).toBe(true);

    first.unmount();
    expect(context.close).not.toHaveBeenCalled();
    expect(context.sources[0].outputs.has(context.destination)).toBe(true);
    expect(context.sources[0].outputs.size).toBe(1);

    const second = renderHook(() => useAudioLevel(audio));
    await settle();
    expect(contexts).toHaveLength(1);
    context.analysers[1].amplitude = LOUD;
    now += 1000;
    expect(second.result.current.level.get()).toBeCloseTo(1, 5);
  });

  it('starts the sound of an element again at the next press, and never closes it', async () => {
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    const { result, unmount } = renderHook(() => useAudioLevel(audio));
    await settle();
    act(() => contexts[0].change('interrupted'));
    expect(result.current.status).toBe('suspended');
    document.dispatchEvent(new Event('pointerdown'));
    await settle();
    expect(result.current.status).toBe('running');
    unmount();
    expect(contexts[0].close).not.toHaveBeenCalled();
    contexts[0].resume.mockClear();
    document.dispatchEvent(new Event('pointerdown'));
    expect(contexts[0].resume).not.toHaveBeenCalled();
  });

  it('serves two hooks that wait for the same element', async () => {
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    const { result } = renderHook(() => [useAudioLevel(audio), useAudioLevel(audio)]);
    await settle();
    expect(result.current.map(({ status }) => status)).toEqual(['running', 'running']);
    expect(contexts.filter((context) => context.state !== 'closed')).toHaveLength(1);
  });

  it('works in StrictMode', async () => {
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    const { result } = renderHook(() => useAudioLevel(audio), { wrapper: React.StrictMode });
    await settle();
    const live = contexts.filter((context) => context.state !== 'closed');
    expect(live).toHaveLength(1);
    live[0].analysers.at(-1)!.amplitude = LOUD;
    now += 1000;
    expect(result.current.level.get()).toBeCloseTo(1, 5);
  });

  it('leaves an element alone until it plays', async () => {
    const audio = createAudio(`${window.location.origin}/voice.mp3`, true);
    renderHook(() => useAudioLevel(audio));
    await settle();
    expect(contexts).toHaveLength(0);
    act(() => {
      audio.dispatchEvent(new Event('play'));
    });
    await settle();
    expect(contexts[0].sources).toHaveLength(1);
  });

  it('does not take an element while the page may not play sound', async () => {
    allowed = false;
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    const { result, unmount } = renderHook(() => useAudioLevel(audio));
    await settle();
    expect(contexts[0].sources).toHaveLength(0);
    expect(result.current.status).toBe('suspended');

    allowed = true;
    document.dispatchEvent(new Event('pointerdown'));
    await settle();
    expect(contexts[0].sources).toHaveLength(1);
    expect(result.current.status).toBe('running');
    unmount();
  });

  it('closes a context that never got to run', async () => {
    allowed = false;
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    const { unmount } = renderHook(() => useAudioLevel(audio));
    await settle();
    unmount();
    expect(contexts[0].close).toHaveBeenCalled();
  });

  it('refuses media from another origin without CORS, which would fall silent', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const audio = createAudio('https://cdn.example.test/voice.mp3');
    const { result } = renderHook(() => useAudioLevel(audio));
    await settle();
    expect(contexts).toHaveLength(0);
    expect(result.current.error).toBe('cross-origin');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('another origin'));
  });

  it('takes media from another origin served with CORS', async () => {
    const audio = createAudio('https://cdn.example.test/voice.mp3');
    audio.crossOrigin = 'anonymous';
    renderHook(() => useAudioLevel(audio));
    await settle();
    expect(contexts[0].sources).toHaveLength(1);
  });

  it('says to pass the analyser when the element already feeds another graph', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    taken.add(audio);
    const { result } = renderHook(() => useAudioLevel(audio));
    await settle();
    expect(result.current.error).toBe('in-use');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('AnalyserNode'));
    expect(contexts[0].close).toHaveBeenCalled();
  });

  it('reads an element through its ref', async () => {
    const audio = createAudio(`${window.location.origin}/voice.mp3`);
    renderHook(() => useAudioLevel({ current: audio }));
    await settle();
    expect(contexts[0].sources).toHaveLength(1);
  });

  it('follows a new source and an analyser of yours, and returns the same meter', () => {
    const quiet = createAnalyser(0);
    const loud = createAnalyser(LOUD);
    const { result, rerender } = renderHook(({ source }) => useAudioLevel(source), {
      initialProps: { source: quiet as AnalyserNode | null },
    });
    const meter = result.current.level;
    expect(meter.get()).toBe(0);
    rerender({ source: loud });
    now += 1000;
    expect(result.current.level).toBe(meter);
    expect(meter.get()).toBeCloseTo(1, 5);
    rerender({ source: null });
    now += 5000;
    expect(meter.get()).toBe(0);
  });

  it('renders for its status, never for its level', async () => {
    let renders = 0;
    const source = createAnalyser(LOUD);
    const { result } = renderHook(() => {
      renders += 1;
      return useAudioLevel(source);
    });
    const settled = renders;
    for (let i = 0; i < 20; i += 1) {
      now += 16;
      source.amplitude = i % 2 ? LOUD : 0;
      result.current.level.get();
    }
    expect(renders).toBe(settled);
  });

  it('does nothing without Web Audio', async () => {
    delete (window as any).AudioContext;
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const stream = createStream();
    const { result } = renderHook(() => useAudioLevel(stream));
    await settle();
    expect(result.current.error).toBe('unsupported');
    expect(result.current.level.get()).toBe(0);
  });
});
