import { Orb, type OrbState, type OrbVariant } from '@gfazioli/mantine-orb';
import { SimpleGrid, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb, type OrbState, type OrbVariant } from '@gfazioli/mantine-orb';
import { SimpleGrid, Stack, Text } from '@mantine/core';
import { voice } from './voice';

const figures: OrbVariant[] = ['fluid', 'rings', 'particles'];
const states: OrbState[] = ['idle', 'listening', 'thinking', 'speaking'];

function Demo() {
  return (
    <Stack gap={48} py="lg">
      {figures.map((variant) => (
        <Stack key={variant} gap="lg">
          <Text size="sm" fw={600}>
            {variant}
          </Text>
          <SimpleGrid cols={{ base: 2, xs: 4 }} spacing={40} verticalSpacing={48}>
            {states.map((state) => (
              <Orb key={state} variant={variant} state={state} level={voice} size={96} mx="auto" />
            ))}
          </SimpleGrid>
        </Stack>
      ))}
    </Stack>
  );
}
`;

const figures: OrbVariant[] = ['fluid', 'rings', 'particles'];
const states: OrbState[] = ['idle', 'listening', 'thinking', 'speaking'];

function Demo() {
  return (
    <Stack gap={48} py="lg">
      {figures.map((variant) => (
        <Stack key={variant} gap="lg">
          <Text size="sm" fw={600}>
            {variant}
          </Text>
          <SimpleGrid cols={{ base: 2, xs: 4 }} spacing={40} verticalSpacing={48}>
            {states.map((state) => (
              <Orb key={state} variant={variant} state={state} level={voice} size={96} mx="auto" />
            ))}
          </SimpleGrid>
        </Stack>
      ))}
    </Stack>
  );
}

export const variants: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  defaultExpanded: false,
};
