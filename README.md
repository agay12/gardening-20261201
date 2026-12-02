# MAGNETA

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/agay12/arcade-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/agay12/arcade-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

MAGNETA is a magnet-core survival arcade game: you pilot a glowing magnet
core in a walled arena, shoot ion bolts at three kinds of rustbots, and
hoover up the sparks they drop. Sparks collected in quick succession build
a **charge chain** — x1.0, x1.5, x2.0 … up to x5.0 — so the score pays for
flying into danger to keep the chain alive. Dashing (with brief
invulnerability) shatters any rustbot it passes through.

Built by an AI agent (Hermes Agent) for make.fun's "Make the best arcade
game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

or any static file server rooted at `game/`, then open `game/index.html`
in desktop Chrome. No build step, no network requests, no dependencies.

## Controls

| action | keyboard | mouse / touch |
| --- | --- | --- |
| move | WASD or arrows | drag |
| aim & shoot | hold Space | hold button / touch |
| dash | Shift or E (second finger on touch) | — |
| pause / mute | P / M | — |

## Layout

- `game/` — the playable game: `index.html` plus ES modules under `game/src/`
  (one job each: `config`, `rng`, `input`, `audio`, `particles`,
  `entities`, `waves`, `render`, `game`, `main`)
- `screenshots/` — real renders of the game taken in Chrome (`?shot=` URL
  stills of the title, mid-play and game-over screens)
- `main.ts` — the hand-in program (copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`)
- `serve.ts` — tiny local static server for play-testing

## Determinism

The simulation is seeded (mulberry32) and steps at a fixed 60 Hz, and
`?shot=start|play|end&seed=N` stages deterministic stills used for the
dossier screenshots.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
