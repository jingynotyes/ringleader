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
| Restart the run | R, or Restart in the pause menu |

Keys can be rebound in settings.

## Worlds

"Worlds" on the title screen has three more places to ride. Each is five nights long and asks for something other than points:

- **The Night Ferry**: ring exactly who the ferry asks for. Two orders are open at a time.
- **Thin Ice**: ride past ducklings to lead them home across ice that slides. One bump scatters the line.
- **The Dark Garden**: ring the lamps to light them, and keep them lit until all of them are.

Finishing one wins a hat. Tickets, outfits and held items carry over, but world scores are kept apart from the Big Top's records.

## Playing with friends

"Play with friends" on the title screen starts a party for up to four riders. Send the link or the five-letter code. The player who started it picks the world and runs the show on their computer, so they need to keep the game open. The others ride themselves and are told what happens.

Browsers connect to each other directly over WebRTC. [PeerJS](https://peerjs.com)'s free public server introduces them, and no game data goes through it. To test without it, run `npx peerjs --port 9000` and start the game with `VITE_BROKER=localhost:9000 npm run dev`.

Everyone brings their own outfit and held item, and picks their own props. A crew's score earns everyone the tickets, but does not count as a personal record or feat.

## Leaderboard

One board for each daily show and one for the best ordinary shows ever. To be on it, players create an account with a username and password; no email is asked for. An account works on any device, but it only holds leaderboard scores, not tickets or unlocks. "Delete account" removes it and its scores. Crew shows and worlds do not count. Scores played offline are sent later.

The server refuses vulgar usernames and slurs, including ones disguised with numbers, gaps, repeated, swapped or reversed letters (`server/filter.ts`, words in `server/blocked.ts`). It is strict, but no filter is perfect, so players can report a name with the flag beside it. In the D1 console:

```sql
SELECT name, times, datetime(last / 1000, 'unixepoch') FROM reports ORDER BY times DESC;  -- what was reported
INSERT INTO banned (handle) VALUES ('thename');  -- block it: small letters, no underscores
DELETE FROM reports WHERE handle = 'thename';    -- dealt with
```

Blocking a name hides that account and its scores, stops it from posting or renaming, and keeps anyone else from taking the name.

The scores live in a Cloudflare Worker with a D1 database, both in `server/`. The game finds it at the address in `src/meta/board.ts`; with no address there, the leaderboard is hidden. The server checks that scores are well formed and limits how fast they arrive, but the game runs in the player's browser, so someone determined can still send a made-up score. To remove one, delete its row from `scores` in the D1 console.

To run it all locally, from `server/`:

```bash
npx wrangler d1 execute ringleader-board --local --file schema.sql
npx wrangler dev --local --port 8787
VITE_BOARD=http://localhost:8787 npm run dev   # in another terminal
```

`npx wrangler deploy` puts a changed server online.

## iPhone app

`ios/` is an Xcode project made with [Capacitor](https://capacitorjs.com). It carries a copy of the game inside the app, so it opens without a connection. It needs a Mac with [Xcode 27](https://developer.apple.com/xcode/) and [Node 24](https://nodejs.org) or later.

```bash
npm install
npm run app        # builds the game and copies it into the app
npx cap open ios   # opens Xcode
```

In Xcode, choose the App target, then Signing & Capabilities, and pick your team. Then choose your iPhone at the top and press Run. Run `npm run app` again after every change to the game: the app does not update itself from the website.

To send it to Apple, choose "Any iOS Device" at the top, then Product > Archive, then Distribute App. Raise the build number (`CURRENT_PROJECT_VERSION`) for each upload.

`src/platform.ts` holds what differs between the app and the website. The privacy policy is `public/privacy.html`; keep it true when the game starts sending or storing anything new.

## Code map

- `src/content.ts`: hands, critters, props, held items, crate odds, characters, events, palette. Start here to tweak the game.
- `src/engine/sim.ts`: the whole game simulation. No DOM, so it runs headless.
- `src/engine/errand.ts`: the jobs in each world (orders, ducklings, lamps). In the code a world is a `place`, because `world` was already the name for a party.
- `src/engine/engine.ts`: loop, camera, drawing order, phases. `fx.ts` is particles, `input.ts` is controls.
- `src/engine/bot.ts`: plays the show behind the menu, the balance test and the stress test (`stress.ts`).
- `src/engine/wire.ts`: what the host and guests of a party send each other, and the guest's copy of the show.
- `src/net/party.ts`: opening, joining and leaving parties.
- `src/art/`: every critter, character, icon and the big top, drawn in canvas code. `places.ts` has the scenery of the other worlds. `looks.ts` has the hats, coats and wheels sold in the dressing room.
- `src/audio/`: synthesised sound effects and generative circus music.
- `src/meta/`: save data, crates (`crate.ts`), feats, unlocks, daily show, score sharing.
- `server/`: the leaderboard's score server.
- `src/ui/`: React menus, HUD and end screens.
- `tools/share-art/`: draws the link preview and app icons in `public/` from the game's art. Run `npm run dev` and open `/tools/share-art/` to redo them.

`npm run balance -- 40 barnaby` has the bot play 40 headless runs and prints how far it got. Add `harbour`, `lake` or `garden` to play in that world.

`npm run builds -- 60` has the bot draft and ride each kind of build (specialist, variety, daredevil, small rings) through the same 60 shows, to compare them. Tweak a prop, run it again, and see what moved.

## Checks

`npm test` runs the regression tests and one headless show for every character, prop, held item, mutator, boss, event and world. `npm run stress -- 200` plays 200 random shows and names any that break; the same number always gives the same show. Both run on every pull request.
