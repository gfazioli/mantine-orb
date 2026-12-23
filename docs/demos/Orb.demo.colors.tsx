import { Orb } from '@gfazioli/mantine-orb';
import { Code, SimpleGrid, Stack } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb } from '@gfazioli/mantine-orb';
import { Code, SimpleGrid, Stack } from '@mantine/core';
import { voice } from './voice';

const lists = [
  ['orange'],
  ['violet.7', 'cyan.3'],
  ['cyan.8', 'teal.5', 'lime.3'],
  ['oklch(0.62 0.21 25)', 'oklch(0.88 0.12 90)'],
];

function Demo() {
  return (
    <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xl" verticalSpacing={56} py="lg">
      {lists.map((list) => (
        <Stack key={list.join()} align="center" gap="xl">
          <Orb state="speaking" level={voice} colors={list} size={96} />
          <Code ta="center">{list.join(', ')}</Code>
        </Stack>
      ))}
    </SimpleGrid>
  );
}
`;

const lists = [
  ['orange'],
  ['violet.7', 'cyan.3'],
  ['cyan.8', 'teal.5', 'lime.3'],
  ['oklch(0.62 0.21 25)', 'oklch(0.88 0.12 90)'],
];

function Demo() {
  return (
    <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xl" verticalSpacing={56} py="lg">
      {lists.map((list) => (
        <Stack key={list.join()} align="center" gap="xl">
          <Orb state="speaking" level={voice} colors={list} size={96} />
          <Code ta="center">{list.join(', ')}</Code>
        </Stack>
      ))}
    </SimpleGrid>
  );
}

export const colors: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  defaultExpanded: false,
};
