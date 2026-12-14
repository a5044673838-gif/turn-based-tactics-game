// Tideglass Tactics - shared constants, class tables and the two campaign maps.
// Everything the other modules need to agree on lives here: board geometry,
// screen layout, terrain rules, unit classes and map definitions.

export const COLS = 12;
export const ROWS = 9;

// Screen layout for the fixed 1280x720 stage. The board sits left, the
// command panel right, the turn-order strip across the top.
export const LAYOUT = {
  width: 1280,
  height: 720,
  boardX: 16,
  boardY: 116,
  tile: 62,
  panelX: 776,
  panelW: 488,
  topBarH: 58,
  orderY: 64,
  orderH: 44,
};

export const PALETTE = {
  ink: '#12333a',
  deep: '#0d2b33',
  teal: '#177e89',
  tealDark: '#0f5a63',
  sand: '#f2e3c2',
  sandDark: '#e3cd9c',
  paper: '#fff7e6',
  coral: '#e4572e',
  coralDark: '#b83a1c',
  gold: '#f2b234',
  leaf: '#2e7d5b',
  leafDark: '#1f5c42',
  water: '#2a7fbf',
  waterDark: '#1b5f94',
  moveBlue: 'rgba(46,134,255,0.42)',
  attackRed: 'rgba(228,64,42,0.40)',
  abilityGold: 'rgba(242,178,52,0.45)',
  healGreen: 'rgba(64,190,120,0.45)',
};

// Terrain rules. cost is movement points to enter; cover lowers the chance
// to be hit and soaks damage; high ground raises hit chance and damage.
export const TERRAIN = {
  '.': { name: 'Plains', cost: 1, cover: 0, soak: 0, high: 0, passable: true, blurb: 'Open ground. No bonus.' },
  R: { name: 'Road', cost: 1, cover: 0, soak: 0, high: 0, passable: true, blurb: 'A worn road. Fast and exposed.' },
  '=': { name: 'Bridge', cost: 1, cover: 0, soak: 0, high: 0, passable: true, blurb: 'Planks over the river. A chokepoint.' },
  F: { name: 'Forest', cost: 2, cover: 20, soak: 2, high: 0, passable: true, blurb: 'Cost 2 to enter. -20% to be hit, -2 damage taken.' },
  H: { name: 'Hill', cost: 2, cover: 0, soak: 0, high: 1, passable: true, blurb: 'Cost 2 to enter. +15% hit and +1 damage from here.' },
  '~': { name: 'River', cost: 99, cover: 0, soak: 0, high: 0, passable: false, blurb: 'Deep water. Nobody crosses except by bridge.' },
  S: { name: 'Shrine', cost: 1, cover: 10, soak: 1, high: 0, passable: true, blurb: 'The Tideglass shrine. -10% to be hit, -1 damage taken.' },
};

// Hero classes. range is [min, max] in Manhattan tiles. ability names the
// special move; cd is its cooldown in rounds.
export const HERO_CLASSES = {
  knight: {
    label: 'Knight', glyph: 'K', color: '#177e89', hp: 34, move: 4, range: [1, 1],
    dmg: 9, hit: 90, speed: 5, ability: 'Shield Wall', cd: 3,
    abilityText: 'Shield self and adjacent allies for 3. No target needed.',
    blurb: 'Armoured anchor of the line.',
  },
  archer: {
    label: 'Archer', glyph: 'A', color: '#2e7d5b', hp: 22, move: 4, range: [2, 3],
    dmg: 8, hit: 85, speed: 8, ability: 'Volley', cd: 3,
    abilityText: 'Range 2-4 shot for 6 that splashes neighbours for 3.',
    blurb: 'Longbow. Deadly from the hills, helpless up close.',
  },
  mage: {
    label: 'Mage', glyph: 'M', color: '#7b4fa6', hp: 20, move: 4, range: [1, 2],
    dmg: 10, hit: 80, speed: 6, ability: 'Ember Nova', cd: 3,
    abilityText: 'Range 1-2 blast for 8, splashing neighbours for 4.',
    blurb: 'Glass cannon with a very loud temper.',
  },
  cleric: {
    label: 'Cleric', glyph: 'C', color: '#d99a26', hp: 24, move: 4, range: [1, 2],
    dmg: 5, hit: 85, speed: 7, ability: 'Mend', cd: 2,
    abilityText: 'Heal an ally (or self) for 11 at range 0-2.',
    blurb: 'Keeps everyone standing. Enemies know it, too.',
  },
  lancer: {
    label: 'Lancer', glyph: 'L', color: '#c94f30', hp: 27, move: 6, range: [1, 1],
    dmg: 8, hit: 88, speed: 10, ability: 'Charge', cd: 2,
    abilityText: 'Melee strike for +5 damage after moving at least 3 tiles.',
    blurb: 'Fastest rider on the field. Hits like a gate slamming.',
  },
};

export const ENEMY_CLASSES = {
  brute: {
    label: 'Brute', glyph: 'B', color: '#8c3b2e', hp: 30, move: 3, range: [1, 1],
    dmg: 9, hit: 82, speed: 4, ability: '—', cd: 0,
    blurb: 'Slow, huge, and very committed.',
  },
  stinger: {
    label: 'Stinger', glyph: 'S', color: '#b85c1e', hp: 19, move: 5, range: [1, 1],
    dmg: 7, hit: 90, speed: 9, ability: '—', cd: 0,
    blurb: 'Darts in, stings the wounded, darts out.',
  },
  hexer: {
    label: 'Hexer', glyph: 'X', color: '#5b3a8c', hp: 18, move: 4, range: [1, 2],
    dmg: 8, hit: 84, speed: 6, ability: '—', cd: 0,
    blurb: 'Curses from the second rank.',
  },
  warden: {
    label: 'Warden', glyph: 'W', color: '#6e1423', hp: 52, move: 3, range: [1, 2],
    dmg: 11, hit: 86, speed: 7, ability: 'Tide Slam', cd: 3,
    blurb: 'Keeper of the shrine. Slams everyone beside it.',
  },
};

export const HERO_NAMES = {
  knight: 'Bram',
  archer: 'Sella',
  mage: 'Ivo',
  cleric: 'Mira',
  lancer: 'Tamsin',
};

// Two hand-built maps. Rows are 12 characters of terrain; spawns are [x, y].
export const MAPS = [
  {
    name: 'Map 1 · Tideglass Ford',
    objective: 'Defeat the shrine guard — all 8 enemies, Warden included.',
    rows: [
      '..FF..~~.HH.',
      '.F....~~....',
      '....F.~~.F..',
      '.H....~~....',
      '..R.RR==RR..',
      '....F.~~..F.',
      '.F....~~.H..',
      '...H..~~....',
      '..FF..~~.S..',
    ],
    heroes: { knight: [2, 4], archer: [1, 2], mage: [1, 6], cleric: [0, 4], lancer: [2, 7] },
    enemies: [
      ['brute', 8, 3], ['stinger', 9, 5], ['hexer', 10, 2], ['brute', 9, 7],
      ['stinger', 8, 6], ['hexer', 10, 6], ['stinger', 11, 3], ['warden', 10, 4],
    ],
  },
  {
    name: 'Map 2 · Ember Shrine',
    objective: 'The guard regroups around the shrine. Break them again.',
    rows: [
      '.FF...SS...F',
      '.F..H....H..',
      '....~~..F...',
      '.H..~~....F.',
      '...F==..H...',
      '..F.~~....H.',
      '....~~.F....',
      '.H....~~..F.',
      '..FF....~~..',
    ],
    heroes: { knight: [1, 4], archer: [0, 2], mage: [1, 7], cleric: [0, 5], lancer: [2, 6] },
    enemies: [
      ['brute', 8, 4], ['stinger', 9, 2], ['hexer', 10, 5], ['brute', 7, 7],
      ['stinger', 10, 7], ['hexer', 9, 0], ['stinger', 11, 4], ['warden', 7, 1],
    ],
  },
];

export function tileCenter(x, y) {
  return {
    px: LAYOUT.boardX + x * LAYOUT.tile + LAYOUT.tile / 2,
    py: LAYOUT.boardY + y * LAYOUT.tile + LAYOUT.tile / 2,
  };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
