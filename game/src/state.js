// Game state: one object the renderer reads and main.js mutates.
// createGame builds a fresh map; the shot setups stage exact boards for
// the four screenshots so they render identically on every load.

import { MAPS } from './config.js';
import { makeRng } from './combat.js';
import { buildArmies, living } from './units.js';

export function createGame(mapIndex = 0, seed = 20261214) {
  const map = MAPS[mapIndex];
  const units = buildArmies(map, mapIndex);
  return {
    mapIndex,
    map,
    units,
    round: 1,
    phase: 'player', // 'player' | 'enemy' | 'over'
    selectedId: null,
    mode: 'move', // 'move' | 'attack' | 'ability'
    pendingTargetId: null,
    preMove: null, // {x, y} before the selected hero moved, for undo
    cursor: { x: 2, y: 4 },
    hover: null,
    log: [
      `${map.name} — ${map.objective}`,
      'Select a hero: blue tiles are movement, red tiles are attack range.',
    ],
    floaters: [],
    anim: null,
    screen: 'title', // 'title' | 'play' | 'help' | 'victory' | 'defeat'
    heroesLost: 0,
    enemiesDown: 0,
    rng: makeRng(seed),
    enemyQueue: [],
    message: '',
  };
}

export function selected(state) {
  return state.units.find((u) => u.id === state.selectedId && u.alive) || null;
}

export function byName(state, name) {
  return state.units.find((u) => u.name === name);
}

export function addLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function checkEnd(state) {
  const heroes = living(state.units, 'hero').length;
  const enemies = living(state.units, 'enemy').length;
  if (enemies === 0) return 'victory';
  if (heroes === 0) return 'defeat';
  return null;
}

export function starsFor(state) {
  let stars = 1;
  if (state.heroesLost === 0) stars++;
  if (state.round <= 7) stars++;
  return stars;
}

function place(state, name, x, y, hp) {
  const u = byName(state, name);
  if (!u) return null;
  u.x = x;
  u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function fell(state, name) {
  const u = byName(state, name);
  if (u) {
    u.hp = 0;
    u.alive = false;
    if (u.side === 'enemy') state.enemiesDown++;
    else state.heroesLost++;
  }
}

// ?shot=1 — the opening board: Knight selected, blue move overlay across
// the west bank, both armies and the turn order on show.
export function setupShot1(state) {
  state.screen = 'play';
  const knight = byName(state, 'Bram');
  state.selectedId = knight.id;
  state.mode = 'move';
  state.cursor = { x: knight.x, y: knight.y };
  state.hover = { x: 4, y: 4 };
  state.log = [
    'Map 1 · Tideglass Ford — defeat all 8 of the shrine guard.',
    'Bram the Knight is selected. Blue tiles: move 4.',
    'Cross at the bridge, or wade the long way through the trees.',
  ];
}

// ?shot=2 — mid-battle at the bridge: Archer has moved, red attack ring
// up, damage preview open against a Hexer, log full of consequences.
export function setupShot2(state) {
  state.screen = 'play';
  state.round = 3;
  place(state, 'Bram', 5, 4, 26);
  place(state, 'Sella', 6, 4, 22);
  place(state, 'Ivo', 4, 5, 15);
  place(state, 'Mira', 4, 3, 24);
  place(state, 'Tamsin', 7, 4, 19);
  place(state, 'Brute 1', 8, 4, 17);
  place(state, 'Stinger 1', 8, 5, 12);
  place(state, 'Hexer 1', 9, 4, 18);
  place(state, 'Brute 2', 9, 7, 30);
  place(state, 'Stinger 2', 8, 6, 19);
  place(state, 'Hexer 2', 10, 6, 11);
  place(state, 'Stinger 3', 11, 3, 19);
  place(state, 'The Warden', 10, 4, 52);
  byName(state, 'Bram').acted = true;
  byName(state, 'Tamsin').acted = true;
  const sella = byName(state, 'Sella');
  sella.movedTiles = 3;
  state.selectedId = sella.id;
  state.mode = 'attack';
  state.pendingTargetId = byName(state, 'Hexer 1').id;
  state.cursor = { x: 9, y: 4 };
  state.hover = { x: 9, y: 4 };
  state.log = [
    'Round 3 — the bridge is ours, the far bank is not.',
    'Bram hits Brute 1 for 9. Counterattack for 6.',
    'Tamsin charges Stinger 1 for 11!',
    'Hexer 2 curses Ivo for 5. Mira, you are up soon.',
    'Sella draws on Hexer 1 — check the preview, then confirm.',
  ];
}

// ?shot=3 — the Warden's turn: enemy phase, boss selected with its red
// range ring around the shrine, heroes battered but closing in.
export function setupShot3(state) {
  state.screen = 'play';
  state.round = 6;
  state.phase = 'enemy';
  place(state, 'Bram', 8, 7, 14);
  place(state, 'Sella', 8, 3, 9);
  place(state, 'Ivo', 8, 6, 12);
  place(state, 'Mira', 7, 5, 16);
  place(state, 'Tamsin', 9, 7, 11);
  fell(state, 'Brute 1');
  fell(state, 'Stinger 1');
  fell(state, 'Hexer 1');
  place(state, 'Brute 2', 10, 7, 13);
  fell(state, 'Stinger 2');
  place(state, 'Hexer 2', 11, 5, 8);
  fell(state, 'Stinger 3');
  const warden = place(state, 'The Warden', 9, 8, 21);
  for (const u of state.units) if (u.side === 'hero') u.acted = true;
  state.selectedId = warden.id;
  state.mode = 'attack';
  state.cursor = { x: 9, y: 8 };
  state.hover = { x: 9, y: 8 };
  state.log = [
    'Round 6 — five of the guard are down. The Warden remains.',
    'Sella volleys Hexer 2 for 6, splash catches Brute 2.',
    'Ivo\'s Ember Nova cracks the Warden for 8!',
    'Enemy phase: the Warden turns toward the shrine…',
    'Tide Slam is ready. Do not stand shoulder to shoulder.',
  ];
}

// ?shot=4 — victory over the cleared board, stars and the road onward.
export function setupShot4(state) {
  state.screen = 'victory';
  state.phase = 'over';
  state.round = 7;
  place(state, 'Bram', 8, 7, 18);
  place(state, 'Sella', 7, 6, 22);
  place(state, 'Ivo', 8, 5, 12);
  place(state, 'Mira', 7, 8, 20);
  place(state, 'Tamsin', 9, 8, 15);
  for (const u of state.units) if (u.side === 'enemy') fell(state, u.name);
  state.selectedId = byName(state, 'Bram').id;
  state.cursor = { x: 9, y: 8 };
  state.log = [
    'Round 7 — Tamsin\'s charge ends the Warden at the shrine.',
    'The ford is quiet. The tide-glass hums again.',
    'All five heroes still standing.',
  ];
}

export const SHOT_SETUPS = { 1: setupShot1, 2: setupShot2, 3: setupShot3, 4: setupShot4 };
