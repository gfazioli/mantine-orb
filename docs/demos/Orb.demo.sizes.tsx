import { Orb } from '@gfazioli/mantine-orb';
import { Group } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb } from '@gfazioli/mantine-orb';
import { Group } from '@mantine/core';
import { voice } from './voice';

function Demo() {
  return (
    <Group justify="center" gap={72} py={56}>
      <Orb size="xs" state="speaking" level={voice} />
      <Orb size="sm" state="speaking" level={voice} />
      <Orb size="md" state="speaking" level={voice} />
      <Orb size="lg" state="speaking" level={voice} />
      <Orb size="xl" state="speaking" level={voice} />
    </Group>
  );
}
`;

function Demo() {
  return (
    <Group justify="center" gap={72} py={56}>
      <Orb size="xs" state="speaking" level={voice} />
      <Orb size="sm" state="speaking" level={voice} />
      <Orb size="md" state="speaking" level={voice} />
      <Orb size="lg" state="speaking" level={voice} />
      <Orb size="xl" state="speaking" level={voice} />
    </Group>
  );
}

export const sizes: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  defaultExpanded: false,
};
