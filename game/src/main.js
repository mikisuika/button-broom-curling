// Game flow: alternating deliveries, hammer order, ends and scoring, AI turns,
// aim/weight/curl input, sweeping, and staged screenshot scenes (?shot=start|play|end).
import { ENDS, HACK, HOUSE, STEP, STONES_PER_END, TEAMS } from './config.js';
import { anyMoving, applyHogRule, makeStone, scoreEnd, simulate, speedOf, stepPhysics } from './physics.js';
import { chooseShot } from './ai.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);
let seed = Number.parseInt(params.get('seed') ?? '', 10);
if (!Number.isInteger(seed)) seed = 20261230;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const g = {
  phase: 'title', stones: [], readyStone: makeStone(0, HACK.x, HACK.y), activeStone: null,
  end: 1, hammer: 1, turn: 0, thrown: [0, 0], score: [0, 0], endScores: [],
  aimAngle: 0, spin: 1, power: 0.36, preview: [], sweeping: false,
  message: '', endTitle: '', endLines: [], difficulty: 2, touched: false, aiTimer: 0,
};
const announce = (m) => { status.textContent = m; };
const powerToSpeed = (p) => 190 + p * 330; // guard weight .. peel weight

function refreshPreview() {
  const shot = { team: 0, x: HACK.x, y: HACK.y, angle: g.aimAngle, speed: powerToSpeed(g.power), spin: g.spin };
  const after = simulate(g.stones, shot);
  const s = after[after.length - 1];
  g.preview = s.trail.length ? s.trail : [{ x: s.x, y: s.y }];
  // simulate() clears trails on clones; rebuild a dotted path from a light re-run:
  g.preview = previewPath(shot);
}
function previewPath(shot) {
  const clones = g.stones.map((s) => ({ ...s, trail: [] }));
  const s = makeStone(0, shot.x, shot.y);
  s.vx = Math.cos(shot.angle) * shot.speed; s.vy = Math.sin(shot.angle) * shot.speed;
  s.spin = shot.spin; s.moving = true; s.delivered = true; clones.push(s);
  const pts = [];
  for (let t = 0; t < 12 && anyMoving(clones); t += 1 / 30) {
    stepPhysics(clones, 1 / 30, false, null);
    if (s.out) break;
    pts.push({ x: s.x, y: s.y });
  }
  return pts;
}

function startMatch() {
  g.score = [0, 0]; g.endScores = []; g.end = 1; g.hammer = random() < 0.5 ? 0 : 1;
  startEnd();
}
function startEnd() {
  g.stones = []; g.thrown = [0, 0];
  g.turn = 1 - g.hammer; // hammer team throws last
  g.message = `${TEAMS[g.hammer].name} has the hammer in end ${g.end}.`;
  beginTurn();
}
function beginTurn() {
  g.activeStone = null; g.sweeping = false; g.touched = false;
  if (g.thrown[0] >= STONES_PER_END && g.thrown[1] >= STONES_PER_END) return finishEnd();
  if (g.turn === 0) {
    g.phase = 'aim'; g.power = 0.36;
    g.readyStone = makeStone(0, HACK.x, HACK.y);
    g.aimAngle = Math.atan2(HOUSE.y - HACK.y, HOUSE.x - HACK.x);
    g.message = g.thrown[0] === STONES_PER_END - 1 && g.hammer === 0
      ? 'Your hammer stone — make it count!' : 'Your stone. Aim, then hold SPACE for weight.';
    refreshPreview();
  } else {
    g.phase = 'aiWait'; g.aiTimer = 0.9;
    g.message = 'Coral is reading the ice…';
  }
  announce(g.message);
}
function deliver(team, angle, speed, spin) {
  const s = makeStone(team, HACK.x, HACK.y);
  s.vx = Math.cos(angle) * speed; s.vy = Math.sin(angle) * speed;
  s.spin = spin; s.moving = true; s.delivered = true;
  g.stones.push(s); g.activeStone = s; g.thrown[team]++;
  g.phase = 'slide'; g.touched = false;
  g.message = team === 0 ? 'Away! Hold SPACE / mouse to sweep.' : 'Coral delivers…';
}
function finishEnd() {
  const { team, points } = scoreEnd(g.stones);
  g.endScores.push({ end: g.end, team, points });
  if (team !== -1) { g.score[team] += points; g.hammer = 1 - team; }
  const board = g.endScores.map((e) => `End ${e.end}: ${e.team === -1 ? 'blank' : `${TEAMS[e.team].name} +${e.points}`}`).join('   ');
  if (g.end >= ENDS) {
    g.phase = 'over';
    const won = g.score[0] > g.score[1], tied = g.score[0] === g.score[1];
    g.endTitle = tied ? '🤝 HONOURS EVEN' : won ? '🏆 TEAL TAKES IT!' : 'CORAL TAKES IT';
    g.endLines = [`Final score — TEAL ${g.score[0]} : ${g.score[1]} CORAL`, board,
      won ? 'Beautiful weight control. The button was yours.' : 'Run it back: guards early, hammer late.'];
    audio.chime(won);
  } else {
    g.phase = 'endScore';
    g.endTitle = team === -1 ? `END ${g.end} — BLANKED` : `END ${g.end} — ${TEAMS[team].name} +${points}`;
    g.endLines = [`Score — TEAL ${g.score[0]} : ${g.score[1]} CORAL`, board,
      `${TEAMS[g.hammer].name} holds the hammer for end ${g.end + 1}.`];
    audio.chime(team === 0);
  }
  announce(g.endTitle);
}

// ---- input -----------------------------------------------------------------
const keys = new Set();
let mouseDown = false, chargeDir = 1;
addEventListener('keydown', (e) => {
  audio.unlock();
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyQ') { g.spin = -1; refreshPreview(); }
  if (e.code === 'KeyE') { g.spin = 1; refreshPreview(); }
  if (e.code === 'KeyM') g.message = audio.toggleMute() ? 'Sound off.' : 'Sound on.';
  if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    g.difficulty = Number(e.code.slice(-1));
    g.message = `AI difficulty ${['', 'Club', 'League', 'Elite'][g.difficulty]}.`;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (g.phase === 'paused') g.phase = g.beforePause;
    else if (['aim', 'slide', 'aiWait'].includes(g.phase)) { g.beforePause = g.phase; g.phase = 'paused'; }
  }
  if (e.code === 'Space') pressAction();
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space' && g.phase === 'charge') {
    deliver(0, g.aimAngle, powerToSpeed(g.power), g.spin);
  }
});
function pressAction() {
  if (g.phase === 'title' || g.phase === 'over') startMatch();
  else if (g.phase === 'endScore') { g.end++; startEnd(); }
  else if (g.phase === 'aim') { g.phase = 'charge'; g.power = 0.08; chargeDir = 1; }
}
canvas.addEventListener('pointermove', (e) => {
  if (g.phase !== 'aim' && g.phase !== 'charge') return;
  const p = renderer.toLogical(e.clientX, e.clientY);
  if (p.x > HACK.x + 60) { g.aimAngle = Math.atan2(p.y - HACK.y, p.x - HACK.x); refreshPreview(); }
});
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock(); mouseDown = true;
  if (g.phase === 'title' || g.phase === 'over' || g.phase === 'endScore') pressAction();
  else if (g.phase === 'aim') {
    const p = renderer.toLogical(e.clientX, e.clientY);
    if (p.x > HACK.x + 60) g.aimAngle = Math.atan2(p.y - HACK.y, p.x - HACK.x);
    g.phase = 'charge'; g.power = 0.08; chargeDir = 1;
  }
});
addEventListener('pointerup', () => {
  if (mouseDown && g.phase === 'charge') deliver(0, g.aimAngle, powerToSpeed(g.power), g.spin);
  mouseDown = false;
});

// ---- loop ------------------------------------------------------------------
let last = performance.now(), accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (g.phase === 'aim' || g.phase === 'charge') {
    const steer = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    if (steer) { g.aimAngle += steer * 0.35 * dt; refreshPreview(); }
    if (keys.has('ArrowUp')) { g.power = Math.min(1, g.power + dt * 0.5); refreshPreview(); }
    if (keys.has('ArrowDown')) { g.power = Math.max(0.02, g.power - dt * 0.5); refreshPreview(); }
  }
  if (g.phase === 'charge') {
    g.power += chargeDir * dt * 0.85;
    if (g.power >= 1) { g.power = 1; chargeDir = -1; }
    if (g.power <= 0.02) { g.power = 0.02; chargeDir = 1; }
    refreshPreview();
  }
  if (g.phase === 'aiWait') {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) {
      const shot = chooseShot(g.stones, 1, g.hammer, g.thrown[0] + g.thrown[1], g.difficulty, random);
      deliver(1, shot.angle, shot.speed, shot.spin);
    }
  }
  if (g.phase === 'slide') {
    g.sweeping = g.activeStone && g.activeStone.team === 0 && (keys.has('Space') || mouseDown);
    accumulator += dt;
    const events = [];
    while (accumulator >= STEP) {
      events.length = 0;
      stepPhysics(g.stones, STEP, g.sweeping, events);
      for (const e of events) {
        if (e.type === 'hit') { g.touched = true; audio.clack(e.power); }
      }
      accumulator -= STEP;
      if (!anyMoving(g.stones)) break;
    }
    if (!anyMoving(g.stones)) {
      const hogged = applyHogRule(g.stones, g.activeStone, g.touched);
      if (hogged) g.message = 'Hogged! It never crossed the hog line — stone removed.';
      g.sweeping = false;
      g.turn = 1 - g.turn;
      setTimeout(beginTurn, hogged ? 1100 : 450);
      g.phase = 'settle';
    }
  }
  const fastest = Math.max(0, ...g.stones.filter((s) => !s.out).map(speedOf));
  audio.update(g.phase === 'slide' ? fastest : 0, g.sweeping);
  renderer.draw(g, now / 1000);
}

// ---- screenshot staging: real positions reached by playing simulated shots ---
function stageShot(name) {
  g.score = [4, 3]; g.end = 5; g.hammer = 0; g.endScores = [];
  const play = (team, tx, ty, extra, spin, sweep) => {
    const dx = tx - HACK.x, dy = ty - HACK.y;
    const shot = { team, x: HACK.x, y: HACK.y, angle: Math.atan2(dy, dx), speed: Math.sqrt(2 * 52 * Math.hypot(dx, dy)) + extra, spin };
    const s = makeStone(team, HACK.x, HACK.y);
    s.vx = Math.cos(shot.angle) * shot.speed; s.vy = Math.sin(shot.angle) * shot.speed;
    s.spin = spin; s.moving = true; s.delivered = true; g.stones.push(s); g.activeStone = s;
    let touched = false; const events = [];
    for (let t = 0; t < 14 && anyMoving(g.stones); t += STEP) {
      events.length = 0;
      stepPhysics(g.stones, STEP, sweep && t > 1.2 && t < 3.4, events);
      if (events.some((e) => e.type === 'hit')) touched = true;
    }
    applyHogRule(g.stones, s, touched);
    g.thrown[team]++;
  };
  if (name === 'start') {
    g.phase = 'title'; g.end = 1; g.score = [0, 0]; g.hammer = 1;
    play(1, HOUSE.x - 250, HOUSE.y - 8, 4, 0.7, false);       // coral guard
    play(0, HOUSE.x - 30, HOUSE.y + 46, 8, 1, true);          // teal draw, swept
    play(1, HOUSE.x + 38, HOUSE.y - 34, 6, -1, false);
    play(0, HOUSE.x - 6, HOUSE.y - 4, 10, -1, true);
    g.message = '';
  } else if (name === 'play') {
    play(1, HOUSE.x - 252, HOUSE.y, 4, 0.7, false);
    play(0, HOUSE.x - 96, HOUSE.y + 70, 6, 1, true);
    play(1, HOUSE.x + 20, HOUSE.y - 28, 8, -1, false);
    play(0, HOUSE.x - 20, HOUSE.y - 52, 6, -1, true);
    play(1, HOUSE.x + 58, HOUSE.y + 52, 6, 1, false);
    play(0, HOUSE.x - 118, HOUSE.y - 78, 5, -1, true);
    // Teal to play, mid-aim with preview and weight meter.
    g.phase = 'aim'; g.turn = 0; g.power = 0.37; g.spin = 1;
    g.readyStone = makeStone(0, HACK.x, HACK.y);
    g.aimAngle = Math.atan2(HOUSE.y - 14 - HACK.y, HOUSE.x - HACK.x);
    g.message = 'Your stone — draw around the guard to the button.';
    refreshPreview();
  } else { // end: full house, end scored
    play(1, HOUSE.x - 248, HOUSE.y + 6, 4, 0.7, false);
    play(0, HOUSE.x - 70, HOUSE.y + 58, 6, 1, true);
    play(1, HOUSE.x + 30, HOUSE.y - 40, 6, -1, false);
    play(0, HOUSE.x - 14, HOUSE.y - 10, 8, -1, true);
    play(1, HOUSE.x + 66, HOUSE.y + 30, 6, 1, false);
    play(0, HOUSE.x - 44, HOUSE.y - 64, 6, 1, true);
    play(1, HOUSE.x - 14, HOUSE.y - 10, 135, 0.55, false);
    play(0, HOUSE.x + 4, HOUSE.y + 8, 9, 1, true);
    g.thrown = [8, 8]; g.end = 6; g.score = [6, 4];
    g.endScores = [{ end: 5, team: 0, points: 2 }];
    finishEnd();
  }
  let painted = 0;
  const paint = () => { renderer.draw(g, 2.5); if (++painted < 2) requestAnimationFrame(paint); else window.__shotReady = true; };
  requestAnimationFrame(paint);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else { announce('Button and Broom. Press Space or click to play.'); requestAnimationFrame(frame); }
