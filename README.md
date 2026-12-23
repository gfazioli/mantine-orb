# Mantine Orb

<img alt="Mantine Orb" src="https://mantine-extensions.vercel.app/images/mantine-orb.jpeg" />

<div align="center">

  [![NPM version](https://img.shields.io/npm/v/%40gfazioli%2Fmantine-orb?style=for-the-badge)](https://www.npmjs.com/package/@gfazioli/mantine-orb)
  [![NPM Downloads](https://img.shields.io/npm/dm/%40gfazioli%2Fmantine-orb?style=for-the-badge)](https://www.npmjs.com/package/@gfazioli/mantine-orb)
  [![NPM Downloads](https://img.shields.io/npm/dy/%40gfazioli%2Fmantine-orb?style=for-the-badge&label=%20&color=f90)](https://www.npmjs.com/package/@gfazioli/mantine-orb)
  ![NPM License](https://img.shields.io/npm/l/%40gfazioli%2Fmantine-orb?style=for-the-badge)

---

[<kbd> <br/> ❤️ If this component has been useful to you or your team, please consider becoming a sponsor <br/> </kbd>](https://github.com/sponsors/gfazioli?o=esc)  

</div>

<div align="center">
  <p><img src="https://raw.githubusercontent.com/gfazioli/gfazioli/master/glancecard/mantine-orb.svg" width="880" alt="mantine-orb at a glance, refreshed daily: commits, releases, stars, issues and pull requests, a year of commit activity, the weekly rhythm, languages, latest commits and releases, contributors" /><br>
  <sub>Made with <a href="https://github.com/gfazioli/glancecard">glancecard</a> · refreshed daily</sub></p>
</div>

## Overview

This component is created on top of the [Mantine](https://mantine.dev/) library.
It requires **Mantine 9.x** and **React 19**.

[Mantine Orb](https://gfazioli.github.io/mantine-orb/) is the face of a voice or AI feature: a sphere of liquid light that is idle, listens, thinks and speaks, follows the voice and takes its colors from your Mantine theme. `Orb.Button` is the same orb as a button to hold and talk, and `useAudioLevel` turns a microphone, a media element or an analyser into the level that moves it.

> [!note]
>
> → [Demo and Documentation](https://gfazioli.github.io/mantine-orb/) → [More Mantine Components](https://mantine-extensions.vercel.app/)

## Features

- 🗣️ **Four states**: `idle`, `listening`, `thinking` and `speaking`, each with its colors, its motion and its signal, and one motion with no cut between them
- 🎙️ **It follows the voice**: `level` takes a number or the level of `useAudioLevel`, for a `MediaStream`, an `<audio>` or `<video>` element or an `AnalyserNode`
- 🪩 **Three figures**: `fluid`, `rings` and `particles`
- 👆 **A button to talk**: `Orb.Button`, to hold or to press once, with the reason of every start and every end
- 🎨 **Your theme**: one to three colors, for every state or state by state, from the theme or any CSS color
- 📐 **Any size**: from 18 pixels in a button to a whole page, with breakpoints written as CSS media queries
- ⚡ **One WebGL context for the whole page**, however many orbs, no dependency, and no React render while the level moves
- 💤 **Nothing off screen**: an orb that nobody sees costs no frame
- 🖼️ **A CSS drawing** from the server, before the first frame, without WebGL and in forced colors
- ♿ **Accessible**: silent by default, `labels` for a screen reader, one still picture for each state with reduced motion
- 🧩 **Styles API** and **TypeScript** support, like every Mantine component

## Video tutorial

[![Add an orb to your voice assistant | Mantine Extensions Tutorial 28](https://i.ytimg.com/vi/UyVJ8I4_5yc/maxresdefault.jpg)](https://www.youtube.com/watch?v=UyVJ8I4_5yc)

**Add an orb to your voice assistant** (2:30): install Orb, put it on the page of a voice assistant that helps people bake bread, give it the state so that a ring, an arc and waves tell what the assistant is doing, make it follow the microphone and then the spoken answer with useAudioLevel, turn it into the button to talk, held or pressed once, throw a question away with Escape, and change its figure and its colors. More in the [Mantine Extensions Tutorials](https://www.youtube.com/playlist?list=PLdYqZHmBU1Bk) playlist.

## Installation

```sh
npm install @gfazioli/mantine-orb
```
or 

```sh
yarn add @gfazioli/mantine-orb
```

After installation import package styles at the root of your application:

```tsx
import '@gfazioli/mantine-orb/styles.css';
```

## Usage

```tsx
import { useEffect, useState } from 'react';
import { Orb, useAudioLevel } from '@gfazioli/mantine-orb';

/** Rejected without a microphone, or without the permission. */
const openMicrophone = async () => navigator.mediaDevices.getUserMedia({ audio: true });

function Demo() {
  const [talking, setTalking] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const { level } = useAudioLevel(stream);

  // Your app opens the microphone, and closes it: the hook only listens.
  useEffect(() => {
    if (!talking) {
      return undefined;
    }
    let active = true;
    const opening = openMicrophone();
    opening.then(
      (opened) => active && setStream(opened),
      () => active && setTalking(false)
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

  return (
    <Orb.Button
      pressed={talking}
      onPressedChange={setTalking}
      level={level}
      size="lg"
      aria-label="Talk"
    />
  );
}
```

## Sponsor

<div align="center">

[<kbd> <br/> ❤️ If this component has been useful to you or your team, please consider becoming a sponsor <br/> </kbd>](https://github.com/sponsors/gfazioli?o=esc)

</div>

Your support helps me:

- Keep the project actively maintained with timely bug fixes and security updates	
- Add new features, improve performance, and refine the developer experience	
- Expand test coverage and documentation for smoother adoption	
- Ensure long‑term sustainability without relying on ad hoc free time	
- Prioritize community requests and roadmap items that matter most

Open source thrives when those who benefit can give back—even a small monthly contribution makes a real difference. Sponsorships help cover maintenance time, infrastructure, and the countless invisible tasks that keep a project healthy.

Your help truly matters.

💚 [Become a sponsor](https://github.com/sponsors/gfazioli?o=esc) today and help me keep this project reliable, up‑to‑date, and growing for everyone.
