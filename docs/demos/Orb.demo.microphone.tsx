import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useEffect, useState } from 'react';

const code = `
import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';

/** Rejected without a microphone, or without the permission. */
const openMicrophone = async () => navigator.mediaDevices.getUserMedia({ audio: true });

function Demo() {
  const [open, setOpen] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState('');
  const { level } = useAudioLevel(stream);

  // Closed by the button, and when the component leaves the page, even before the permission comes.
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
    <Stack align="center" gap={48} pt="xl">
      <Orb state={stream ? 'listening' : 'idle'} level={level} size="lg" />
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

  // Closed by the button, and when the component leaves the page, even before the permission comes.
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
    <Stack align="center" gap={48} pt="xl">
      <Orb state={stream ? 'listening' : 'idle'} level={level} size="lg" />
      <Button variant="default" onClick={() => setOpen(!open)}>
        {open ? 'Close the microphone' : 'Open the microphone'}
      </Button>
      <Text size="sm" c="dimmed" role="status">
        {problem}
      </Text>
    </Stack>
  );
}

export const microphone: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  centered: true,
  defaultExpanded: false,
};
