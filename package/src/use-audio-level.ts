import { useEffect, useState, type RefObject } from 'react';
import {
  AudioLevelMeter,
  type AudioLevelError,
  type AudioLevelOptions,
  type AudioLevelSource,
  type AudioLevelStatus,
  type OrbLevel,
} from './audio-level';

/** A microphone stream, a media element or a ref to one, or an analyser of your own. */
export type UseAudioLevelInput = AudioLevelSource | RefObject<HTMLMediaElement | null> | null;

export interface UseAudioLevelReturnValue {
  /** Pass it to `level`: it keeps its identity, and reading it renders nothing */
  level: OrbLevel;

  /** `suspended` while the page may not use sound, `running` when the level is live */
  status: AudioLevelStatus;

  /** Why there is no level, when `status` is `error` */
  error: AudioLevelError | null;
}

interface Report {
  status: AudioLevelStatus;
  error: AudioLevelError | null;
}

const IDLE: Report = { status: 'idle', error: null };

/**
 * The level of a voice, for the `level` of an orb or for a meter of yours. The hook never asks for
 * the microphone and never stops it: the stream belongs to the app.
 */
export function useAudioLevel(
  input: UseAudioLevelInput | undefined,
  options: AudioLevelOptions = {}
): UseAudioLevelReturnValue {
  const [report, setReport] = useState(IDLE);
  const [meter] = useState(() => {
    const created = new AudioLevelMeter();
    created.onStatus = (status, error) =>
      setReport((last) =>
        last.status === status && last.error === error ? last : { status, error }
      );
    return created;
  });

  // After every render, because a ref gives no notice of what it holds.
  useEffect(() => {
    meter.options = options;
    meter.connect(input && 'current' in input ? input.current : (input ?? null));
  });

  useEffect(() => () => meter.connect(null), [meter]);

  return { level: meter, ...report };
}
