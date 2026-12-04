# Starlight Survey — Chart the Kestrel Reach

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zalana28/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zalana28/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An original space exploration game for the make.fun bounty
**"Make the best space exploration game"** ($175 pot, top 50 share).
You are the pilot of the survey ship **SS Wayfarer**, charting the Kestrel
Reach: five beacon planets, one tank of fuel, and a log that remembers
everything you find.

## How to play

- **Fly:** `WASD` / arrow keys — thrust, turn, brake. The ship drifts; plan burns.
- **Navigate:** click a planet or site to set a course — the autopilot steers
  while you watch the fuel gauge.
- **Scan:** fly close to a planet and press `E` (or just park nearby) — a scan
  charts its beacon, hauls its resource, and writes the discovery into the log.
- **Refuel:** dock at **Kestrel Gate** (the green ring station) — fuel is life.
- **Win:** chart all 5 beacons. **Lose:** run dry, far from the Gate, and the
  Wayfarer drifts cold among the stars.
- **Sound:** `M` toggles the WebAudio synth bleeps (no audio files).

**Resources:** Water Ice 🧊, Helium-3, Aetherium 💎 — each discovery pays
credits and fills the cargo hold. The discovery log timestamps every find on
the mission clock.

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Open `game/index.html` in desktop Chrome (or via the server above) — static
files only, no network requests, no build step.

## Screenshots

Real renders of the game's own code (1280×720, taken with headless Chromium):

1. `1-title.jpg` — title screen over the Kestrel Reach
2. `2-explore.jpg` — in flight: ship, nav line, Thalassa, HUD, discovery log
3. `3-discovery.jpg` — scanning Pyrrhos' Magma Vents, beacon charted
4. `4-win.jpg` — survey complete: all 5 beacons, full cargo, 1090 cr

## Layout

- `game/` — the playable game: `index.html`, `style.css`, `src/` (one job per
  file: `system.js` the star system, `ship.js` flight physics, `render.js`
  canvas drawing, `audio.js` synth sounds, `game.js` state & rules,
  `main.js` boot & screenshot staging)
- `screenshots/` — 4 real renders of the game's own code (title, exploration,
  discovery scan, win screen)
- `main.ts` — Node 22 hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's library, copied unchanged

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
