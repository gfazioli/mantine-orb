import { Orb, type OrbButtonMode } from '@gfazioli/mantine-orb';
import { Code, Group, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb, type OrbButtonMode } from '@gfazioli/mantine-orb';
import { Code, Group, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { voice } from './voice';

const modes: OrbButtonMode[] = ['auto', 'hold', 'toggle'];

function Demo() {
  const [last, setLast] = useState('press one');

  return (
    <Stack align="center" gap="xl" pt="xl">
      <Group justify="center" gap={56}>
        {modes.map((mode) => (
          <Stack key={mode} align="center" gap="xl">
            <Orb.Button
              mode={mode}
              level={voice}
              size={88}
              aria-label={\`Talk, \${mode}\`}
              onPressedChange={(pressed, reason) =>
                setLast(\`\${mode}: onPressedChange(\${pressed}, '\${reason}')\`)
              }
            />
            <Text size="sm">{mode}</Text>
          </Stack>
        ))}
      </Group>
      <Code>{last}</Code>
    </Stack>
  );
}
`;

const modes: OrbButtonMode[] = ['auto', 'hold', 'toggle'];

function Demo() {
  const [last, setLast] = useState('press one');

  return (
    <Stack align="center" gap="xl" pt="xl">
      <Group justify="center" gap={56}>
        {modes.map((mode) => (
          <Stack key={mode} align="center" gap="xl">
            <Orb.Button
              mode={mode}
              level={voice}
              size={88}
              aria-label={`Talk, ${mode}`}
              onPressedChange={(pressed, reason) =>
                setLast(`${mode}: onPressedChange(${pressed}, '${reason}')`)
              }
            />
            <Text size="sm">{mode}</Text>
          </Stack>
        ))}
      </Group>
      <Code>{last}</Code>
    </Stack>
  );
}

export const button: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  centered: true,
  defaultExpanded: false,
};
