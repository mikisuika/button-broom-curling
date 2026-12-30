// Sheet geometry and tuning. Logical field 1280x720; sheet runs left (hack) to right (house).
export const FIELD = { width: 1280, height: 720 };
export const SHEET = { x: 56, y: 118, w: 1168, h: 512 };
export const HOUSE = { x: 1032, y: 374, r12: 150, r8: 100, r4: 50, rButton: 17 };
export const HACK = { x: 150, y: 374 };
export const HOG_X = 372;          // delivered stone must cross this line
export const BACK_X = HOUSE.x + HOUSE.r12 + 6;
export const STONE_R = 17;
export const STONES_PER_END = 8;   // per team
export const ENDS = 6;
export const STEP = 1 / 120;
export const FRICTION = 52;        // px/s^2 deceleration on unswept ice
export const SWEEP_FRICTION = 30;  // swept ice is slicker: stone travels farther
export const CURL = 8;            // lateral accel at full spin, grows as stone slows
export const MIN_SPEED = 7;        // below this a stone is at rest
export const TEAMS = [
  { id: 0, name: 'TEAL', color: '#0fb5ae', dark: '#067a76', light: '#8ff0ea' },
  { id: 1, name: 'CORAL', color: '#ff6b57', dark: '#c73e2c', light: '#ffb3a6' },
];
export const FONT = 'system-ui,-apple-system,"Segoe UI",sans-serif';
