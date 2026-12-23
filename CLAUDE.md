# CLAUDE.md

## Project

`@gfazioli/mantine-orb`: `Orb`, an animated sphere with four states that follows a voice, `Orb.Button` and `useAudioLevel`. Built from the `mantine-base-component` template, whose structure, build and tooling it shares.

## Commands

| Command | Purpose |
|---------|---------|
| `yarn build` | Build the npm package via Rollup |
| `yarn dev` | Start the Next.js docs dev server (port 9281) |
| `yarn test` | Full test suite (syncpack + oxfmt + typecheck + lint + jest) |
| `yarn jest` | Run only Jest unit tests |
| `yarn docgen` | Generate component API docs (docgen.json) |
| `yarn docs:build` | Build the Next.js docs site for production |
| `yarn docs:deploy` | Build and deploy docs to GitHub Pages |
| `yarn lint` | Run oxlint + Stylelint |
| `yarn format:write` | Format all files with oxfmt |
| `yarn storybook` | Start Storybook dev server |
| `yarn clean` | Remove build artifacts |
| `rm -rf ./package/dist ./docs/.next ./docs/out ./node_modules ./docs/node_modules ./package/node_modules` | Remove every build folder and install, all git-ignored, once the work is merged (`.desk.json`'s `settle`) |
| `yarn release:patch` | Bump patch version and deploy docs |
| `diny yolo` | AI-assisted commit (stage all, generate message, commit + push); it needs a TTY, so from Claude Code commit with `git commit` + `git push` |

> **Important**: After changing the public API (props, types, exports), always run `yarn clean && yarn build` before `yarn test`, because `yarn docgen` needs the fresh build output.

## Architecture

### Workspace Layout

Yarn workspaces monorepo with two workspaces: `package/` (npm package) and `docs/` (Next.js 16 documentation site).

### Package Source (`package/src/`)

- `states.ts`: what each state looks like, as numbers: palettes, motion, the still poses.
- `shaders.ts`: GLSL ES 1.00, one program for each figure and one for the halo.
- `engine.ts`: `renderer`, the one WebGL context and the one frame loop of the page, and `OrbDrawing`, one orb. It knows nothing of React.
- `audio-level.ts`: `AudioLevelMeter`, from a sound to a level. `use-audio-level.ts` is its hook.
- `Orb.tsx`: renders the markup and hands every render over to its `OrbDrawing`. `colors.ts`, `OrbMediaVariables.tsx` (responsive `size`) and `OrbStatus.tsx` (what a screen reader hears) are its parts.
- `OrbButton.tsx`, with the press in `use-press-to-talk.ts`.

### Build Pipeline

Rollup bundles to dual ESM (`dist/esm/`) and CJS (`dist/cjs/`) with `'use client'` banner. CSS modules are hashed with `hash-css-selector` (prefix `me`). TypeScript declarations via `rollup-plugin-dts`. CSS is split into `styles.css` and `styles.layer.css` (layered version).

### Docs (`docs/`)

- `docs/data.ts` — Package metadata (name, description, repo URL, author)
- `docs/docs.mdx` — Main documentation content
- `docs/demos/` — Interactive demos using `@mantinex/demo`
- `docs/pages/index.tsx` — Assembles Shell, PageHeader, DocsTabs, and the MDX content
- `docs/styles-api/` — Styles API data for the documentation table
- `docs/docgen.json` — Auto-generated from TypeScript types (don't edit manually)

The `next.config.mjs` dynamically sets `basePath` from the repository field in `package/package.json`.

## Traps

- `data-ready`, `data-css` and `data-offscreen` are the engine's: React never renders them.
- Every orb is painted in one shared WebGL canvas and copied to its own 2D one: a context for each orb would stop at about 16 on a page. A canvas is resized only where it is painted, or it would flash empty.
- The engine reads the three colors as `color`, `column-rule-color` and `outline-color` of the canvas: `color-mix` in the stylesheet makes the browser give them back in sRGB, whatever the app wrote.
- A shader writes premultiplied color: `rgb` over `a` on one pixel is a white fringe on a light page.
- A media element can have one `MediaElementAudioSourceNode` in its life, and without `crossorigin` the graph makes it silent. Hence the graph kept for each element, and the element taken only while it plays.
- `level` is read once a frame with `get()`: a state for it would render the page sixty times a second.
- `speed={0}` from the first render is the pose of the state; `speed` that becomes `0` stops where it is.
- `Orb.Button`: Enter, a screen reader and a voice command are a click with no press before it, or one whose `detail` is 0. That is how they are told from a pointer. VoiceOver on iOS and TalkBack send a press as well: `isScreenReaderTap` drops it.
- `Orb.Button` has a `tabindex` because Safari focuses a button on a click only with one, and Escape goes to what has the focus. Never call `focus()` on the press: Safari answers with a blur, which ends it.
- An app may grant `pressed` after the press is over, as with the permission for the microphone: `granted` in `Hold` tells "not yet" from "ended by the app".
- In a demo the microphone is opened in an effect, never in a click: the effect also closes it when the demo leaves the page, and when the permission comes too late.
- React passes the pointer events of a disabled button on, unlike its mouse events.
- `docs/demos`: `_voice.source.ts` is the code tab of `_voice.ts`; a test keeps the two equal.

## Testing

Jest with `jsdom`, `esbuild-jest`, CSS mocked via `identity-obj-proxy`. jsdom has no WebGL: `engine.test.ts` gives the engine a fake one and drives its frames by hand, and `Orb.test.tsx` runs on the CSS drawing. What a shader paints is checked by eye: `yarn storybook`, story *Matrix*.

## Ecosystem

This repo is part of the Mantine Extensions ecosystem. See the workspace (the parent directory) for:
- Development checklist and cross-cutting patterns (compound components, responsive CSS, GitHub sync): the workspace's `.claude/rules/component-development.md`, which loads with this repo's files
- Update packages workflow: the workspace's `fleet-maintenance` skill
- Release process: the workspace's `/release` command
