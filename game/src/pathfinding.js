// Grid movement: Dijkstra over terrain costs for the blue move overlay,
// plus Manhattan attack rings. Occupied tiles block both passing and
// stopping, except a unit may always stay where it stands.

import { COLS, ROWS } from './config.js';
import { enterCost, inBounds, isPassable } from './terrain.js';
import { unitAt } from './units.js';

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

const key = (x, y) => `${x},${y}`;

// Returns a Map of "x,y" -> {x, y, cost, prev} for every tile the unit can
// reach this turn, including its own tile at cost 0.
export function reachableTiles(map, units, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || !isPassable(map, nx, ny)) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + enterCost(map, nx, ny);
      if (cost > unit.move) continue;
      const old = best.get(key(nx, ny));
      if (!old || cost < old.cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        best.set(key(nx, ny), node);
        frontier.push(node);
      }
    }
  }
  return best;
}

// Reconstruct the tile-by-tile path to a reachable node, start excluded.
export function pathTo(node) {
  const path = [];
  let cur = node;
  while (cur && cur.prev) {
    path.unshift({ x: cur.x, y: cur.y });
    cur = cur.prev;
  }
  return path;
}

// Every tile inside a Manhattan ring [min, max] around a point. Used for
// the red attack overlay; terrain does not block shots in this game, the
// forest protects by cover instead.
export function ringTiles(cx, cy, min, max) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(cx, cy, x, y);
      if (d >= min && d <= max) tiles.push({ x, y, dist: d });
    }
  }
  return tiles;
}

export function inRange(unit, target, rangeOverride) {
  const [lo, hi] = rangeOverride || unit.range;
  const d = manhattan(unit.x, unit.y, target.x, target.y);
  return d >= lo && d <= hi;
}

// Distance-only search ignoring units, for the enemy AI's sense of how
// far a hero really is once rivers and forests are counted.
export function travelDistance(map, fromX, fromY, toX, toY) {
  if (fromX === toX && fromY === toY) return 0;
  const seen = new Map([[key(fromX, fromY), 0]]);
  const frontier = [{ x: fromX, y: fromY, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || !isPassable(map, nx, ny)) continue;
      const cost = cur.cost + enterCost(map, nx, ny);
      if (nx === toX && ny === toY) return cost;
      if (cost < (seen.get(key(nx, ny)) ?? Infinity)) {
        seen.set(key(nx, ny), cost);
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  return Infinity;
}
