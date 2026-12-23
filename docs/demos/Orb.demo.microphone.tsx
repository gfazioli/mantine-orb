import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `
import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Button, Stack, Text } from '@mantine/core';
import { useState } from 'react';

function Demo() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState('');
  const { level } = useAudioLevel(stream);

  const open = () =>
    navigator.mediaDevices.getUserMedia({ audio: true }).then(setStream, (error: Error) => {
      setProblem(error.message);
    });

  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
  };

  return (
    <Stack align="center" gap={48} pt="xl">
      <Orb state={stream ? 'listening' : 'idle'} level={level} size="lg" />
      <Button variant="default" onClick={stream ? close : open}>
        {stream ? 'Close the microphone' : 'Open the microphone'}
      </Button>
      <Text size="sm" c="dimmed" role="status">
        {problem}
      </Text>
    </Stack>
  );
}
`;

function Demo() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState('');
  const { level } = useAudioLevel(stream);

  const open = () =>
    navigator.mediaDevices.getUserMedia({ audio: true }).then(setStream, (error: Error) => {
      setProblem(error.message);
    });

  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
  };

  return (
    <Stack align="center" gap={48} pt="xl">
      <Orb state={stream ? 'listening' : 'idle'} level={level} size="lg" />
      <Button variant="default" onClick={stream ? close : open}>
        {stream ? 'Close the microphone' : 'Open the microphone'}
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
