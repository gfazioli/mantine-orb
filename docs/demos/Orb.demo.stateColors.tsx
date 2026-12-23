import { Orb, type OrbState } from '@gfazioli/mantine-orb';
import { SegmentedControl, Stack } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb, type OrbState } from '@gfazioli/mantine-orb';
import { SegmentedControl, Stack } from '@mantine/core';
import { useState } from 'react';
import { voice } from './voice';

function Demo() {
  const [state, setState] = useState<OrbState>('idle');

  return (
    <Stack align="center" gap={48} pt="xl">
      <Orb
        state={state}
        level={voice}
        size="lg"
        colors={{ idle: ['gray'], listening: ['red'], thinking: ['gray'] }}
      />
      <SegmentedControl
        aria-label="State"
        data={['idle', 'listening', 'thinking', 'speaking']}
        value={state}
        onChange={(value) => setState(value as OrbState)}
      />
    </Stack>
  );
}
`;

function Demo() {
  const [state, setState] = useState<OrbState>('idle');

  return (
    <Stack align="center" gap={48} pt="xl">
      <Orb
        state={state}
        level={voice}
        size="lg"
        colors={{ idle: ['gray'], listening: ['red'], thinking: ['gray'] }}
      />
      <SegmentedControl
        aria-label="State"
        data={['idle', 'listening', 'thinking', 'speaking']}
        value={state}
        onChange={(value) => setState(value as OrbState)}
      />
    </Stack>
  );
}

export const stateColors: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  centered: true,
  defaultExpanded: false,
};
