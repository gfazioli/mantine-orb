import { useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useEffect, useRef, useState } from 'react';

const code = `
import { useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack, Text } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';

/** Rejected without a microphone, or without the permission. */
const openMicrophone = async () => navigator.mediaDevices.getUserMedia({ audio: true });

function Demo() {
  const [open, setOpen] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState('');
  const { level } = useAudioLevel(stream);
  const bar = useRef<HTMLDivElement>(null);

  // Called after every frame in which the level moved. The component renders only on a press.
  useEffect(
    () =>
      level.subscribe((value) => {
        bar.current!.style.transform = \`scaleX(\${value})\`;
      }),
    [level]
  );

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    setProblem('');
    let active = true;
    const opening = openMicrophone();
    opening.then(
      (opened) => active && setStream(opened),
      (error: Error) => {
        if (active) {
          setProblem(error.message);
          setOpen(false);
        }
      }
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
    <Stack align="center">
      <div
        style={{
          width: 260,
          height: 8,
          borderRadius: 4,
          overflow: 'hidden',
          background: 'var(--mantine-color-default-border)',
        }}
      >
        <div
          ref={bar}
          style={{
            height: '100%',
            background: 'var(--mantine-color-teal-filled)',
            transform: 'scaleX(0)',
            transformOrigin: 'left',
          }}
        />
      </div>
      <Button variant="default" onClick={() => setOpen(!open)}>
        {open ? 'Close the microphone' : 'Open the microphone'}
      </Button>
      <Text size="sm" c="dimmed" role="status">
        {problem}
      </Text>
    </Stack>
  );
}
`;

/** Rejected without a microphone, or without the permission. */
const openMicrophone = async () => navigator.mediaDevices.getUserMedia({ audio: true });

function Demo() {
  const [open, setOpen] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState('');
  const { level } = useAudioLevel(stream);
  const bar = useRef<HTMLDivElement>(null);

  // Called after every frame in which the level moved. The component renders only on a press.
  useEffect(
    () =>
      level.subscribe((value) => {
        bar.current!.style.transform = `scaleX(${value})`;
      }),
    [level]
  );

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    setProblem('');
    let active = true;
    const opening = openMicrophone();
    opening.then(
      (opened) => active && setStream(opened),
      (error: Error) => {
        if (active) {
          setProblem(error.message);
          setOpen(false);
        }
      }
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
    <Stack align="center">
      <div
        style={{
          width: 260,
          height: 8,
          borderRadius: 4,
          overflow: 'hidden',
          background: 'var(--mantine-color-default-border)',
        }}
      >
        <div
          ref={bar}
          style={{
            height: '100%',
            background: 'var(--mantine-color-teal-filled)',
            transform: 'scaleX(0)',
            transformOrigin: 'left',
          }}
        />
      </div>
      <Button variant="default" onClick={() => setOpen(!open)}>
        {open ? 'Close the microphone' : 'Open the microphone'}
      </Button>
      <Text size="sm" c="dimmed" role="status">
        {problem}
      </Text>
    </Stack>
  );
}

export const meter: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  centered: true,
  defaultExpanded: false,
};
