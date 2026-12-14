// Enemy brain. Each enemy scores every (destination, target) pair it can
// reach this turn and takes the best: kills first, then damage into the
// wounded and the healer, with a nudge toward cover and high ground.
// With nothing in range it advances on the nearest hero by real travel
// distance, so the river and bridge shape the fight.

import { previewAttack } from './combat.js';
import { inRange, manhattan, reachableTiles, travelDistance } from './pathfinding.js';
import { terrainAt } from './terrain.js';
import { living } from './units.js';

function targetValue(enemy, hero, preview) {
  let score = preview.damage * (preview.hitChance / 100) * 10;
  if (preview.kills) score += 120;
  if (hero.cls === 'cleric') score += 26; // stop the healing first
  if (hero.cls === 'mage' || hero.cls === 'archer') score += 10;
  score += (1 - hero.hp / hero.maxHp) * 22; // finish the wounded
  if (preview.counter) score -= preview.counter.damage * (preview.counter.hitChance / 100) * 4;
  return score;
}

function tileValue(map, x, y) {
  const t = terrainAt(map, x, y);
  return t.cover * 0.35 + t.soak * 3 + (t.high ? 7 : 0);
}

// Returns { moveTo: {x,y}|null, target: unit|null, slam: boolean }.
export function planEnemyAction(map, units, enemy) {
  const heroes = living(units, 'hero');
  if (!heroes.length) return { moveTo: null, target: null, slam: false };
  const reach = reachableTiles(map, units, enemy);
  const origin = { x: enemy.x, y: enemy.y };

  // The Warden slams when it can catch two heroes beside it at once.
  if (enemy.cls === 'warden' && enemy.cooldown === 0) {
    let bestSlam = null;
    for (const node of reach.values()) {
      const caught = heroes.filter((h) => manhattan(node.x, node.y, h.x, h.y) === 1);
      if (caught.length >= 2) {
        const score = caught.reduce((sum, h) => sum + (h.hp <= 9 ? 60 : 20), 0);
        if (!bestSlam || score > bestSlam.score) bestSlam = { node, score };
      }
    }
    if (bestSlam) {
      return {
        moveTo: bestSlam.node.x === origin.x && bestSlam.node.y === origin.y ? null : bestSlam.node,
        target: null,
        slam: true,
      };
    }
  }

  let best = null;
  for (const node of reach.values()) {
    const ghost = { ...enemy, x: node.x, y: node.y };
    for (const hero of heroes) {
      if (!inRange(ghost, hero)) continue;
      const preview = previewAttack(map, ghost, hero);
      const score = targetValue(enemy, hero, preview) + tileValue(map, node.x, node.y) - node.cost * 0.4;
      if (!best || score > best.score) best = { node, hero, score };
    }
  }
  if (best) {
    return {
      moveTo: best.node.x === origin.x && best.node.y === origin.y ? null : best.node,
      target: best.hero,
      slam: false,
    };
  }

  // Nothing to hit: close the distance to the nearest hero, preferring
  // tiles that end in cover or on a hill.
  let advance = null;
  for (const node of reach.values()) {
    let nearest = Infinity;
    for (const hero of heroes) {
      nearest = Math.min(nearest, travelDistance(map, node.x, node.y, hero.x, hero.y));
    }
    const score = -nearest * 10 + tileValue(map, node.x, node.y);
    if (!advance || score > advance.score) advance = { node, score };
  }
  if (advance && (advance.node.x !== origin.x || advance.node.y !== origin.y)) {
    return { moveTo: advance.node, target: null, slam: false };
  }
  return { moveTo: null, target: null, slam: false };
}
