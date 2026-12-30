// Coral AI: searches draw, guard and take-out candidates by simulating each on stone clones,
// then plays the shot whose resulting position it rates best. Difficulty adds aim error.
import { HACK, HOUSE, STONES_PER_END } from './config.js';
import { distToButton, inHouse, scoreEnd, simulate } from './physics.js';

/** Rate a position from `team`'s view: house control, shot stone, guards, hammer context. */
export function evaluate(stones, team, hammer) {
  const mine = stones.filter((s) => !s.out && s.team === team);
  const theirs = stones.filter((s) => !s.out && s.team !== team);
  const { team: scorer, points } = scoreEnd(stones);
  let v = 0;
  if (scorer === team) v += 2.2 * points;
  else if (scorer !== -1) v -= 2.2 * points;
  const bestMine = Math.min(999, ...mine.filter(inHouse).map(distToButton));
  const bestTheirs = Math.min(999, ...theirs.filter(inHouse).map(distToButton));
  if (bestMine < 999) v += (170 - bestMine) / 90;
  if (bestTheirs < 999) v -= (170 - bestTheirs) / 90;
  // Guards in front of the house protect a lead; with hammer, a blank is acceptable.
  for (const s of mine) if (s.x > HOUSE.x - 330 && s.x < HOUSE.x - 150 && Math.abs(s.y - HOUSE.y) < 90) v += 0.35;
  for (const s of theirs) if (s.x > HOUSE.x - 330 && s.x < HOUSE.x - 150 && Math.abs(s.y - HOUSE.y) < 90) v -= 0.3;
  if (scorer === -1 && hammer === team) v += 0.5;
  return v;
}

const speedForDistance = (d) => Math.sqrt(2 * 52 * d); // v^2 = 2 a d with sheet friction

/** Pick a shot {angle, speed, spin} for `team`. `thrown` stones already played this end. */
export function chooseShot(stones, team, hammer, thrown, difficulty, random) {
  const candidates = [];
  const add = (tx, ty, extraSpeed, spin) => {
    const dx = tx - HACK.x, dy = ty - HACK.y;
    candidates.push({
      team, x: HACK.x, y: HACK.y,
      angle: Math.atan2(dy, dx) - spin * 58 / Math.hypot(dx, dy), // aim off for the curl
      speed: speedForDistance(Math.hypot(dx, dy)) + extraSpeed,
      spin,
    });
  };
  // Draws to spots around the button, both curls.
  for (const [ox, oy] of [[0, 0], [-46, 0], [30, -42], [30, 42], [-80, -55], [-80, 55], [62, 0]]) {
    for (const spin of [-1, 1]) add(HOUSE.x + ox, HOUSE.y + oy, 6, spin);
  }
  // Guards on the centre line in front of the house.
  for (const gx of [HOUSE.x - 235, HOUSE.x - 285]) for (const spin of [-0.7, 0.7]) add(gx, HOUSE.y, 4, spin);
  // Take-outs and freezes on every rival stone in or near the house.
  for (const s of stones) {
    if (s.out || s.team === team || s.x < HOUSE.x - 220) continue;
    for (const spin of [-0.55, 0.55]) {
      add(s.x, s.y, 118, spin);   // firm take-out weight
      add(s.x, s.y, 58, spin);    // hit-and-roll weight
      add(s.x - 38, s.y, 2, spin); // freeze in front
    }
  }
  // Late with hammer and already scoring: peel guards / keep it clean.
  let best = null, bestValue = -Infinity;
  for (const shot of candidates) {
    const after = simulate(stones, shot);
    let v = evaluate(after, team, hammer);
    // Prefer not to waste the last stone of the end on a low-percentage bomb.
    if (thrown >= STONES_PER_END * 2 - 1) v -= Math.max(0, shot.speed - 430) / 900;
    v += random() * 0.04;
    if (v > bestValue) { bestValue = v; best = shot; }
  }
  // Human error by difficulty: 1 club, 2 league, 3 elite.
  const err = [0, 0.011, 0.006, 0.0028][difficulty] || 0.006;
  best.angle += (random() * 2 - 1) * err;
  best.speed *= 1 + (random() * 2 - 1) * err * 1.5;
  return best;
}
