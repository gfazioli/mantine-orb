import { Audio, useAudioContext } from '@gfazioli/mantine-audio';
import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Group, Stack } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useRouter } from 'next/router';

const code = `
import { Audio, useAudioContext } from '@gfazioli/mantine-audio';
import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Group, Stack } from '@mantine/core';

/** Inside the player, so that it can read the analyser of the player. */
function Speaker() {
  const { analyser, playing } = useAudioContext();
  const { level } = useAudioLevel(analyser);
  return <Orb state={playing ? 'speaking' : 'idle'} level={level} size="lg" m="xl" />;
}

function Demo() {
  return (
    <Audio src="/audio/voice.mp3" title="A synthetic voice" maw={440} mx="auto">
      <Stack align="center" p="md">
        <Speaker />
        <Audio.Spectrum />
        <Group wrap="nowrap" w="100%">
          <Audio.PlayButton />
          <Audio.Timeline style={{ flex: 1 }} />
          <Audio.TimeDisplay />
        </Group>
      </Stack>
    </Audio>
  );
}
`;

/** Inside the player, so that it can read the analyser of the player. */
function Speaker() {
  const { analyser, playing } = useAudioContext();
  const { level } = useAudioLevel(analyser);
  return <Orb state={playing ? 'speaking' : 'idle'} level={level} size="lg" m="xl" />;
}

function Demo() {
  const { basePath } = useRouter();
  return (
    <Audio src={`${basePath}/audio/voice.mp3`} title="A synthetic voice" maw={440} mx="auto">
      <Stack align="center" p="md">
        <Speaker />
        <Audio.Spectrum />
        <Group wrap="nowrap" w="100%">
          <Audio.PlayButton />
          <Audio.Timeline style={{ flex: 1 }} />
          <Audio.TimeDisplay />
        </Group>
      </Stack>
    </Audio>
  );
}

export const player: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
