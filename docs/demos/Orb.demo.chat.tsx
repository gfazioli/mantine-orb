import { Orb } from '@gfazioli/mantine-orb';
import { Button, Group, Paper, Stack, Text, TextInput } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb } from '@gfazioli/mantine-orb';
import { Button, Group, Paper, Stack, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { voice } from './voice';

function Demo() {
  const [asking, setAsking] = useState(false);
  const [talking, setTalking] = useState(false);

  return (
    <Stack maw={420} mx="auto" gap="lg">
      <Group wrap="nowrap" align="flex-start" gap="md">
        <Orb size={28} state="speaking" level={voice} mt={6} />
        <Paper withBorder px="md" py="xs" radius="md">
          <Text size="sm">Three new charts, a faster table, and a dark theme that follows it.</Text>
        </Paper>
      </Group>

      <Button
        variant="default"
        aria-busy={asking}
        leftSection={<Orb size={18} state={asking ? 'thinking' : 'idle'} />}
        onClick={() => setAsking((value) => !value)}
      >
        {asking ? 'Reading the changelog' : 'Ask the changelog'}
      </Button>

      <TextInput
        aria-label="Message"
        placeholder={talking ? 'Listening' : 'Write or talk'}
        radius="xl"
        size="md"
        rightSectionWidth={46}
        rightSection={
          <Orb.Button size={26} level={voice} aria-label="Talk" onPressedChange={setTalking} />
        }
      />
    </Stack>
  );
}
`;

function Demo() {
  const [asking, setAsking] = useState(false);
  const [talking, setTalking] = useState(false);

  return (
    <Stack maw={420} mx="auto" gap="lg">
      <Group wrap="nowrap" align="flex-start" gap="md">
        <Orb size={28} state="speaking" level={voice} mt={6} />
        <Paper withBorder px="md" py="xs" radius="md">
          <Text size="sm">Three new charts, a faster table, and a dark theme that follows it.</Text>
        </Paper>
      </Group>

      <Button
        variant="default"
        aria-busy={asking}
        leftSection={<Orb size={18} state={asking ? 'thinking' : 'idle'} />}
        onClick={() => setAsking((value) => !value)}
      >
        {asking ? 'Reading the changelog' : 'Ask the changelog'}
      </Button>

      <TextInput
        aria-label="Message"
        placeholder={talking ? 'Listening' : 'Write or talk'}
        radius="xl"
        size="md"
        rightSectionWidth={46}
        rightSection={
          <Orb.Button size={26} level={voice} aria-label="Talk" onPressedChange={setTalking} />
        }
      />
    </Stack>
  );
}

export const chat: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  defaultExpanded: false,
};
