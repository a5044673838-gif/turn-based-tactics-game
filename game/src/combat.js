// Combat maths and resolution. previewAttack is pure: the panel shows
// exactly what resolveAttack will roll against, so there are no surprises
// hidden from the player.

import { clamp } from './config.js';
import { attackerBonus, defenderBonus } from './terrain.js';
import { inRange } from './pathfinding.js';

// Deterministic little RNG so a seeded game replays the same rolls.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return function roll() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function previewAttack(map, attacker, defender, opts = {}) {
  const atk = attackerBonus(map, attacker);
  const def = defenderBonus(map, defender);
  const bonusDmg = opts.bonusDmg || 0;
  const baseDmg = opts.baseDmg ?? attacker.dmg;
  const damage = Math.max(1, baseDmg + bonusDmg + atk.dmg - def.soak - (defender.shield || 0));
  const hitChance = clamp(attacker.hit + atk.hit - def.cover + (opts.hitBonus || 0), 35, 100);
  const kills = damage >= defender.hp;
  let counter = null;
  if (!opts.noCounter && !kills && defender.alive && inRange(defender, attacker)) {
    const cAtk = attackerBonus(map, defender);
    const cDef = defenderBonus(map, attacker);
    counter = {
      damage: Math.max(1, defender.dmg + cAtk.dmg - cDef.soak - (attacker.shield || 0)),
      hitChance: clamp(defender.hit + cAtk.hit - cDef.cover, 35, 100),
    };
  }
  const notes = [];
  if (atk.label) notes.push(atk.label);
  if (def.label) notes.push(def.label);
  if (defender.shield) notes.push(`shield -${defender.shield}`);
  if (bonusDmg) notes.push(`charge +${bonusDmg}`);
  return { damage, hitChance, kills, counter, notes };
}

// Applies one strike. Returns an event describing what happened; the
// caller turns it into log lines and floating numbers.
export function resolveStrike(map, attacker, defender, rng, opts = {}) {
  const preview = previewAttack(map, attacker, defender, opts);
  const hit = rng() * 100 < preview.hitChance;
  const event = { attacker, defender, hit, damage: 0, killed: false, counter: null, preview };
  if (hit) {
    event.damage = preview.damage;
    defender.hp = Math.max(0, defender.hp - preview.damage);
    if (defender.hp === 0) {
      defender.alive = false;
      event.killed = true;
    }
  }
  if (!event.killed && preview.counter) {
    const counterHit = rng() * 100 < preview.counter.hitChance;
    const counterEvent = { hit: counterHit, damage: 0, killed: false };
    if (counterHit) {
      counterEvent.damage = preview.counter.damage;
      attacker.hp = Math.max(0, attacker.hp - preview.counter.damage);
      if (attacker.hp === 0) {
        attacker.alive = false;
        counterEvent.killed = true;
      }
    }
    event.counter = counterEvent;
  }
  return event;
}

// Splash damage for Volley / Ember Nova / Tide Slam: fixed, no roll,
// shields and soak still apply at half strength rounded down.
export function applySplash(map, target, amount) {
  const def = defenderBonus(map, target);
  const dealt = Math.max(1, amount - Math.floor((def.soak + (target.shield || 0)) / 2));
  target.hp = Math.max(0, target.hp - dealt);
  if (target.hp === 0) target.alive = false;
  return dealt;
}

export function healUnit(target, amount) {
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  return target.hp - before;
}
