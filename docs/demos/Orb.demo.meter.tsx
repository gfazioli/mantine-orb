import { useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useEffect, useRef, useState } from 'react';

const code = `
import { useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';

function Demo() {
  const [stream, setStream] = useState<MediaStream | null>(null);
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

  const toggle = async () => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(
      stream ? null : await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
    );
  };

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
      <Button variant="default" onClick={toggle}>
        {stream ? 'Close the microphone' : 'Open the microphone'}
      </Button>
    </Stack>
  );
}
`;

function Demo() {
  const [stream, setStream] = useState<MediaStream | null>(null);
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

  const toggle = async () => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(
      stream ? null : await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
    );
  };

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
      <Button variant="default" onClick={toggle}>
        {stream ? 'Close the microphone' : 'Open the microphone'}
      </Button>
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
