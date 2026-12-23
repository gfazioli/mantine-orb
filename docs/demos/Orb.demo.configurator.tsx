import { Orb } from '@gfazioli/mantine-orb';
import { MantineDemo } from '@mantinex/demo';

const code = `
import { Orb } from '@gfazioli/mantine-orb';

function Demo() {
  return <Orb{{props}} />;
}
`;

function Demo(props: any) {
  return <Orb m={56} {...props} />;
}

const number = (prop: string, initialValue: number, libraryValue: number, max: number) =>
  ({ type: 'number', prop, initialValue, libraryValue, min: 0, max, step: 0.05 }) as const;

export const configurator: MantineDemo = {
  type: 'configurator',
  component: Demo,
  code,
  centered: true,
  controls: [
    {
      type: 'select',
      prop: 'state',
      data: ['idle', 'listening', 'thinking', 'speaking'].map((value) => ({ value, label: value })),
      initialValue: 'listening',
      libraryValue: 'idle',
    },
    {
      type: 'segmented',
      prop: 'variant',
      data: ['fluid', 'rings', 'particles'].map((value) => ({ value, label: value })),
      initialValue: 'fluid',
      libraryValue: 'fluid',
    },
    { type: 'size', prop: 'size', initialValue: 'lg', libraryValue: 'md' },
    number('level', 0.4, 0, 1),
    number('glow', 1, 1, 2),
    number('speed', 1, 1, 3),
  ],
};
