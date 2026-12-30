# Button & Broom — Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/mikisuika/button-broom-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/mikisuika/button-broom-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete top-down curling game in plain static files (no build step, no network).
Six ends against a Coral AI that searches draws, guards, freezes and take-outs by
simulating candidate shots. You play Teal.

## Play
Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080

- Aim: mouse or Left/Right arrows
- Curl: Q (counter-clockwise) / E (clockwise)
- Weight: hold SPACE (or mouse), release to deliver — the meter names the zones
  GUARD / DRAW / HIT / PEEL
- Sweep: hold SPACE / mouse while your stone slides; sweeping straightens the
  line and carries the stone farther, leaving a bright brush trail
- P pause, M mute, 1/2/3 AI difficulty (Club / League / Elite)

Rules: 8 stones per team per end, alternating; hammer throws last and passes to
the team that did not score (blank end keeps the hammer); hog-line and back-line
removal; only the closest stone's team scores, one point per stone beating the
best rival stone.

## Structure
- `game/src/config.js` — sheet geometry and tuning
- `game/src/physics.js` — friction, curl, collisions, hog rule, scoring, simulation
- `game/src/ai.js` — shot search and position evaluation
- `game/src/render.js` — ice, house, stones, brush trails, scoreboard
- `game/src/audio.js` — synthesised slide / clack / sweep / chime
- `game/src/main.js` — match flow, input, screenshot staging (`?shot=start|play|end`)
- `main.ts` — hands `game/` + `screenshots/` to `/output` with `dossier.json`

MIT licensed. Original name, art and sound; no external assets.
