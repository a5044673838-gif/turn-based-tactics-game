// Unit construction. A unit is a plain object; all rules that read or
// change it live in combat.js, ai.js and main.js.

import { ENEMY_CLASSES, HERO_CLASSES, HERO_NAMES } from './config.js';

let nextId = 1;

function makeUnit(side, cls, name, x, y, veteranBonus) {
  const base = side === 'hero' ? HERO_CLASSES[cls] : ENEMY_CLASSES[cls];
  return {
    id: nextId++,
    side,
    cls,
    name,
    label: base.label,
    glyph: base.glyph,
    color: base.color,
    x,
    y,
    hp: base.hp + (side === 'enemy' && veteranBonus ? 4 : 0),
    maxHp: base.hp + (side === 'enemy' && veteranBonus ? 4 : 0),
    move: base.move,
    range: [...base.range],
    dmg: base.dmg + (veteranBonus ? 1 : 0),
    hit: base.hit,
    speed: base.speed,
    ability: base.ability,
    abilityCdMax: base.cd,
    abilityText: base.abilityText || base.blurb,
    blurb: base.blurb,
    acted: false,
    movedTiles: 0,
    cooldown: 0,
    shield: 0,
    alive: true,
  };
}

export function buildArmies(map, mapIndex) {
  nextId = 1;
  const veteran = mapIndex > 0;
  const heroes = Object.entries(map.heroes).map(([cls, [x, y]]) =>
    makeUnit('hero', cls, HERO_NAMES[cls], x, y, veteran));
  const enemyCounts = {};
  const enemies = map.enemies.map(([cls, x, y]) => {
    enemyCounts[cls] = (enemyCounts[cls] || 0) + 1;
    const label = ENEMY_CLASSES[cls].label;
    const name = cls === 'warden' ? 'The Warden' : `${label} ${enemyCounts[cls]}`;
    return makeUnit('enemy', cls, name, x, y, veteran);
  });
  return [...heroes, ...enemies];
}

export function living(units, side) {
  return units.filter((u) => u.alive && (!side || u.side === side));
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function turnOrder(units) {
  // Speed decides the strip at the top; heroes win ties so the player
  // reads their own pieces first.
  return living(units).slice().sort((a, b) =>
    b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
}

export function rangeText(unit) {
  return unit.range[0] === unit.range[1] ? `${unit.range[0]}` : `${unit.range[0]}-${unit.range[1]}`;
}
