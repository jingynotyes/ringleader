# Ringleader

You ride a unicycle that can't stop, trailing a ribbon. Cross your own ribbon to close a ring, and everything inside is scored like a poker hand.

**Play it:** https://jingynotyes.github.io/ringleader/

To run it locally:

```bash
npm install
npm run dev
```

`npm run build` makes a production build in `dist/` (check it with `npm run preview`). `npx vite build --mode single` makes one self-contained HTML file in `dist-single/`.

## Controls

| | |
|---|---|
| Steer | Mouse, WASD / arrows, touch drag, or gamepad stick |
| Dash (invulnerable) | Space, click, second finger, or gamepad A |
| Pause | Escape |

Keys can be rebound in settings.

## Code map

- `src/content.ts`: hands, critters, props, characters, events, palette. Start here to tweak the game.
- `src/engine/sim.ts`: the whole game simulation. No DOM, so it runs headless.
- `src/engine/engine.ts`: loop, camera, drawing order, phases. `fx.ts` is particles, `input.ts` is controls.
- `src/engine/bot.ts`: plays the show behind the menu, the balance test and the stress test (`stress.ts`).
- `src/art/`: every critter, character, icon and the big top, drawn in canvas code.
- `src/audio/`: synthesised sound effects and generative circus music.
- `src/meta/`: save data, feats, unlocks, daily show.
- `src/ui/`: React menus, HUD and end screens.

`npm run balance -- 40 barnaby` has the bot play 40 headless runs and prints how far it got.

`npm run builds -- 60` has the bot draft and ride each kind of build (specialist, variety, daredevil, small rings) through the same 60 shows, to compare them. Tweak a prop, run it again, and see what moved.

## Checks

`npm test` runs the regression tests and one headless show for every character, prop, mutator, boss and event. `npm run stress -- 200` plays 200 random shows and names any that break; the same number always gives the same show. Both run on every pull request.
