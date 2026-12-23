import { Orb, type OrbState } from '@gfazioli/mantine-orb';
import { SegmentedControl, Stack } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `
import { Orb, type OrbState } from '@gfazioli/mantine-orb';
import { SegmentedControl, Stack } from '@mantine/core';
import { useState } from 'react';

function Demo() {
  const [state, setState] = useState<OrbState>('idle');

  return (
    <Stack align="center" gap={48} pt="xl">
      <Orb
        state={state}
        size="lg"
        aria-label="Assistant"
        labels={{ listening: 'Listening', thinking: 'Thinking' }}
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
        size="lg"
        aria-label="Assistant"
        labels={{ listening: 'Listening', thinking: 'Thinking' }}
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

export const labels: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  centered: true,
  defaultExpanded: false,
};
