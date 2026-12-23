import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useEffect, useState } from 'react';
import { voice } from './_voice';
import { voiceFile } from './_voice.source';

const code = `
import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';
import { Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { voice } from './voice';

const words = {
  idle: 'Hold to talk, or press once',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'This is where your answer goes',
};

/** Rejected without a microphone, or without the permission. */
const openMicrophone = async () => navigator.mediaDevices.getUserMedia({ audio: true });

function Demo() {
  const [talking, setTalking] = useState(false);
  const [answer, setAnswer] = useState<'thinking' | 'speaking'>();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const microphone = useAudioLevel(stream);

  // The microphone is open while the button is on, and never longer.
  useEffect(() => {
    if (!talking) {
      return undefined;
    }
    let active = true;
    const opening = openMicrophone();
    opening.then(
      (opened) => active && setStream(opened),
      () => {} // refused, the example goes on without your voice
    );
    return () => {
      active = false;
      setStream(null);
      opening.then(
        (opened) => opened.getTracks().forEach((track) => track.stop()),
        () => {}
      );
    };
  }, [talking]);

  // Your request and your player go here.
  useEffect(() => {
    if (!answer) {
      return undefined;
    }
    const thinking = answer === 'thinking';
    const timer = setTimeout(
      () => setAnswer(thinking ? 'speaking' : undefined),
      thinking ? 2500 : 5000
    );
    return () => clearTimeout(timer);
  }, [answer]);

  const state = talking ? 'listening' : (answer ?? 'idle');

  return (
    <Stack align="center" gap={40} pt="xl">
      <Orb.Button
        state={state}
        level={talking ? microphone.level : voice}
        labels={{ listening: 'Listening', thinking: 'Thinking' }}
        size="lg"
        aria-label="Talk to the assistant"
        onPressedChange={(pressed, reason) => {
          setTalking(pressed);
          // 'cancel' throws the words away, every other ending sends them.
          setAnswer(pressed || reason === 'cancel' ? undefined : 'thinking');
        }}
      />
      <Text c="dimmed">{words[state]}</Text>
    </Stack>
  );
}
`;

const words = {
  idle: 'Hold to talk, or press once',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'This is where your answer goes',
};

/** Rejected without a microphone, or without the permission. */
const openMicrophone = async () => navigator.mediaDevices.getUserMedia({ audio: true });

function Demo() {
  const [talking, setTalking] = useState(false);
  const [answer, setAnswer] = useState<'thinking' | 'speaking'>();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const microphone = useAudioLevel(stream);

  // The microphone is open while the button is on, and never longer.
  useEffect(() => {
    if (!talking) {
      return undefined;
    }
    let active = true;
    const opening = openMicrophone();
    opening.then(
      (opened) => active && setStream(opened),
      () => {} // refused, the example goes on without your voice
    );
    return () => {
      active = false;
      setStream(null);
      opening.then(
        (opened) => opened.getTracks().forEach((track) => track.stop()),
        () => {}
      );
    };
  }, [talking]);

  // Your request and your player go here.
  useEffect(() => {
    if (!answer) {
      return undefined;
    }
    const thinking = answer === 'thinking';
    const timer = setTimeout(
      () => setAnswer(thinking ? 'speaking' : undefined),
      thinking ? 2500 : 5000
    );
    return () => clearTimeout(timer);
  }, [answer]);

  const state = talking ? 'listening' : (answer ?? 'idle');

  return (
    <Stack align="center" gap={40} pt="xl">
      <Orb.Button
        state={state}
        level={talking ? microphone.level : voice}
        labels={{ listening: 'Listening', thinking: 'Thinking' }}
        size="lg"
        aria-label="Talk to the assistant"
        onPressedChange={(pressed, reason) => {
          setTalking(pressed);
          // 'cancel' throws the words away, every other ending sends them.
          setAnswer(pressed || reason === 'cancel' ? undefined : 'thinking');
        }}
      />
      <Text c="dimmed">{words[state]}</Text>
    </Stack>
  );
}

export const assistant: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [{ fileName: 'Demo.tsx', language: 'tsx', code }, voiceFile],
  centered: true,
  defaultExpanded: false,
};
