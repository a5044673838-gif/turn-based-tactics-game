// Tideglass Tactics - game orchestration. Owns the state, turns input
// intents into rules (select, move, preview, strike, abilities), runs the
// enemy phase one unit at a time, and drives the render loop.

import { sfx, unlockAudio } from './audio.js';
import { applySplash, healUnit, previewAttack, resolveStrike } from './combat.js';
import { planEnemyAction } from './ai.js';
import { attachInput, buttonAt, moveCursor, tileAtPoint } from './input.js';
import { inRange, manhattan, pathTo, reachableTiles, ringTiles } from './pathfinding.js';
import { buttonRects, draw } from './render.js';
import { SHOT_SETUPS, addLog, checkEnd, createGame, selected } from './state.js';
import { living, turnOrder, unitAt } from './units.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

let state = createGame(0);
state.started = false;
let phaseStamp = 0;

const ABILITY_RANGE = {
  archer: [2, 4],
  mage: [1, 2],
  cleric: [0, 2],
  lancer: [1, 1],
};

function recount() {
  state.enemiesDown = state.units.filter((u) => u.side === 'enemy' && !u.alive).length;
  state.heroesLost = state.units.filter((u) => u.side === 'hero' && !u.alive).length;
}

function floater(unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, born: performance.now() });
}

function selectUnit(unit) {
  state.selectedId = unit ? unit.id : null;
  state.pendingTargetId = null;
  state.pendingKind = null;
  if (unit) {
    state.cursor = { x: unit.x, y: unit.y };
    state.mode = unit.side === 'hero' && !unit.acted && state.preMoveFor !== unit.id ? 'move' : 'attack';
    if (unit.side === 'hero' && state.preMoveFor === unit.id) state.mode = 'attack';
  }
}

function firstUnactedHero() {
  return turnOrder(state.units).find((u) => u.side === 'hero' && !u.acted) || null;
}

function advanceSelection() {
  const next = firstUnactedHero();
  state.preMove = null;
  state.preMoveFor = null;
  if (next) selectUnit(next);
  else state.message = 'All heroes have acted — End Turn (Space).';
}

function computeOverlays() {
  const overlays = { moveTiles: null, attackTiles: [], abilityTiles: [], path: [] };
  if (state.screen !== 'play') return overlays;
  const sel = selected(state);
  if (!sel) return overlays;
  if (sel.side === 'enemy') {
    overlays.attackTiles = ringTiles(sel.x, sel.y, sel.range[0], sel.range[1]);
    return overlays;
  }
  if (state.phase !== 'player' || sel.acted) return overlays;
  if (state.mode === 'move' && !state.preMove) {
    overlays.moveTiles = reachableTiles(state.map, state.units, sel);
    if (state.hover) {
      const node = overlays.moveTiles.get(`${state.hover.x},${state.hover.y}`);
      if (node && node.cost > 0) overlays.path = pathTo(node);
    }
  } else if (state.mode === 'attack') {
    overlays.attackTiles = ringTiles(sel.x, sel.y, sel.range[0], sel.range[1]);
  } else if (state.mode === 'ability' && ABILITY_RANGE[sel.cls]) {
    const [lo, hi] = ABILITY_RANGE[sel.cls];
    overlays.abilityTiles = ringTiles(sel.x, sel.y, lo, hi);
  }
  return overlays;
}

function finishIfEnded() {
  recount();
  const end = checkEnd(state);
  if (!end) return false;
  state.phase = 'over';
  state.screen = end;
  state.pendingTargetId = null;
  if (end === 'victory') {
    addLog(state, 'Victory! The shrine guard is defeated.');
    sfx.victory();
  } else {
    addLog(state, 'Defeat. The ford keeps its silence.');
    sfx.defeat();
  }
  return true;
}

function describeStrike(event, verb = 'hits') {
  const a = event.attacker;
  const d = event.defender;
  if (!event.hit) {
    addLog(state, `${a.name} ${verb === 'hits' ? 'swings at' : verb} ${d.name} — MISS (${event.preview.hitChance}%).`);
    floater(d, 'MISS', '#ffffff');
    sfx.miss();
  } else {
    addLog(state, `${a.name} ${verb} ${d.name} for ${event.damage}${event.killed ? ' — DOWN!' : ` (${d.hp} HP left)`}.`);
    floater(d, `-${event.damage}`, d.side === 'hero' ? '#ff8a70' : '#ffd166');
    sfx.hit();
    if (event.killed) sfx.death();
  }
  if (event.counter) {
    if (event.counter.hit) {
      addLog(state, `${d.name} counterattacks ${a.name} for ${event.counter.damage}${event.counter.killed ? ' — DOWN!' : ''}.`);
      floater(a, `-${event.counter.damage}`, '#ff8a70');
      if (event.counter.killed) sfx.death();
    } else {
      addLog(state, `${d.name}'s counterattack misses.`);
      floater(a, 'MISS', '#ffffff');
    }
  }
}

function splashNeighbours(centre, side, amount, sourceName) {
  for (const u of living(state.units, side)) {
    if (u.id === centre.id) continue;
    if (manhattan(u.x, u.y, centre.x, centre.y) === 1) {
      const dealt = applySplash(state.map, u, amount);
      addLog(state, `${sourceName} splash catches ${u.name} for ${dealt}${u.alive ? '' : ' — DOWN!'}.`);
      floater(u, `-${dealt}`, '#ffb703');
      if (!u.alive) sfx.death();
    }
  }
}

function confirmPending() {
  const sel = selected(state);
  const target = state.units.find((u) => u.id === state.pendingTargetId && u.alive);
  if (!sel || !target || sel.acted) return;
  const kind = state.pendingKind || 'attack';
  let opts = {};
  if (kind === 'ability') {
    if (sel.cls === 'archer') opts = { baseDmg: 6, noCounter: true };
    if (sel.cls === 'mage') opts = { baseDmg: 8, noCounter: true };
    if (sel.cls === 'lancer') opts = { bonusDmg: sel.movedTiles >= 3 ? 5 : 0 };
    sel.cooldown = sel.abilityCdMax;
  }
  const event = resolveStrike(state.map, sel, target, state.rng, opts);
  describeStrike(event, kind === 'ability' ? `unleashes ${sel.ability} on` : 'hits');
  if (kind === 'ability' && event.hit && sel.cls === 'archer') splashNeighbours(target, 'enemy', 3, 'Volley');
  if (kind === 'ability' && event.hit && sel.cls === 'mage') splashNeighbours(target, 'enemy', 4, 'Ember Nova');
  sel.acted = true;
  state.pendingTargetId = null;
  state.pendingKind = null;
  if (!finishIfEnded()) advanceSelection();
}

function useInstantAbility(sel) {
  // Knight Shield Wall and Cleric self-Mend resolve immediately.
  if (sel.cls === 'knight') {
    const guarded = living(state.units, 'hero').filter((u) => manhattan(u.x, u.y, sel.x, sel.y) <= 1);
    for (const u of guarded) {
      u.shield = Math.max(u.shield, 3);
      floater(u, 'SHIELD 3', '#7fd4ff');
    }
    addLog(state, `${sel.name} raises Shield Wall — ${guarded.map((u) => u.name).join(', ')} guarded.`);
  }
  sel.cooldown = sel.abilityCdMax;
  sel.acted = true;
  sfx.ability();
  if (!finishIfEnded()) advanceSelection();
}

function healTarget(sel, target) {
  const healed = healUnit(target, 11);
  addLog(state, `${sel.name} mends ${target.name} for ${healed} HP (${target.hp}/${target.maxHp}).`);
  floater(target, `+${healed}`, '#7bf1a8');
  sel.cooldown = sel.abilityCdMax;
  sel.acted = true;
  sfx.heal();
  advanceSelection();
}

function moveSelectedTo(node) {
  const sel = selected(state);
  if (!sel || node.cost === 0) return;
  const path = pathTo(node);
  state.preMove = { x: sel.x, y: sel.y };
  state.preMoveFor = sel.id;
  state.anim = { unitId: sel.id, fromX: sel.x, fromY: sel.y, start: performance.now(), dur: 260 };
  sel.x = node.x;
  sel.y = node.y;
  sel.movedTiles = path.length;
  state.cursor = { x: sel.x, y: sel.y };
  state.mode = 'attack';
  state.message = '';
  addLog(state, `${sel.name} moves ${path.length} tile${path.length === 1 ? '' : 's'} — now attack, ability, or Wait.`);
  sfx.move();
}

function handleTileClick(tile) {
  if (state.screen !== 'play' || state.phase !== 'player') return;
  state.cursor = { ...tile };
  state.hover = { ...tile };
  const clicked = unitAt(state.units, tile.x, tile.y);
  const sel = selected(state);

  // Confirming a previewed strike.
  if (clicked && state.pendingTargetId === clicked.id) {
    confirmPending();
    return;
  }
  if (sel && sel.side === 'hero' && !sel.acted) {
    // Ability targeting.
    if (state.mode === 'ability' && clicked) {
      const range = ABILITY_RANGE[sel.cls];
      if (sel.cls === 'cleric' && clicked.side === 'hero' && inRange(sel, clicked, range)) {
        if (clicked.hp >= clicked.maxHp) {
          state.message = `${clicked.name} is already at full HP.`;
          return;
        }
        healTarget(sel, clicked);
        return;
      }
      if (clicked.side === 'enemy' && range && inRange(sel, clicked, range)) {
        state.pendingTargetId = clicked.id;
        state.pendingKind = 'ability';
        state.message = '';
        sfx.select();
        return;
      }
    }
    // Normal attack preview.
    if (clicked && clicked.side === 'enemy' && inRange(sel, clicked)) {
      state.pendingTargetId = clicked.id;
      state.pendingKind = 'attack';
      state.mode = 'attack';
      state.message = '';
      sfx.select();
      return;
    }
    // Movement.
    if (!clicked && state.mode === 'move' && !state.preMove) {
      const reach = reachableTiles(state.map, state.units, sel);
      const node = reach.get(`${tile.x},${tile.y}`);
      if (node && node.cost > 0) {
        moveSelectedTo(node);
        return;
      }
    }
  }
  if (clicked) {
    if (clicked.side === 'hero' && state.preMoveFor && state.preMoveFor !== clicked.id) {
      // Switching heroes mid-move keeps the moved hero's undo available
      // only until another hero is chosen; commit the move.
      state.preMove = null;
      state.preMoveFor = null;
    }
    selectUnit(clicked);
    sfx.select();
    return;
  }
  state.message = '';
}

function handleAction(id) {
  unlockAudio();
  const sel = selected(state);
  switch (id) {
    case 'start':
      state.screen = 'play';
      state.started = true;
      selectUnit(firstUnactedHero());
      sfx.turn();
      break;
    case 'help':
      state.screen = state.screen === 'help' ? (state.started ? 'play' : 'title') : 'help';
      break;
    case 'closeHelp':
      state.screen = state.started ? 'play' : 'title';
      break;
    case 'restart':
      newGame(state.mapIndex);
      break;
    case 'nextMap':
      newGame(1);
      break;
    case 'playAgain':
      newGame(state.screen === 'victory' && state.mapIndex === 1 ? 0 : state.mapIndex);
      break;
    case 'endTurn':
      endPlayerTurn();
      break;
    case 'attack':
      if (sel && sel.side === 'hero' && !sel.acted) {
        state.mode = 'attack';
        state.pendingTargetId = null;
        sfx.select();
      }
      break;
    case 'ability':
      if (sel && sel.side === 'hero' && !sel.acted && sel.cooldown === 0) {
        if (sel.cls === 'knight') useInstantAbility(sel);
        else {
          state.mode = 'ability';
          state.pendingTargetId = null;
          sfx.select();
        }
      } else if (sel && sel.cooldown > 0) {
        state.message = `${sel.ability} cools down for ${sel.cooldown} more round(s).`;
      }
      break;
    case 'wait':
      if (sel && sel.side === 'hero' && !sel.acted && state.phase === 'player') {
        sel.acted = true;
        addLog(state, `${sel.name} waits, watching the river.`);
        advanceSelection();
      }
      break;
    case 'undo':
      if (sel && state.preMove && state.preMoveFor === sel.id && !sel.acted) {
        sel.x = state.preMove.x;
        sel.y = state.preMove.y;
        sel.movedTiles = 0;
        state.preMove = null;
        state.preMoveFor = null;
        state.mode = 'move';
        state.pendingTargetId = null;
        state.cursor = { x: sel.x, y: sel.y };
        addLog(state, `${sel.name} steps back. Move undone.`);
        sfx.move();
      }
      break;
    default:
      break;
  }
}

function newGame(mapIndex) {
  phaseStamp++;
  state = createGame(mapIndex, 20261214 + mapIndex * 977);
  state.started = true;
  state.screen = 'play';
  selectUnit(firstUnactedHero());
  sfx.turn();
}

function endPlayerTurn() {
  if (state.screen !== 'play' || state.phase !== 'player') return;
  state.pendingTargetId = null;
  state.preMove = null;
  state.preMoveFor = null;
  state.phase = 'enemy';
  state.message = '';
  addLog(state, `— Enemy phase, round ${state.round} —`);
  sfx.turn();
  const stamp = ++phaseStamp;
  const queue = turnOrder(state.units).filter((u) => u.side === 'enemy');
  for (const e of queue) if (e.cooldown > 0) e.cooldown--;
  let i = 0;
  const step = () => {
    if (stamp !== phaseStamp) return;
    if (finishIfEnded()) return;
    if (i >= queue.length) {
      startPlayerRound();
      return;
    }
    const enemy = queue[i++];
    if (!enemy.alive) {
      step();
      return;
    }
    selectUnit(enemy);
    const plan = planEnemyAction(state.map, state.units, enemy);
    if (plan.moveTo) {
      state.anim = { unitId: enemy.id, fromX: enemy.x, fromY: enemy.y, start: performance.now(), dur: 300 };
      enemy.x = plan.moveTo.x;
      enemy.y = plan.moveTo.y;
      enemy.movedTiles = plan.moveTo.cost;
    }
    window.setTimeout(() => {
      if (stamp !== phaseStamp) return;
      if (plan.slam) {
        enemy.cooldown = enemy.abilityCdMax;
        addLog(state, `The Warden slams the ground — Tide Slam!`);
        floater(enemy, 'TIDE SLAM', '#ffb703');
        for (const hero of living(state.units, 'hero')) {
          if (manhattan(hero.x, hero.y, enemy.x, enemy.y) === 1) {
            const dealt = applySplash(state.map, hero, 9);
            addLog(state, `Tide Slam hits ${hero.name} for ${dealt}${hero.alive ? '' : ' — DOWN!'}.`);
            floater(hero, `-${dealt}`, '#ff8a70');
            if (!hero.alive) sfx.death();
          }
        }
        sfx.hit();
      } else if (plan.target && plan.target.alive && inRange(enemy, plan.target)) {
        const event = resolveStrike(state.map, enemy, plan.target, state.rng);
        describeStrike(event);
      } else {
        addLog(state, `${enemy.name} advances toward the heroes.`);
      }
      enemy.acted = true;
      if (finishIfEnded()) return;
      window.setTimeout(step, 520);
    }, plan.moveTo ? 340 : 220);
  };
  window.setTimeout(step, 450);
}

function startPlayerRound() {
  state.round++;
  state.phase = 'player';
  for (const u of state.units) {
    u.acted = false;
    u.movedTiles = 0;
    if (u.side === 'hero') {
      u.shield = 0;
      if (u.cooldown > 0) u.cooldown--;
    }
  }
  addLog(state, `— Round ${state.round}: your move —`);
  state.message = '';
  selectUnit(firstUnactedHero());
  sfx.turn();
}

// --- wiring ---------------------------------------------------------------

attachInput(canvas, {
  onHover(point) {
    const tile = tileAtPoint(point);
    if (tile) {
      state.hover = tile;
      state.cursor = { ...tile };
    }
  },
  onClick(point) {
    unlockAudio();
    const button = buttonAt(buttonRects(state), point);
    if (button && button.enabled) {
      handleAction(button.id);
      return;
    }
    const tile = tileAtPoint(point);
    if (tile) handleTileClick(tile);
  },
  onCursor(dx, dy) {
    unlockAudio();
    moveCursor(state.cursor, dx, dy);
    state.hover = { ...state.cursor };
  },
  onConfirm() {
    unlockAudio();
    if (state.screen === 'title') handleAction('start');
    else if (state.pendingTargetId) confirmPending();
    else handleTileClick({ ...state.cursor });
  },
  onEndTurn() {
    unlockAudio();
    endPlayerTurn();
  },
  onCycle() {
    if (state.screen !== 'play' || state.phase !== 'player') return;
    const heroes = turnOrder(state.units).filter((u) => u.side === 'hero' && !u.acted);
    if (!heroes.length) return;
    const idx = heroes.findIndex((u) => u.id === state.selectedId);
    selectUnit(heroes[(idx + 1) % heroes.length]);
    sfx.select();
  },
  onCancel() {
    if (state.screen === 'help') {
      handleAction('closeHelp');
      return;
    }
    if (state.pendingTargetId) {
      state.pendingTargetId = null;
      state.pendingKind = null;
    } else if (state.mode !== 'move' && !state.preMove) {
      state.mode = 'move';
    } else if (state.preMove) {
      handleAction('undo');
    }
    state.message = '';
  },
  onAction(id) {
    handleAction(id);
  },
});

// Screenshot staging: ?shot=1..4 builds an exact board, no title screen.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot && SHOT_SETUPS[shot]) {
  SHOT_SETUPS[shot](state);
  state.started = true;
  recount();
} else if (params.get('map') === '2') {
  state = createGame(1);
  state.started = true;
  state.screen = 'play';
  selectUnit(firstUnactedHero());
}

function frame(now) {
  state.floaters = state.floaters.filter((f) => now - f.born < 1150);
  if (state.anim && now - state.anim.start > state.anim.dur) state.anim = null;
  draw(ctx, state, computeOverlays(), now);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);

// Keep previewAttack referenced for the panel's numbers to stay in sync
// with resolution even if tree-shaking ever enters the picture.
void previewAttack;
