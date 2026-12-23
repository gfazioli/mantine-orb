import { Button, Group, SimpleGrid, Slider, Stack, Text } from '@mantine/core';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Orb } from './Orb';
import { ORB_STATES, ORB_VARIANTS, type OrbState } from './states';
import { useAudioLevel } from './use-audio-level';
import { ORB_BUTTON_MODES } from './use-press-to-talk';

export default { title: 'Orb' };

/** Something like speech: syllables, words and pauses. */
const voice = {
  get: () => {
    const t = performance.now() / 1000;
    const pause = Math.sin(t * 0.95) > -0.5 ? 1 : 0.05;
    return pause * (0.25 + 0.35 * (1 + Math.sin(t * 17)) * (0.6 + 0.4 * Math.sin(t * 5.3)));
  },
};

export function Usage() {
  const [state, setState] = useState<OrbState>('idle');
  const [level, setLevel] = useState(0.5);
  return (
    <Stack p={80} align="center" gap={60}>
      <Orb state={state} level={level} size="xl" />
      <Group>
        {ORB_STATES.map((item) => (
          <Button
            key={item}
            variant={item === state ? 'filled' : 'default'}
            onClick={() => setState(item)}
          >
            {item}
          </Button>
        ))}
      </Group>
      <Slider w={300} min={0} max={1} step={0.01} value={level} onChange={setLevel} />
    </Stack>
  );
}

export function Matrix() {
  return (
    <SimpleGrid cols={4} p={40} spacing={40} w={840}>
      {ORB_VARIANTS.flatMap((variant) =>
        ORB_STATES.map((state) => (
          <Orb
            key={variant + state}
            data-cell={`${variant}-${state}`}
            variant={variant}
            state={state}
            level={voice}
            size={128}
          />
        ))
      )}
    </SimpleGrid>
  );
}

export function Sizes() {
  return (
    <Stack p={60} gap={60}>
      {ORB_VARIANTS.map((variant) => (
        <Group key={variant} gap={60}>
          {['xs', 'sm', 'md', 'lg', 'xl'].map((size) => (
            <Orb key={size} variant={variant} state="listening" level={voice} size={size} />
          ))}
        </Group>
      ))}
      <Orb size={{ base: 'sm', sm: 'lg', lg: 'xl' }} state="speaking" level={voice} />
    </Stack>
  );
}

export function Colors() {
  return (
    <Group p={60} gap={60}>
      <Orb size="lg" colors={['blue']} />
      <Orb size="lg" colors={['cyan', 'teal', 'blue']} />
      <Orb size="lg" colors={['orange', 'pink']} />
      <Orb size="lg" colors={['oklch(0.7 0.19 145)']} />
      <Orb size="lg" colors={{ idle: ['gray'] }} />
      <Orb size="lg" colors={['blue']} vars={() => ({ root: { '--orb-color-2': 'red' } })} />
    </Group>
  );
}

export function PressToTalk() {
  const [log, setLog] = useState<string[]>([]);
  return (
    <Stack p={60} gap={40}>
      <Group gap={60}>
        {ORB_BUTTON_MODES.map((mode) => (
          <Stack key={mode} align="center">
            <Orb.Button
              mode={mode}
              size={96}
              level={voice}
              aria-label={`Talk, ${mode}`}
              onPressedChange={(pressed, reason) =>
                setLog((lines) => [`${mode} ${pressed} ${reason}`, ...lines].slice(0, 8))
              }
            />
            <Text size="sm">{mode}</Text>
          </Stack>
        ))}
        <Orb.Button disabled size={96} aria-label="Talk, disabled" />
        <Orb.Button size={24} aria-label="Talk, small" />
      </Group>
      <pre data-log>{log.join('\n')}</pre>
    </Stack>
  );
}

export function Microphone() {
  const [open, setOpen] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const { level, status, error } = useAudioLevel(stream);
  const meter = useRef<HTMLDivElement>(null);

  useEffect(
    () => level.subscribe((value) => (meter.current!.style.transform = `scaleX(${value})`)),
    [level]
  );

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    let active = true;
    const opening = navigator.mediaDevices.getUserMedia({ audio: true });
    opening.then(
      (opened) => active && setStream(opened),
      () => active && setOpen(false)
    );
    return () => {
      active = false;
      setStream(null);
      opening.then(
        (opened) => opened.getTracks().forEach((track) => track.stop()),
        () => {}
      );
    };
  }, [open]);

  return (
    <Stack p={80} align="center" gap={60}>
      <Orb size="xl" state={stream ? 'listening' : 'idle'} level={level} />
      <div style={{ width: 200, height: 8, background: 'gray' }}>
        <div ref={meter} style={{ height: 8, background: 'teal', transformOrigin: 'left' }} />
      </div>
      <Button onClick={() => setOpen(!open)}>{open ? 'Stop' : 'Use my microphone'}</Button>
      <Text data-status>
        {status} {error}
      </Text>
    </Stack>
  );
}

/** A tone that swells, as a WAV: an element to measure with no file and no network. */
function useToneUrl() {
  const url = useMemo(() => {
    const rate = 22050;
    const samples = rate * 4;
    const view = new DataView(new ArrayBuffer(44 + samples * 2));
    const text = (at: number, value: string) =>
      [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
    text(0, 'RIFF');
    view.setUint32(4, 36 + samples * 2, true);
    text(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, samples * 2, true);
    for (let i = 0; i < samples; i += 1) {
      const t = i / rate;
      const swell = Math.max(0, Math.sin(t * Math.PI)) ** 2;
      view.setInt16(44 + i * 2, Math.sin(t * 440 * 2 * Math.PI) * swell * 9000, true);
    }
    return URL.createObjectURL(new Blob([view], { type: 'audio/wav' }));
  }, []);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return url;
}

export function MediaElement() {
  const audio = useRef<HTMLAudioElement>(null);
  const url = useToneUrl();
  const { level, status, error } = useAudioLevel(audio);
  return (
    <Stack p={80} align="center" gap={60}>
      <Orb size="xl" state="speaking" level={level} />
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- a tone has no words */}
      <audio ref={audio} src={url} controls loop />
      <Text data-status>
        {status} {error}
      </Text>
    </Stack>
  );
}

export function Many() {
  return (
    <Group p={20} gap={10} w={900}>
      {Array.from({ length: 120 }, (_, i) => (
        <Orb
          key={i}
          size={32}
          state={ORB_STATES[i % 4]}
          variant={ORB_VARIANTS[i % 3]}
          level={voice}
        />
      ))}
    </Group>
  );
}
