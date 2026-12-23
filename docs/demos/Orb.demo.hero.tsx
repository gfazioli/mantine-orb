import { Orb, useAudioLevel, type OrbState } from '@gfazioli/mantine-orb';
import { Button, Group, SegmentedControl, Stack, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import { MantineDemo } from '@mantinex/demo';
import { IconMicrophone, IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { speak } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb, useAudioLevel, type OrbState } from '@gfazioli/mantine-orb';
import { Button, Group, SegmentedControl, Stack, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import { IconMicrophone, IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { speak } from './voice';

const STATES: OrbState[] = ['idle', 'listening', 'thinking', 'speaking'];

const LINES = {
  idle: speak('Tap the orb, or just start talking.'),
  listening: speak('What changed in the last release?'),
  thinking: speak('Reading the changelog.'),
  speaking: speak('Three new charts, a faster table, and a dark theme that follows the system.'),
};

/** The last second of the level, read frame by frame: nothing here renders. */
function Meter({ level }: { level: { get: () => number } }) {
  const bars = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const history = Array<number>(28).fill(0);
    let request = requestAnimationFrame(function draw() {
      history.push(level.get());
      history.shift();
      history.forEach((value, i) => {
        (bars.current!.children[i] as HTMLElement).style.transform = \`scaleY(\${0.06 + value})\`;
      });
      request = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(request);
  }, [level]);

  return (
    <Group ref={bars} gap={3} h={32} aria-hidden>
      {Array.from({ length: 28 }, (_, i) => (
        <div
          key={i}
          style={{
            width: 4,
            height: 32,
            borderRadius: 2,
            background: 'var(--mantine-color-dimmed)',
          }}
        />
      ))}
    </Group>
  );
}

function Demo() {
  const still = useReducedMotion();
  const [state, setState] = useState<OrbState>('idle');
  const [playing, setPlaying] = useState(true);
  const [said, setSaid] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState('');
  const microphone = useAudioLevel(stream);
  const line = LINES[state];

  // The level of the script: one object for each line, and no render while it moves.
  const script = useMemo(() => {
    const start = performance.now();
    return { get: () => line.levelAt((performance.now() - start) / 1000) };
  }, [line]);

  useEffect(() => {
    setSaid(0);
    if (!playing || still) {
      setSaid(line.words.length);
      return undefined;
    }
    const timers = line.words.map(({ at }, i) => setTimeout(() => setSaid(i + 1), at * 1000));
    const next = STATES[(STATES.indexOf(state) + 1) % STATES.length];
    timers.push(setTimeout(() => setState(next), line.duration * 1000));
    return () => timers.forEach(clearTimeout);
  }, [line, playing, state, still]);

  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
    setState('idle');
  };

  const open = async () => {
    try {
      const opened = await navigator.mediaDevices.getUserMedia({ audio: true });
      setProblem('');
      setPlaying(false);
      setState('listening');
      setStream(opened);
    } catch {
      setProblem('The browser gave no microphone: the script goes on.');
    }
  };

  const level = stream ? microphone.level : script;

  return (
    <Stack align="center" gap="xl" pt={48}>
      <Orb
        state={state}
        level={level}
        size={{ base: 'lg', sm: 'xl' }}
        speed={playing || stream ? 1 : 0}
      />
      <Meter level={level} />
      <Text ta="center" size="lg" mih="3.2em" maw={420}>
        {stream
          ? 'This is your voice. Nothing is recorded or sent.'
          : line.words.map(({ word }, i) => (
              <span key={i} style={{ opacity: i < said ? 1 : 0.3, transition: 'opacity 200ms' }}>
                {word}{' '}
              </span>
            ))}
      </Text>
      <Group justify="center">
        <SegmentedControl
          aria-label="State"
          data={STATES}
          value={state}
          onChange={(value) => {
            setPlaying(false);
            setState(value as OrbState);
          }}
        />
        <Button
          variant="default"
          disabled={Boolean(stream)}
          leftSection={playing ? <IconPlayerPause size={16} /> : <IconPlayerPlay size={16} />}
          onClick={() => setPlaying((value) => !value)}
        >
          {playing ? 'Pause' : 'Play'}
        </Button>
        <Button
          variant="default"
          leftSection={<IconMicrophone size={16} />}
          onClick={stream ? close : open}
        >
          {stream ? 'Close the microphone' : 'Use my microphone'}
        </Button>
      </Group>
      <Text size="sm" c="dimmed" role="status">
        {problem}
      </Text>
    </Stack>
  );
}
`;

const STATES: OrbState[] = ['idle', 'listening', 'thinking', 'speaking'];

const LINES = {
  idle: speak('Tap the orb, or just start talking.'),
  listening: speak('What changed in the last release?'),
  thinking: speak('Reading the changelog.'),
  speaking: speak('Three new charts, a faster table, and a dark theme that follows the system.'),
};

/** The last second of the level, read frame by frame: nothing here renders. */
function Meter({ level }: { level: { get: () => number } }) {
  const bars = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const history = Array<number>(28).fill(0);
    let request = requestAnimationFrame(function draw() {
      history.push(level.get());
      history.shift();
      history.forEach((value, i) => {
        (bars.current!.children[i] as HTMLElement).style.transform = `scaleY(${0.06 + value})`;
      });
      request = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(request);
  }, [level]);

  return (
    <Group ref={bars} gap={3} h={32} aria-hidden>
      {Array.from({ length: 28 }, (_, i) => (
        <div
          key={i}
          style={{
            width: 4,
            height: 32,
            borderRadius: 2,
            background: 'var(--mantine-color-dimmed)',
          }}
        />
      ))}
    </Group>
  );
}

function Demo() {
  const still = useReducedMotion();
  const [state, setState] = useState<OrbState>('idle');
  const [playing, setPlaying] = useState(true);
  const [said, setSaid] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState('');
  const microphone = useAudioLevel(stream);
  const line = LINES[state];

  // The level of the script: one object for each line, and no render while it moves.
  const script = useMemo(() => {
    const start = performance.now();
    return { get: () => line.levelAt((performance.now() - start) / 1000) };
  }, [line]);

  useEffect(() => {
    setSaid(0);
    if (!playing || still) {
      setSaid(line.words.length);
      return undefined;
    }
    const timers = line.words.map(({ at }, i) => setTimeout(() => setSaid(i + 1), at * 1000));
    const next = STATES[(STATES.indexOf(state) + 1) % STATES.length];
    timers.push(setTimeout(() => setState(next), line.duration * 1000));
    return () => timers.forEach(clearTimeout);
  }, [line, playing, state, still]);

  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
    setState('idle');
  };

  const open = async () => {
    try {
      const opened = await navigator.mediaDevices.getUserMedia({ audio: true });
      setProblem('');
      setPlaying(false);
      setState('listening');
      setStream(opened);
    } catch {
      setProblem('The browser gave no microphone: the script goes on.');
    }
  };

  const level = stream ? microphone.level : script;

  return (
    <Stack align="center" gap="xl" pt={48}>
      <Orb
        state={state}
        level={level}
        size={{ base: 'lg', sm: 'xl' }}
        speed={playing || stream ? 1 : 0}
      />
      <Meter level={level} />
      <Text ta="center" size="lg" mih="3.2em" maw={420}>
        {stream
          ? 'This is your voice. Nothing is recorded or sent.'
          : line.words.map(({ word }, i) => (
              <span key={i} style={{ opacity: i < said ? 1 : 0.3, transition: 'opacity 200ms' }}>
                {word}{' '}
              </span>
            ))}
      </Text>
      <Group justify="center">
        <SegmentedControl
          aria-label="State"
          data={STATES}
          value={state}
          onChange={(value) => {
            setPlaying(false);
            setState(value as OrbState);
          }}
        />
        <Button
          variant="default"
          disabled={Boolean(stream)}
          leftSection={playing ? <IconPlayerPause size={16} /> : <IconPlayerPlay size={16} />}
          onClick={() => setPlaying((value) => !value)}
        >
          {playing ? 'Pause' : 'Play'}
        </Button>
        <Button
          variant="default"
          leftSection={<IconMicrophone size={16} />}
          onClick={stream ? close : open}
        >
          {stream ? 'Close the microphone' : 'Use my microphone'}
        </Button>
      </Group>
      <Text size="sm" c="dimmed" role="status">
        {problem}
      </Text>
    </Stack>
  );
}

export const hero: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  defaultExpanded: false,
  minHeight: 560,
};
