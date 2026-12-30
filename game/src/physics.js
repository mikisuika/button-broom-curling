// Stone physics: sliding friction, curl from rotation, elastic stone-stone collisions.
// Pure functions over plain stone objects so the AI can simulate candidate shots on clones.
import { BACK_X, CURL, FRICTION, HOG_X, HOUSE, MIN_SPEED, SHEET, STONE_R, SWEEP_FRICTION } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false, delivered: false, trail: [] };
}
export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const distToButton = (s) => Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
export const inHouse = (s) => !s.out && distToButton(s) <= HOUSE.r12 + STONE_R;

/** Advance all stones one step. `sweeping` polishes the ice ahead of the delivered stone. */
export function stepPhysics(stones, dt, sweeping, events) {
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const sp = speedOf(s);
    if (sp < MIN_SPEED) { s.vx = s.vy = 0; s.moving = false; continue; }
    const swept = sweeping && s.delivered && s === stones[stones.length - 1];
    // Curl: rotation bites harder as the stone slows, so the bend comes late in the slide.
    const curlAccel = s.spin * CURL * (swept ? 0.45 : 1) * Math.min(1.6, 190 / Math.max(sp, 60));
    const px = -s.vy / sp, py = s.vx / sp; // left-hand perpendicular of travel
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    const decel = swept ? SWEEP_FRICTION : FRICTION;
    const ns = Math.max(0, sp - decel * dt);
    s.vx *= ns / sp; s.vy *= ns / sp;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.7;
    if (s.trail.length === 0 || Math.hypot(s.x - s.trail[s.trail.length - 1].x, s.y - s.trail[s.trail.length - 1].y) > 14) {
      s.trail.push({ x: s.x, y: s.y, swept });
      if (s.trail.length > 90) s.trail.shift();
    }
    // Side lines and back line remove a stone; the near end just stops it.
    if (s.y < SHEET.y + STONE_R * 0.4 || s.y > SHEET.y + SHEET.h - STONE_R * 0.4 || s.x > BACK_X + STONE_R) {
      s.out = true; s.moving = false; s.vx = s.vy = 0;
      if (events) events.push({ type: 'out', stone: s });
    }
  }
  // Equal-mass elastic collisions: exchange the velocity component along the line of centres.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i]; if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j]; if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const restitution = 0.92;
      const impulse = rel * (1 + restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the striker's rotation.
      b.spin += a.spin * 0.25; a.spin *= 0.7;
      a.moving = speedOf(a) >= MIN_SPEED; b.moving = speedOf(b) >= MIN_SPEED;
      if (events) events.push({ type: 'hit', power: rel, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export const anyMoving = (stones) => stones.some((s) => !s.out && s.moving);

/** Hog-line rule, simplified: a delivered stone that stops short of the hog line is removed,
 *  unless it has struck another stone (then everything it touched stays live). */
export function applyHogRule(stones, delivered, touched) {
  if (!delivered || delivered.out || touched) return false;
  if (delivered.x < HOG_X) { delivered.out = true; return true; }
  return false;
}

/** Score an end: only the team with the closest stone scores, one per stone beating the best rival. */
export function scoreEnd(stones) {
  const live = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0 };
  const team = live[0].team;
  let points = 0;
  for (const s of live) { if (s.team !== team) break; points++; }
  return { team, points };
}

/** Simulate a shot on clones; returns final stones. Used by AI search and the aim preview. */
export function simulate(stones, shot, maxSeconds = 14) {
  const clones = stones.map((s) => ({ ...s, trail: [] }));
  const s = makeStone(shot.team, shot.x, shot.y);
  s.vx = Math.cos(shot.angle) * shot.speed;
  s.vy = Math.sin(shot.angle) * shot.speed;
  s.spin = shot.spin; s.moving = true; s.delivered = true;
  clones.push(s);
  const events = [];
  let touched = false;
  for (let t = 0; t < maxSeconds; t += 1 / 60) {
    events.length = 0;
    stepPhysics(clones, 1 / 60, false, events);
    if (events.some((e) => e.type === 'hit')) touched = true;
    if (!anyMoving(clones)) break;
  }
  applyHogRule(clones, s, touched);
  return clones;
}
