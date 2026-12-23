import { expect, it } from '@jest/globals';
import { voiceFile } from './_voice.source';
import { readFileSync } from 'fs';
import { join } from 'path';

it('shows the voice that the demos use', () => {
  expect(voiceFile.code.trim()).toBe(readFileSync(join(__dirname, '_voice.ts'), 'utf8').trim());
});
