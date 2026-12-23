import { Orb, type OrbState } from '@gfazioli/mantine-orb';
import { SimpleGrid, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb, type OrbState } from '@gfazioli/mantine-orb';
import { SimpleGrid, Stack, Text } from '@mantine/core';
import { voice } from './voice';

const moments: { state: OrbState; when: string }[] = [
  { state: 'idle', when: 'Ready, and nothing is happening' },
  { state: 'listening', when: 'The microphone is open' },
  { state: 'thinking', when: 'The answer is on its way' },
  { state: 'speaking', when: 'The answer is being said or written' },
];

function Demo() {
  return (
    <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xl" py="lg">
      {moments.map(({ state, when }) => (
        <Stack key={state} align="center" gap="xl">
          <Orb state={state} level={voice} size={96} />
          <Text ta="center" size="sm" c="dimmed">
            <Text span inherit fw={600} c="bright" display="block">
              {state}
            </Text>
            {when}
          </Text>
        </Stack>
      ))}
    </SimpleGrid>
  );
}
`;

const moments: { state: OrbState; when: string }[] = [
  { state: 'idle', when: 'Ready, and nothing is happening' },
  { state: 'listening', when: 'The microphone is open' },
  { state: 'thinking', when: 'The answer is on its way' },
  { state: 'speaking', when: 'The answer is being said or written' },
];

function Demo() {
  return (
    <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xl" py="lg">
      {moments.map(({ state, when }) => (
        <Stack key={state} align="center" gap="xl">
          <Orb state={state} level={voice} size={96} />
          <Text ta="center" size="sm" c="dimmed">
            <Text span inherit fw={600} c="bright" display="block">
              {state}
            </Text>
            {when}
          </Text>
        </Stack>
      ))}
    </SimpleGrid>
  );
}

export const states: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  defaultExpanded: false,
};
