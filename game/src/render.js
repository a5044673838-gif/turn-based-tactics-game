// Canvas renderer. Pure drawing: it reads state plus the overlays main.js
// computed (move tiles, attack ring, path) and paints the whole 1280x720
// stage. Button geometry is exported so input hit-testing uses the exact
// rectangles the player sees.

import { COLS, LAYOUT, PALETTE, ROWS, TERRAIN, tileCenter } from './config.js';
import { previewAttack } from './combat.js';
import { describeTile, terrainChar } from './terrain.js';
import { living, rangeText, turnOrder, unitAt } from './units.js';
import { selected, starsFor } from './state.js';

const { boardX, boardY, tile, panelX, panelW } = LAYOUT;
const FONT = '"Segoe UI", system-ui, sans-serif';

export function buttonRects(state) {
  const sel = selected(state);
  const heroTurn = state.phase === 'player' && state.screen === 'play';
  const canAct = heroTurn && sel && sel.side === 'hero' && !sel.acted;
  const buttons = [
    { id: 'endTurn', x: 1046, y: 10, w: 118, h: 38, label: 'End Turn ⏎', enabled: heroTurn, primary: true },
    { id: 'help', x: 1172, y: 10, w: 44, h: 38, label: 'H ?', enabled: true },
    { id: 'restart', x: 1222, y: 10, w: 44, h: 38, label: '↻', enabled: true },
    { id: 'attack', x: panelX + 16, y: 432, w: 108, h: 44, label: '⚔ Attack', enabled: !!canAct, active: state.mode === 'attack' },
    { id: 'ability', x: panelX + 132, y: 432, w: 124, h: 44, label: sel && sel.side === 'hero' ? `✦ ${sel.ability}` : '✦ Ability', enabled: !!canAct && sel.cooldown === 0, active: state.mode === 'ability' },
    { id: 'wait', x: panelX + 264, y: 432, w: 96, h: 44, label: 'Wait', enabled: !!canAct },
    { id: 'undo', x: panelX + 368, y: 432, w: 104, h: 44, label: '↩ Undo move', enabled: !!canAct && !!state.preMove },
  ];
  if (state.screen === 'title') {
    buttons.push({ id: 'start', x: 520, y: 586, w: 240, h: 52, label: '▶  Begin the battle', enabled: true, primary: true });
  }
  if (state.screen === 'help') {
    buttons.push({ id: 'closeHelp', x: 540, y: 610, w: 200, h: 46, label: 'Back to battle', enabled: true, primary: true });
  }
  if (state.screen === 'victory') {
    if (state.mapIndex === 0) buttons.push({ id: 'nextMap', x: 440, y: 520, w: 190, h: 50, label: 'Next Map →', enabled: true, primary: true });
    buttons.push({ id: 'playAgain', x: state.mapIndex === 0 ? 650 : 545, y: 520, w: 190, h: 50, label: state.mapIndex === 0 ? 'Replay map' : 'Play again', enabled: true });
  }
  if (state.screen === 'defeat') {
    buttons.push({ id: 'playAgain', x: 545, y: 520, w: 190, h: 50, label: 'Try again', enabled: true, primary: true });
  }
  return buttons;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH, weight = 500) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, cy, size, color, weight);
      line = word;
      cy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, size, color, weight);
  return cy + lineH;
}

function drawTerrainTile(ctx, state, x, y) {
  const ch = terrainChar(state.map, x, y);
  const px = boardX + x * tile;
  const py = boardY + y * tile;
  const seed = (x * 31 + y * 17) % 5;
  const checker = (x + y) % 2 === 0;
  let base = checker ? '#e9d9ae' : '#dfcb96';
  if (ch === 'F') base = checker ? '#7fae7d' : '#74a374';
  if (ch === 'H') base = checker ? '#d9b878' : '#cfa968';
  if (ch === '~') base = checker ? '#3d8fc4' : '#357fb4';
  if (ch === 'R') base = '#e6cf9f';
  if (ch === '=') base = '#b98a56';
  if (ch === 'S') base = '#f0d488';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, tile, tile);

  if (ch === '.') {
    ctx.fillStyle = 'rgba(120,95,40,0.25)';
    for (let i = 0; i < 3; i++) {
      const gx = px + 10 + ((seed * 13 + i * 19) % 42);
      const gy = py + 12 + ((seed * 7 + i * 23) % 40);
      ctx.fillRect(gx, gy, 5, 2);
    }
  } else if (ch === 'F') {
    const trees = [[18, 22], [40, 16], [29, 42]];
    for (const [tx, ty] of trees) {
      ctx.fillStyle = '#5d4028';
      ctx.fillRect(px + tx - 2, py + ty + 6, 4, 8);
      ctx.fillStyle = PALETTE.leafDark;
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 14);
      ctx.lineTo(px + tx - 11, py + ty + 8);
      ctx.lineTo(px + tx + 11, py + ty + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.leaf;
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 14);
      ctx.lineTo(px + tx - 7, py + ty + 2);
      ctx.lineTo(px + tx + 7, py + ty + 2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(110,76,28,0.65)';
    ctx.lineWidth = 3;
    for (const [ox, oy, s] of [[16, 40, 13], [34, 30, 16]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox - s, py + oy);
      ctx.lineTo(px + ox, py + oy - s);
      ctx.lineTo(px + ox + s, py + oy);
      ctx.stroke();
    }
    text(ctx, '+HIT', px + tile - 4, py + 10, 9, 'rgba(90,60,20,0.8)', 800, 'right');
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) {
      const wy = py + 20 + i * 22 + (seed % 3) * 3;
      ctx.beginPath();
      for (let wx = 0; wx <= tile; wx += 6) {
        const yy = wy + Math.sin((wx + seed * 9) / 7) * 3;
        if (wx === 0) ctx.moveTo(px + wx + 4, yy);
        else ctx.lineTo(px + wx + 4, yy);
      }
      ctx.stroke();
    }
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(150,115,60,0.35)';
    ctx.fillRect(px, py + tile / 2 - 9, tile, 18);
    ctx.fillStyle = 'rgba(255,250,230,0.5)';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 6 + i * 20, py + tile / 2 - 1.5, 10, 3);
  } else if (ch === '=') {
    ctx.fillStyle = '#a87c4c';
    ctx.fillRect(px, py + 8, tile, tile - 16);
    ctx.strokeStyle = 'rgba(70,45,20,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + i * (tile / 4), py + 8);
      ctx.lineTo(px + i * (tile / 4), py + tile - 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#7c5a34';
    ctx.fillRect(px, py + 6, tile, 5);
    ctx.fillRect(px, py + tile - 11, tile, 5);
  } else if (ch === 'S') {
    const { px: cx, py: cy } = tileCenter(x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.lineTo(cx + 13, cy);
    ctx.lineTo(cx, cy + 20);
    ctx.lineTo(cx - 13, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9a6b12';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '✦', cx, cy + 1, 16, '#7a5205', 900, 'center');
  }
  ctx.strokeStyle = 'rgba(60,45,20,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

function drawOverlays(ctx, state, overlays) {
  const paint = (tiles, fill, stroke) => {
    for (const t of tiles) {
      const px = boardX + t.x * tile;
      const py = boardY + t.y * tile;
      ctx.fillStyle = fill;
      ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
      }
    }
  };
  if (overlays.attackTiles?.length) paint(overlays.attackTiles, PALETTE.attackRed, 'rgba(184,58,28,0.55)');
  if (overlays.abilityTiles?.length) {
    const sel = selected(state);
    paint(overlays.abilityTiles, sel?.cls === 'cleric' ? PALETTE.healGreen : PALETTE.abilityGold, 'rgba(150,100,10,0.6)');
  }
  if (overlays.moveTiles?.size) {
    for (const node of overlays.moveTiles.values()) {
      if (node.cost === 0) continue;
      const px = boardX + node.x * tile;
      const py = boardY + node.y * tile;
      ctx.fillStyle = PALETTE.moveBlue;
      ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
      ctx.strokeStyle = 'rgba(30,90,200,0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
      text(ctx, `${node.cost}`, px + tile - 7, py + tile - 8, 11, '#ffffff', 800, 'center');
    }
  }
  if (overlays.path?.length) {
    ctx.fillStyle = '#ffffff';
    for (const step of overlays.path) {
      const { px, py } = tileCenter(step.x, step.y);
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.tealDark;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Cursor corners.
  const cx = boardX + state.cursor.x * tile;
  const cy = boardY + state.cursor.y * tile;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  const L = 13;
  for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [tile, 0, -1, 1], [0, tile, 1, -1], [tile, tile, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + ox + dx * L, cy + oy);
    ctx.lineTo(cx + ox, cy + oy);
    ctx.lineTo(cx + ox, cy + oy + dy * L);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(18,51,58,0.8)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cx + 1, cy + 1, tile - 2, tile - 2);
}

function drawUnit(ctx, state, unit, now) {
  let { px, py } = tileCenter(unit.x, unit.y);
  if (state.anim && state.anim.unitId === unit.id) {
    const t = Math.min(1, (now - state.anim.start) / state.anim.dur);
    const from = tileCenter(state.anim.fromX, state.anim.fromY);
    px = from.px + (px - from.px) * t;
    py = from.py + (py - from.py) * t;
  }
  const boss = unit.cls === 'warden';
  const r = boss ? 25 : 21;
  const cy = py - 5;
  // Shadow + body.
  ctx.fillStyle = 'rgba(30,25,10,0.3)';
  ctx.beginPath();
  ctx.ellipse(px, py + 20, r * 0.85, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = unit.color;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = unit.side === 'hero' ? '#ffe9a8' : '#3a0f14';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, cy, r - 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  if (boss) {
    ctx.fillStyle = PALETTE.gold;
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(px + dx - 6, cy - r + 3);
      ctx.lineTo(px + dx, cy - r - 9);
      ctx.lineTo(px + dx + 6, cy - r + 3);
      ctx.closePath();
      ctx.fill();
    }
  }
  text(ctx, unit.glyph, px, cy + 1, boss ? 26 : 22, '#ffffff', 900, 'center');
  if (unit.acted && state.phase !== 'over') {
    ctx.beginPath();
    ctx.arc(px, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(40,45,50,0.45)';
    ctx.fill();
    text(ctx, '✓', px + r - 3, cy - r + 5, 15, '#d8f3dc', 900, 'center');
  }
  if (state.selectedId === unit.id && state.screen === 'play') {
    ctx.beginPath();
    ctx.arc(px, cy, r + 5, 0, Math.PI * 2);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, cy, r + 9, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(242,178,52,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (state.pendingTargetId === unit.id) {
    ctx.strokeStyle = '#ff2e1f';
    ctx.lineWidth = 3;
    const s = r + 7;
    ctx.strokeRect(px - s, cy - s, s * 2, s * 2);
    text(ctx, 'TARGET', px, cy - s - 9, 10, '#ff2e1f', 900, 'center');
  }
  if (unit.shield > 0) {
    ctx.beginPath();
    ctx.arc(px + r - 2, cy + r - 6, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#2a7fbf';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `${unit.shield}`, px + r - 2, cy + r - 5, 11, '#ffffff', 900, 'center');
  }
  // HP bar + name pill.
  const bw = 48;
  const bx = px - bw / 2;
  const by = py + 17;
  ctx.fillStyle = 'rgba(18,51,58,0.85)';
  rr(ctx, bx - 2, by - 2, bw + 4, 9, 4);
  ctx.fill();
  const frac = unit.hp / unit.maxHp;
  ctx.fillStyle = frac > 0.5 ? '#57cc6a' : frac > 0.25 ? '#f2b234' : '#e4572e';
  if (frac > 0) {
    rr(ctx, bx, by, Math.max(5, bw * frac), 5, 2.5);
    ctx.fill();
  }
  const label = `${unit.name} ${unit.hp}`;
  ctx.font = `700 10.5px ${FONT}`;
  const lw = ctx.measureText(label).width + 10;
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(13,64,72,0.88)' : 'rgba(84,22,22,0.88)';
  rr(ctx, px - lw / 2, by + 8, lw, 14, 7);
  ctx.fill();
  text(ctx, label, px, by + 15.5, 10.5, '#ffffff', 700, 'center');
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = PALETTE.deep;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.topBarH);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, LAYOUT.topBarH - 3, LAYOUT.width, 3);
  text(ctx, '✦ TIDEGLASS TACTICS', 18, 29, 25, '#ffffff', 900);
  text(ctx, state.map.name, 372, 29, 18, '#ffd98a', 800);
  const heroes = living(state.units, 'hero').length;
  const enemies = living(state.units, 'enemy').length;
  text(ctx, `Heroes ${heroes}/5   Enemies ${enemies}/${state.map.enemies.length}`, 640, 29, 15, '#cfe8ea', 700);
  // Round + phase pill.
  const phaseLabel = state.phase === 'player' ? 'PLAYER PHASE' : state.phase === 'enemy' ? 'ENEMY PHASE' : 'BATTLE OVER';
  ctx.fillStyle = state.phase === 'enemy' ? PALETTE.coral : PALETTE.teal;
  rr(ctx, 862, 11, 172, 36, 18);
  ctx.fill();
  text(ctx, `Round ${state.round} · ${phaseLabel}`, 948, 30, 14.5, '#ffffff', 900, 'center');
}

function drawTurnOrder(ctx, state) {
  const y = LAYOUT.orderY;
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(0, y, LAYOUT.width, LAYOUT.orderH);
  text(ctx, 'TURN ORDER', 16, y + 14, 12, PALETTE.ink, 900);
  text(ctx, 'by speed', 16, y + 31, 10.5, '#6b5a35', 600);
  const order = turnOrder(state.units);
  const chipW = 82;
  const gap = 5;
  let x = 108;
  for (const unit of order) {
    const isSel = state.selectedId === unit.id;
    ctx.fillStyle = unit.side === 'hero' ? '#fff7e6' : '#f6ddd2';
    rr(ctx, x, y + 4, chipW, 36, 9);
    ctx.fill();
    ctx.strokeStyle = isSel ? PALETTE.gold : unit.side === 'hero' ? PALETTE.teal : PALETTE.coralDark;
    ctx.lineWidth = isSel ? 3.5 : 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 16, y + 22, 12, 0, Math.PI * 2);
    ctx.fillStyle = unit.color;
    ctx.fill();
    text(ctx, unit.glyph, x + 16, y + 23, 13, '#ffffff', 900, 'center');
    const shortName = unit.name.replace('The ', '');
    text(ctx, shortName, x + 32, y + 15, 11.5, PALETTE.ink, 800);
    text(ctx, `spd ${unit.speed}`, x + 32, y + 29, 10, '#6b5a35', 700);
    if (unit.acted && state.phase !== 'over') {
      ctx.fillStyle = 'rgba(70,70,70,0.35)';
      rr(ctx, x, y + 4, chipW, 36, 9);
      ctx.fill();
      text(ctx, '✓', x + chipW - 10, y + 14, 13, '#14532d', 900, 'center');
    }
    x += chipW + gap;
  }
}

function panelBox(ctx, y, h, title) {
  ctx.fillStyle = PALETTE.paper;
  rr(ctx, panelX, y, panelW, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,35,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (title) text(ctx, title, panelX + 16, y + 17, 12, '#8a6d2f', 900);
}

function drawPanel(ctx, state) {
  const sel = selected(state);
  const innerX = panelX + 16;
  const innerW = panelW - 32;

  // Objective.
  panelBox(ctx, 116, 46, null);
  text(ctx, 'OBJECTIVE', innerX, 130, 11, '#8a6d2f', 900);
  text(ctx, state.map.objective, innerX, 149, 13.5, PALETTE.ink, 700);

  // Selected unit card.
  panelBox(ctx, 170, 142, 'SELECTED UNIT');
  if (sel) {
    ctx.beginPath();
    ctx.arc(innerX + 30, 224, 27, 0, Math.PI * 2);
    ctx.fillStyle = sel.color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = sel.side === 'hero' ? '#ffe9a8' : '#3a0f14';
    ctx.stroke();
    text(ctx, sel.glyph, innerX + 30, 225, 28, '#ffffff', 900, 'center');
    text(ctx, `${sel.name} · ${sel.label}`, innerX + 70, 206, 21, PALETTE.ink, 900);
    text(ctx, sel.side === 'hero' ? 'Your hero' : 'Enemy', innerX + 70, 228, 12.5, sel.side === 'hero' ? PALETTE.tealDark : PALETTE.coralDark, 800);
    // HP bar.
    const hpX = innerX + 70;
    const hpW = innerW - 70;
    ctx.fillStyle = '#e2d5b5';
    rr(ctx, hpX, 240, hpW, 14, 7);
    ctx.fill();
    const frac = sel.hp / sel.maxHp;
    ctx.fillStyle = frac > 0.5 ? '#57cc6a' : frac > 0.25 ? '#f2b234' : '#e4572e';
    rr(ctx, hpX, 240, Math.max(10, hpW * frac), 14, 7);
    ctx.fill();
    text(ctx, `HP ${sel.hp} / ${sel.maxHp}`, hpX + hpW / 2, 247.5, 12, '#12333a', 900, 'center');
    const stats = [
      ['Move', `${sel.move}`], ['Range', rangeText(sel)], ['Damage', `${sel.dmg}`],
      ['Hit', `${sel.hit}%`], ['Speed', `${sel.speed}`],
      ['Ability', sel.ability === '—' ? '—' : sel.cooldown > 0 ? `${sel.ability} (${sel.cooldown})` : `${sel.ability} ✦`],
    ];
    stats.forEach(([k, v], i) => {
      const sx = innerX + (i % 3) * 154;
      const sy = 272 + Math.floor(i / 3) * 24;
      text(ctx, k, sx, sy, 11.5, '#8a6d2f', 800);
      text(ctx, v, sx + 52, sy, 14.5, PALETTE.ink, 900);
    });
    if (sel.shield > 0) text(ctx, `Shield ${sel.shield}`, innerX + innerW, 206, 13, '#2a7fbf', 900, 'right');
  } else {
    wrap(ctx, 'Click a hero (or press Tab) to select. Blue tiles show movement, red tiles show attack range.', innerX, 210, innerW, 15, PALETTE.ink, 21, 600);
  }

  // Preview / context box.
  panelBox(ctx, 320, 104, 'COMBAT PREVIEW');
  const pending = state.units.find((u) => u.id === state.pendingTargetId && u.alive);
  if (sel && pending && sel.side !== pending.side) {
    const abilityOpts = state.pendingKind === 'ability'
      ? sel.cls === 'archer' ? { baseDmg: 6, noCounter: true }
        : sel.cls === 'mage' ? { baseDmg: 8, noCounter: true }
          : sel.cls === 'lancer' ? { bonusDmg: sel.movedTiles >= 3 ? 5 : 0 } : {}
      : {};
    const p = previewAttack(state.map, sel, pending, abilityOpts);
    text(ctx, `${sel.name} → ${pending.name}`, innerX, 352, 18, PALETTE.ink, 900);
    text(ctx, `${p.damage} dmg · ${p.hitChance}% hit${p.kills ? ' · LETHAL ☠' : ''}`, innerX, 378, 17, PALETTE.coralDark, 900);
    const counter = p.counter
      ? `Counter: ${p.counter.damage} dmg · ${p.counter.hitChance}% hit`
      : 'No counterattack.';
    text(ctx, counter, innerX, 400, 13.5, '#5c4a22', 700);
    if (p.notes.length) text(ctx, p.notes.join(' · '), innerX + innerW, 352, 12, '#8a6d2f', 800, 'right');
    text(ctx, 'Click target again / Enter to confirm · Esc to cancel', innerX + innerW, 400, 12, PALETTE.tealDark, 800, 'right');
  } else if (sel && state.mode === 'ability' && sel.side === 'hero') {
    text(ctx, `✦ ${sel.ability}`, innerX, 352, 18, PALETTE.ink, 900);
    wrap(ctx, sel.abilityText, innerX, 378, innerW, 14.5, '#5c4a22', 20, 600);
    text(ctx, 'Click a highlighted target · Esc to cancel', innerX, 408, 12.5, PALETTE.tealDark, 800);
  } else {
    const hoverUnit = state.hover ? unitAt(state.units, state.hover.x, state.hover.y) : null;
    const tileInfo = describeTile(state.map, state.cursor.x, state.cursor.y);
    if (hoverUnit && hoverUnit.id !== sel?.id) {
      text(ctx, `${hoverUnit.name} · ${hoverUnit.label}`, innerX, 352, 17, PALETTE.ink, 900);
      text(ctx, `HP ${hoverUnit.hp}/${hoverUnit.maxHp} · Move ${hoverUnit.move} · Range ${rangeText(hoverUnit)} · Dmg ${hoverUnit.dmg}`, innerX, 378, 14, '#5c4a22', 700);
      wrap(ctx, hoverUnit.blurb, innerX, 402, innerW, 13.5, '#5c4a22', 18, 600);
    } else {
      text(ctx, `${tileInfo.name} tile`, innerX, 352, 17, PALETTE.ink, 900);
      wrap(ctx, tileInfo.blurb, innerX, 378, innerW, 14, '#5c4a22', 19, 600);
      const hint = state.phase === 'enemy'
        ? 'Enemy phase — watch the Warden.'
        : sel && sel.side === 'hero' && !sel.acted
          ? 'Click blue to move, red enemy to preview an attack.'
          : 'Tab cycles heroes · Space ends the turn · H is help.';
      text(ctx, hint, innerX, 408, 12.5, PALETTE.tealDark, 800);
    }
  }

  // Combat log.
  panelBox(ctx, 484, 138, 'COMBAT LOG');
  const lines = state.log.slice(-6);
  lines.forEach((line, i) => {
    const isLast = i === lines.length - 1;
    text(ctx, line, innerX, 518 + i * 17.5, 13, isLast ? PALETTE.ink : '#6b5a35', isLast ? 800 : 600);
  });

  // Legend.
  panelBox(ctx, 630, 44, null);
  const legend = [['.', 'Plains'], ['F', 'Forest'], ['H', 'Hill +hit'], ['~', 'River'], ['=', 'Bridge'], ['S', 'Shrine']];
  let lx = innerX;
  for (const [ch, name] of legend) {
    ctx.fillStyle = { '.': '#e9d9ae', F: '#74a374', H: '#d9b878', '~': '#357fb4', '=': '#b98a56', S: '#f0d488' }[ch];
    rr(ctx, lx, 644, 18, 18, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,35,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, name, lx + 22, 653.5, 11.5, PALETTE.ink, 700);
    lx += 22 + ctx.measureText(name).width + 14;
  }
}

function drawButtons(ctx, state) {
  for (const b of buttonRects(state)) {
    if (['start', 'closeHelp', 'nextMap', 'playAgain'].includes(b.id)) continue; // drawn with overlays
    ctx.fillStyle = !b.enabled ? '#cfc4a8' : b.active ? PALETTE.gold : b.primary ? PALETTE.coral : PALETTE.teal;
    rr(ctx, b.x, b.y, b.w, b.h, 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,51,58,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h > 40 ? 15 : 14.5, b.enabled ? '#ffffff' : '#7a6c4c', 900, 'center');
  }
}

function drawOverlayButton(ctx, b) {
  ctx.fillStyle = b.primary ? PALETTE.coral : PALETTE.teal;
  rr(ctx, b.x, b.y, b.w, b.h, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,51,58,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 18, '#ffffff', 900, 'center');
}

function overlayCard(ctx, title, titleColor) {
  ctx.fillStyle = 'rgba(10,32,38,0.62)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  ctx.fillStyle = PALETTE.paper;
  rr(ctx, 300, 84, 680, 560, 22);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, title, 640, 138, 40, titleColor, 900, 'center');
}

function drawScreens(ctx, state) {
  const buttons = buttonRects(state);
  if (state.screen === 'title') {
    overlayCard(ctx, '✦ TIDEGLASS TACTICS', PALETTE.tealDark);
    wrap(ctx, 'Five heroes. One river. Eight shrine guards who would very much like you to leave. Cross the ford, use the forest and hills, and bring the Warden down — then do it again on the Ember Shrine.', 360, 182, 560, 16, PALETTE.ink, 23, 600);
    const rows = [
      ['K  Bram · Knight', 'Move 4 · Range 1 · Shield Wall guards neighbours'],
      ['A  Sella · Archer', 'Move 4 · Range 2-3 · Volley splashes a cluster'],
      ['M  Ivo · Mage', 'Move 4 · Range 1-2 · Ember Nova blasts a knot'],
      ['C  Mira · Cleric', 'Move 4 · Range 1-2 · Mend heals 11'],
      ['L  Tamsin · Lancer', 'Move 6 · Range 1 · Charge hits for +5'],
    ];
    rows.forEach(([a, b], i) => {
      text(ctx, a, 380, 268 + i * 30, 16, PALETTE.ink, 900);
      text(ctx, b, 590, 268 + i * 30, 14.5, '#5c4a22', 600);
    });
    wrap(ctx, 'Click a hero, click blue to move, click a red enemy to preview damage, click again to strike. Tab cycles heroes, Space ends the turn, H opens help. Forest gives cover, hills give accuracy, the river only crosses at the bridge.', 360, 440, 560, 15, '#5c4a22', 22, 600);
    buttons.filter((b) => b.id === 'start').forEach((b) => drawOverlayButton(ctx, b));
  } else if (state.screen === 'help') {
    overlayCard(ctx, 'How to play', PALETTE.tealDark);
    const lines = [
      'Goal: defeat every enemy on the map. Lose if all five heroes fall.',
      'Each hero acts once per round: move, then attack, use an ability, or Wait.',
      'Blue tiles = movement (number = cost). Red tiles = attack range.',
      'Clicking an enemy in range opens a damage preview — confirm to strike.',
      'Forest: cost 2, -20% to be hit, -2 damage. Hill: cost 2, +15% hit, +1 damage.',
      'River is impassable; cross at the bridge. The shrine tile gives light cover.',
      'Enemies hunt the wounded and your Cleric first. The Warden slams groups.',
      '',
      'Mouse: select / move / target.  Arrows or WASD: move cursor.  Enter: confirm.',
      'Tab: next hero.  1 Attack · 2 Ability · 3 Wait.  Space: end turn.  Esc: cancel.',
      'Undo move works until the hero attacks. Abilities cool down over rounds.',
    ];
    lines.forEach((line, i) => text(ctx, line, 360, 196 + i * 34, 16, PALETTE.ink, 600));
    buttons.filter((b) => b.id === 'closeHelp').forEach((b) => drawOverlayButton(ctx, b));
  } else if (state.screen === 'victory' || state.screen === 'defeat') {
    const won = state.screen === 'victory';
    overlayCard(ctx, won ? '★ VICTORY ★' : 'The ford holds…', won ? PALETTE.tealDark : PALETTE.coralDark);
    if (won) {
      const stars = starsFor(state);
      text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), 640, 196, 44, PALETTE.gold, 900, 'center');
      wrap(ctx, state.mapIndex === 0
        ? 'The Warden falls at the shrine and the tide-glass hums again. But smoke is rising over the Ember Shrine — the guard has a second post, and it is already awake.'
        : 'Both shrines are quiet. The river runs clear, the glass sings, and five heroes walk home in the last of the light. Campaign complete!',
      380, 252, 520, 16.5, PALETTE.ink, 24, 600);
    } else {
      wrap(ctx, 'The last hero falls and the river keeps its silence. Use the forest for cover, keep Mira behind Bram, and never end a turn bunched beside the Warden.', 380, 230, 520, 16.5, PALETTE.ink, 24, 600);
    }
    const stats = [
      ['Rounds', `${state.round}`],
      ['Enemies defeated', `${state.enemiesDown} / ${state.map.enemies.length}`],
      ['Heroes standing', `${living(state.units, 'hero').length} / 5`],
      ['Heroes lost', `${state.heroesLost}`],
    ];
    stats.forEach(([k, v], i) => {
      const sx = 400 + (i % 2) * 260;
      const sy = 360 + Math.floor(i / 2) * 56;
      text(ctx, k, sx, sy, 13, '#8a6d2f', 900);
      text(ctx, v, sx, sy + 24, 24, PALETTE.ink, 900);
    });
    buttons.filter((b) => ['nextMap', 'playAgain'].includes(b.id)).forEach((b) => drawOverlayButton(ctx, b));
  }
}

function drawFloaters(ctx, state, now) {
  for (const f of state.floaters) {
    const age = (now - f.born) / 1100;
    if (age < 0 || age > 1) continue;
    const { px, py } = tileCenter(f.x, f.y);
    ctx.globalAlpha = 1 - age * age;
    text(ctx, f.text, px, py - 34 - age * 34, 21, f.color, 900, 'center');
    ctx.globalAlpha = 1;
  }
}

export function draw(ctx, state, overlays, now) {
  ctx.fillStyle = '#f3e8cd';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  drawTopBar(ctx, state);
  drawTurnOrder(ctx, state);
  // Board frame.
  ctx.fillStyle = PALETTE.deep;
  rr(ctx, boardX - 6, boardY - 6, COLS * tile + 12, ROWS * tile + 12, 12);
  ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y);
  drawOverlays(ctx, state, overlays);
  const sorted = living(state.units).slice().sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, now);
  drawFloaters(ctx, state, now);
  drawPanel(ctx, state);
  drawButtons(ctx, state);
  // Bottom hint strip.
  text(ctx, 'Click hero → blue move → red enemy = preview → click again to strike    ·    Tab next hero · Space end turn · H help · Esc cancel',
    16, 696, 14, '#5c4a22', 700);
  if (state.message) text(ctx, state.message, LAYOUT.width - 16, 696, 14, PALETTE.coralDark, 900, 'right');
  drawScreens(ctx, state);
}
