// All drawing: pebbled ice sheet from above, house rings, stones with handles,
// brush trails, sweeping broom, aim preview, scoreboard with end / hammer / score.
import { BACK_X, ENDS, FIELD, FONT, HACK, HOG_X, HOUSE, SHEET, STONE_R, STONES_PER_END, TEAMS } from './config.js';
import { distToButton, inHouse } from './physics.js';

// Fixed pebble speckle so the ice looks the same every frame.
const PEBBLES = [];
{ let seed = 1234567; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) PEBBLES.push({ x: SHEET.x + rnd() * SHEET.w, y: SHEET.y + rnd() * SHEET.h, r: 0.8 + rnd() * 1.8, a: 0.05 + rnd() * 0.1 }); }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  resize(); window.addEventListener('resize', resize);
  const toLogical = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    return { x: ((clientX - r.left) * ratio - view.x) / view.scale, y: ((clientY - r.top) * ratio - view.y) / view.scale };
  };

  function text(str, x, y, size, color, align = 'left', weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawSheet() {
    ctx.fillStyle = '#0b1622'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Boards and ice.
    roundRect(SHEET.x - 14, SHEET.y - 14, SHEET.w + 28, SHEET.h + 28, 26);
    ctx.fillStyle = '#17334d'; ctx.fill();
    const grad = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
    grad.addColorStop(0, '#dceef7'); grad.addColorStop(0.55, '#cfe6f2'); grad.addColorStop(1, '#e6f3f9');
    roundRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); ctx.fillStyle = grad; ctx.fill();
    ctx.save(); roundRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); ctx.clip();
    for (const p of PEBBLES) { ctx.fillStyle = `rgba(90,140,175,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    // House rings.
    const ring = (r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.fill(); };
    ring(HOUSE.r12, '#2f6fb4'); ring(HOUSE.r8, '#f4fafd'); ring(HOUSE.r4, '#d64541'); ring(HOUSE.rButton, '#f4fafd');
    // Lines: centre, tee, hog, back, hack.
    ctx.strokeStyle = 'rgba(47,111,180,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(SHEET.x + 8, HOUSE.y); ctx.lineTo(SHEET.x + SHEET.w - 8, HOUSE.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.y + 8); ctx.lineTo(HOUSE.x, SHEET.y + SHEET.h - 8); ctx.stroke();
    ctx.strokeStyle = '#d64541'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(HOG_X, SHEET.y + 6); ctx.lineTo(HOG_X, SHEET.y + SHEET.h - 6); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(BACK_X, SHEET.y + 6); ctx.lineTo(BACK_X, SHEET.y + SHEET.h - 6); ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    roundRect(HACK.x - 26, HOUSE.y - 5, 20, 10, 3); ctx.fill();
    roundRect(HACK.x - 26, HOUSE.y + 22, 20, 10, 3); ctx.fill();
    text('HOG LINE', HOG_X, SHEET.y + 22, 13, '#b23a36', 'center', 700);
    text('HOUSE', HOUSE.x, SHEET.y + 22, 13, '#2f6fb4', 'center', 700);
    ctx.restore();
  }

  function drawTrail(stone) {
    if (stone.trail.length < 2) return;
    for (let i = 1; i < stone.trail.length; i++) {
      const a = stone.trail[i - 1], b = stone.trail[i];
      // Swept ice shines wider and brighter: the visible brush trail.
      ctx.strokeStyle = b.swept ? 'rgba(255,255,255,.5)' : 'rgba(110,165,200,.22)';
      ctx.lineWidth = b.swept ? 14 : 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  function drawStone(s, shotStone) {
    if (s.out) return;
    const team = TEAMS[s.team];
    ctx.fillStyle = 'rgba(30,60,90,.28)';
    ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, STONE_R, STONE_R * 0.88, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R);
    g.addColorStop(0, '#fdfefe'); g.addColorStop(0.65, '#c9d6de'); g.addColorStop(1, '#8fa5b3');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(70,95,115,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = team.color; ctx.beginPath(); ctx.arc(s.x, s.y, 10.5, 0, 7); ctx.fill();
    // Handle, rotated by the stone's spin angle.
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
    ctx.fillStyle = team.dark; roundRect(-9, -3.2, 18, 6.4, 3); ctx.fill();
    ctx.fillStyle = team.light; roundRect(-9, -3.2, 18, 2.4, 1.2); ctx.fill();
    ctx.restore();
    if (shotStone) { // gold halo on the stone currently counting
      ctx.strokeStyle = 'rgba(245,180,40,.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5, 0, 7); ctx.stroke();
    }
  }

  function drawBroom(x, y, angle, t) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    const scrub = Math.sin(t * 42) * 7;
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(10 + scrub * 0.3, 6); ctx.stroke();
    ctx.fillStyle = '#f2b63c'; roundRect(-16 + scrub, 4, 34, 13, 5); ctx.fill();
    ctx.fillStyle = '#d9941e';
    for (let i = 0; i < 6; i++) ctx.fillRect(-14 + scrub + i * 5.5, 15, 3, 7);
    ctx.restore();
  }

  function drawScoreboard(g) {
    roundRect(56, 18, 1168, 82, 16); ctx.fillStyle = 'rgba(13,32,50,.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,190,230,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    text('BUTTON & BROOM', 82, 44, 25, '#eaf6fd', 'left', 800);
    text(`END ${Math.min(g.end, ENDS)} / ${ENDS}`, 82, 76, 16, '#9fc6de', 'left', 700);
    TEAMS.forEach((team, i) => {
      const x = 430 + i * 330;
      ctx.fillStyle = team.color; ctx.beginPath(); ctx.arc(x, 44, 13, 0, 7); ctx.fill();
      text(team.name + (i === 0 ? '  (YOU)' : '  (AI)'), x + 22, 44, 20, '#eaf6fd', 'left', 800);
      text(String(g.score[i]), x + 205, 46, 38, '#ffffff', 'center', 800);
      // Hammer marker: who throws last this end.
      if (g.hammer === i) text('🔨 HAMMER', x + 22, 76, 15, '#f2b63c', 'left', 800);
      // Stones remaining as pips.
      const left = STONES_PER_END - g.thrown[i];
      for (let p = 0; p < STONES_PER_END; p++) {
        ctx.fillStyle = p < left ? team.color : 'rgba(255,255,255,.16)';
        ctx.beginPath(); ctx.arc(x + 152 + p * 15, 76, 5.5, 0, 7); ctx.fill();
      }
    });
    text(g.message || '', 640, 646, 19, '#dceef7', 'center', 700);
  }

  function drawAim(g) {
    if (g.phase !== 'aim' && g.phase !== 'charge') return;
    const pts = g.preview;
    ctx.fillStyle = 'rgba(20,70,110,.75)';
    pts.forEach((p, i) => { if (i % 2 === 0) { ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill(); } });
    if (pts.length) {
      const end = pts[pts.length - 1];
      ctx.strokeStyle = 'rgba(20,70,110,.8)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, 7); ctx.stroke();
    }
    // Weight meter with named zones, so the weight set matches the shot called.
    const x = 120, y = 668, w = 470;
    roundRect(x, y, w, 20, 10); ctx.fillStyle = 'rgba(13,32,50,.9)'; ctx.fill();
    const zones = [[0, 0.28, '#57b6e8', 'GUARD'], [0.28, 0.5, '#37c978', 'DRAW'], [0.5, 0.8, '#f2b63c', 'HIT'], [0.8, 1, '#e5534b', 'PEEL']];
    for (const [a, b, color, label] of zones) {
      ctx.fillStyle = color; ctx.globalAlpha = 0.85;
      ctx.fillRect(x + a * w + 2, y + 3, (b - a) * w - 4, 14); ctx.globalAlpha = 1;
      text(label, x + (a + b) / 2 * w, y + 10, 11, '#0b1622', 'center', 800);
    }
    const px = x + Math.min(1, g.power) * w;
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.moveTo(px, y - 8); ctx.lineTo(px - 7, y - 20); ctx.lineTo(px + 7, y - 20); ctx.closePath(); ctx.fill();
    text(g.spin < 0 ? 'CURL ⟲  (Q / E)' : 'CURL ⟳  (Q / E)', 820, 678, 17, '#dceef7', 'center', 800);
    text('Aim mouse/←→ · hold SPACE weight · release deliver', 1080, 678, 14, '#8fb4cc', 'center', 600);
  }

  function drawPanel(title, lines, prompt) {
    ctx.fillStyle = 'rgba(6,18,30,.62)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(290, 138, 700, 432, 24); ctx.fillStyle = 'rgba(13,36,56,.97)'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,190,230,.5)'; ctx.lineWidth = 2; ctx.stroke();
    text(title, 640, 198, 46, '#ffffff', 'center', 800);
    lines.forEach((line, i) => text(line, 640, 258 + i * 34, 21, '#c8e2f2', 'center', 600));
    text(prompt, 640, 528, 23, '#f2b63c', 'center', 800);
  }

  function draw(g, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1622'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSheet();
    for (const s of g.stones) drawTrail(s);
    drawAim(g);
    const live = g.stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
    const shot = live[0] || null;
    for (const s of g.stones) drawStone(s, s === shot);
    if (g.phase === 'aim' || g.phase === 'charge') drawStone(g.readyStone, false);
    if (g.sweeping && g.activeStone && !g.activeStone.out) {
      const s = g.activeStone, sp = Math.hypot(s.vx, s.vy) || 1;
      drawBroom(s.x + (s.vx / sp) * 44, s.y + (s.vy / sp) * 44, Math.atan2(s.vy, s.vx) + Math.PI / 2, t);
      text('SWEEP!', s.x, s.y - 52, 20, '#0b4a73', 'center', 800);
    }
    drawScoreboard(g);
    if (g.phase === 'title') drawPanel('🥌 BUTTON & BROOM', [
      'Six ends against Coral. Closest stone scores —',
      'every stone beating their best counts one.',
      'Aim with mouse or ← →.  Q / E sets the curl.',
      'Hold SPACE for weight, release to deliver.',
      'While it slides, hold SPACE / mouse to sweep:',
      'sweeping straightens the line and carries it farther.',
      'Last stone of the end is the hammer. Use it well.',
    ], 'Press SPACE or click to play  ·  1/2/3 difficulty');
    else if (g.phase === 'endScore') drawPanel(g.endTitle, g.endLines, 'Press SPACE for the next end');
    else if (g.phase === 'over') drawPanel(g.endTitle, g.endLines, 'Press SPACE to play again');
    else if (g.phase === 'paused') drawPanel('PAUSED', ['The ice will wait.'], 'Press P to resume');
  }
  return { draw, toLogical };
}
