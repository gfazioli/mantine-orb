import fs from 'fs-extra';
import { generateDeclarations } from 'mantine-docgen-script';
import { ORB_STATES, ORB_VARIANTS } from '../package/src/states';
import { ORB_BUTTON_MODES } from '../package/src/use-press-to-talk';
import path from 'path';

const COMPONENTS = ['Orb', 'OrbButton'];
const outputPath = path.join(process.cwd(), 'docs');

const union = (values: readonly string[]) => values.map((value) => `"${value}"`).join(' | ');
const UNIONS: Record<string, string> = {
  OrbState: union(ORB_STATES),
  OrbVariant: union(ORB_VARIANTS),
  OrbButtonMode: union(ORB_BUTTON_MODES),
};

/**
 * mantine-docgen-script leaves `variant` out of every component, and shows the name of a type
 * where a reader needs its values.
 */
function complete() {
  const file = path.join(outputPath, 'docgen.json');
  const docgen = fs.readJsonSync(file);
  for (const component of COMPONENTS) {
    const { props } = docgen[component];
    props.variant = {
      defaultValue: 'fluid',
      description: 'The figure.',
      name: 'variant',
      required: false,
      type: { name: 'OrbVariant', raw: 'OrbVariant | undefined' },
    };
    for (const { type } of Object.values<any>(props)) {
      type.name = UNIONS[type.name] ?? type.name;
    }
    docgen[component].props = Object.fromEntries(
      Object.entries(props).sort(([a], [b]) => a.localeCompare(b))
    );
  }
  fs.writeJsonSync(file, docgen, { spaces: 2 });
}

generateDeclarations({
  componentsPaths: COMPONENTS.map((name) => path.join(process.cwd(), 'package/src', `${name}.tsx`)),
  tsConfigPath: path.join(process.cwd(), 'tsconfig.json'),
  outputPath,
})
  .then(complete)
  .catch((error) => {
    // oxlint-disable-next-line no-console
    console.error('docgen failed:', error);
    process.exit(1);
  });
