// Terrain queries: what a tile is, what it costs to enter, and how it
// bends combat for whoever stands on it.

import { COLS, ROWS, TERRAIN } from './config.js';

export function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

export function terrainChar(map, x, y) {
  if (!inBounds(x, y)) return '~';
  return map.rows[y][x];
}

export function terrainAt(map, x, y) {
  return TERRAIN[terrainChar(map, x, y)];
}

export function isPassable(map, x, y) {
  return inBounds(x, y) && terrainAt(map, x, y).passable;
}

export function enterCost(map, x, y) {
  return terrainAt(map, x, y).cost;
}

// Combat modifiers granted by the tile a unit stands on. Attackers want
// high ground; defenders want cover and soak.
export function attackerBonus(map, unit) {
  const t = terrainAt(map, unit.x, unit.y);
  return { hit: t.high ? 15 : 0, dmg: t.high ? 1 : 0, label: t.high ? 'hill +15% / +1' : '' };
}

export function defenderBonus(map, unit) {
  const t = terrainAt(map, unit.x, unit.y);
  const parts = [];
  if (t.cover) parts.push(`cover -${t.cover}%`);
  if (t.soak) parts.push(`soak -${t.soak}`);
  return { cover: t.cover, soak: t.soak, label: parts.join(', ') };
}

export function describeTile(map, x, y) {
  const t = terrainAt(map, x, y);
  return { name: t.name, blurb: t.blurb, cost: t.cost };
}
