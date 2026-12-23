import { Orb } from '@gfazioli/mantine-orb';
import { MantineDemo } from '@mantinex/demo';
import { OrbStylesApi } from '../styles-api/Orb.styles-api';

const code = `
import { Orb } from '@gfazioli/mantine-orb';

function Demo() {
  return <Orb state="listening" level={0.4} size="lg" m="xl"{{props}} />;
}
`;

function Demo(props: any) {
  return <Orb state="listening" level={0.4} size="lg" m="xl" {...props} />;
}

export const stylesApi: MantineDemo = {
  type: 'styles-api',
  component: Demo,
  code,
  data: OrbStylesApi,
};
