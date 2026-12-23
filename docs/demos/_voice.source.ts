// The code tab of _voice.ts: keep the two equal.
export const voiceFile = {
  fileName: 'voice.ts',
  language: 'tsx',
  code: `/** A sentence as syllables in time: a stand-in for a voice, so that no demo needs a microphone. */
export function speak(text: string) {
  const syllables: { at: number; length: number; strength: number }[] = [];
  let time = 0.25;

  const words = text.split(' ').map((word, w) => {
    const at = time;
    const count =
      word
        .toLowerCase()
        .replace(/e\\b/, '')
        .match(/[aeiouy]+/g)?.length ?? 1;
    for (let s = 0; s < count; s += 1) {
      const chance = Math.abs(Math.sin(w * 5.1 + s * 2.3));
      const length = 0.15 + 0.07 * chance;
      syllables.push({ at: time, length, strength: (s ? 0.6 : 0.8) + 0.2 * chance });
      time += length;
    }
    time += /[,.?]$/.test(word) ? 0.34 : 0.05;
    return { word, at };
  });

  return {
    words,
    duration: time + 0.35,
    levelAt: (seconds: number) =>
      Math.max(
        ...syllables.map(({ at, length, strength }) => {
          const x = (seconds - at) / length - 0.3;
          return strength * Math.exp(-((x / (x < 0 ? 0.24 : 0.62)) ** 2));
        })
      ),
  };
}

/** The sentence over and over: anything with a \`get\` is a level. */
function repeat(text: string) {
  const { duration, levelAt } = speak(text);
  return { get: () => levelAt((performance.now() / 1000) % duration) };
}

export const voice = repeat('Three new charts, a faster table, and a dark theme that follows it.');`,
};
