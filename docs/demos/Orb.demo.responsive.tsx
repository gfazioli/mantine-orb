import { Orb } from '@gfazioli/mantine-orb';
import { MantineDemo } from '@mantinex/demo';

const code = `
import { Orb } from '@gfazioli/mantine-orb';

function Demo() {
  return <Orb size={{ base: 'md', sm: 'lg', lg: 'xl' }} state="listening" level={0.4} m="xl" />;
}
`;

function Demo() {
  return <Orb size={{ base: 'md', sm: 'lg', lg: 'xl' }} state="listening" level={0.4} m="xl" />;
}

export const responsive: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  centered: true,
  defaultExpanded: false,
};
