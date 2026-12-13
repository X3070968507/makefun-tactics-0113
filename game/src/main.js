// Bannerfall controller: input, animation sequencing, enemy activations and
// the scripted screenshot scenes (?shot=1..4). Rules live in state.js, the
// raiders' planning in ai.js, all drawing in render.js.
import { planActivation } from './ai.js';
import { sfx, soundOn, toggleSound } from './audio.js';
import {
  abilityReady, activeUnit, advance, attack, clsOf, createGame, hitChance,
  inRange, key, living, log, manhattan, moveUnit, pathTo, previewDamage,
  rangeTiles, reachable, startActivation, unitAt, useAbility,
} from './state.js';
import { H, W, drawScene, tileAtPixel, tileCenter } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

let game, mode, active, budgetLeft, actedAction, abilityArmed, busy, generation;
let hover = null, cursor = { x: 2, y: 3 }, mouse = null, banner = null;
let floaters = [], particles = [], animPos = new Map(), lastButtons = [], lastReach = null;
let hint = '';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function reset(newSeed) {
  generation = (generation || 0) + 1;
  game = createGame(newSeed);
  mode = 'title';
  active = activeUnit(game);
  budgetLeft = clsOf(active).move;
  actedAction = false;
  abilityArmed = false;
  busy = false;
  floaters = []; particles = []; animPos = new Map(); banner = null;
  hover = null;
  cursor = { x: active.x, y: active.y };
  updateHint();
  announce(`${active.name} to act.`);
}

function announce(msg) { if (statusEl) statusEl.textContent = msg; }

function updateHint() {
  if (game.over) { hint = game.over === 'victory' ? 'Victory! Press R to play again.' : 'Defeat. Press R to try again.'; return; }
  if (!active) { hint = ''; return; }
  if (active.side === 'enemy') { hint = `${active.name} is plotting… watch the raiders move.`; return; }
  if (abilityArmed) { hint = `Choose a target for ${clsOf(active).ability.name}. Esc cancels.`; return; }
  const bits = [];
  if (budgetLeft > 0) bits.push(`click a blue tile to move (${budgetLeft} left)`);
  if (!actedAction) bits.push('click a foe in the red range to strike');
  if (!actedAction && abilityReady(active)) bits.push(`Q: ${clsOf(active).ability.name}`);
  bits.push('E: end turn');
  hint = `${active.name}'s activation — ${bits.join(' · ')}.`;
}

function showBanner(text, ms = 1300) {
  banner = { text, until: performance.now() + ms };
}

function addFloater(unit, textValue, color, size = 22) {
  const { px, py } = tileCenter(unit.x, unit.y);
  floaters.push({ x: px, y: py - 46, text: textValue, color, size, life: 1.4 });
}

function burst(unit, color, n = 16) {
  const { px, py } = tileCenter(unit.x, unit.y);
  for (let i = 0; i < n; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 0.6 + Math.random() * 2.2;
    particles.push({
      x: px, y: py - 18, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.2,
      r: 2 + Math.random() * 3, color, life: 0.7 + Math.random() * 0.5,
    });
  }
}

async function playEvents(events, gen) {
  for (const ev of events) {
    if (gen !== generation) return;
    if (ev.type === 'ability') {
      addFloater(ev.unit, `✦ ${ev.ability.name}`, '#e6c2f5', 20);
      burst(ev.unit, '#c98fe0', 12);
      sfx.ability();
      await sleep(420);
    } else if (ev.type === 'hit' || ev.type === 'crit') {
      addFloater(ev.defender, `-${ev.dmg}${ev.type === 'crit' ? ' CRIT!' : ''}`, ev.type === 'crit' ? '#ffb347' : '#ffffff', ev.type === 'crit' ? 30 : 24);
      burst(ev.defender, ev.type === 'crit' ? '#ffb347' : '#e04f39');
      if (ev.type === 'crit') sfx.crit(); else sfx.hit();
      await sleep(430);
    } else if (ev.type === 'miss') {
      addFloater(ev.defender, 'MISS', '#b8ab90', 19);
      sfx.miss();
      await sleep(340);
    } else if (ev.type === 'kill') {
      addFloater(ev.defender, '☠ FALLEN', '#ff8a75', 24);
      burst(ev.defender, '#f2c14e', 26);
      sfx.kill();
      await sleep(520);
    } else if (ev.type === 'heal') {
      addFloater(ev.target, `+${ev.amount} HP`, '#95e06a', 22);
      burst(ev.target, '#95e06a', 14);
      sfx.heal();
      await sleep(420);
    } else if (ev.type === 'curse') {
      addFloater(ev.target, '☠ CURSED', '#d291ff', 21);
      burst(ev.target, '#9b59d0', 16);
      await sleep(420);
    } else if (ev.type === 'dash') {
      addFloater(ev.unit, '💨 DASH +4', '#a8dadc', 20);
      sfx.move();
      await sleep(300);
    }
  }
}

async function animateMove(unit, path, gen) {
  if (!path || path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = tileCenter(path[i - 1].x, path[i - 1].y);
    const to = tileCenter(path[i].x, path[i].y);
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      if (gen !== generation) return;
      animPos.set(unit.id, {
        px: from.px + (to.px - from.px) * (s / steps),
        py: from.py + (to.py - from.py) * (s / steps) - Math.sin((s / steps) * Math.PI) * 7,
      });
      await sleep(16);
    }
  }
  animPos.delete(unit.id);
}

async function animateLunge(unit, target, gen) {
  const from = tileCenter(unit.x, unit.y);
  const to = tileCenter(target.x, target.y);
  for (let s = 1; s <= 5; s++) {
    if (gen !== generation) return;
    const k = Math.sin((s / 5) * Math.PI) * 0.32;
    animPos.set(unit.id, { px: from.px + (to.px - from.px) * k, py: from.py + (to.py - from.py) * k });
    await sleep(18);
  }
  animPos.delete(unit.id);
}

function beginActivation(unit) {
  active = unit;
  budgetLeft = clsOf(unit).move;
  actedAction = false;
  abilityArmed = false;
  cursor = { x: unit.x, y: unit.y };
  updateHint();
  announce(`${unit.name} (${clsOf(unit).title}) to act.`);
}

async function finishActivation(gen) {
  if (game.over) return endBattle();
  const roundBefore = game.round;
  const next = advance(game);
  if (game.over) return endBattle();
  if (!next) return;
  if (game.round !== roundBefore) showBanner(`— Round ${game.round} —`);
  beginActivation(next);
  sfx.turn();
  if (next.side === 'enemy') await runEnemy(gen);
}

function endBattle() {
  mode = 'over';
  busy = false;
  updateHint();
  if (game.over === 'victory') sfx.victory(); else sfx.defeat();
  announce(game.over === 'victory' ? 'Victory!' : 'Defeat.');
}

async function maybeAutoEnd(gen) {
  updateHint();
  if (game.over) { endBattle(); return; }
  if (actedAction && budgetLeft <= 0) {
    await sleep(260);
    if (gen === generation) await finishActivation(gen);
  }
}

async function playerMove(node) {
  const gen = generation;
  busy = true;
  const path = pathTo(node);
  const cost = node.cost;
  await animateMove(active, path, gen);
  if (gen !== generation) return;
  moveUnit(game, active, node.x, node.y);
  budgetLeft -= cost;
  log(game, `${active.name} moves to ${clsOf(active).title === 'Vale Archer' ? 'a firing spot' : 'new ground'}.`, 'info');
  busy = false;
  await maybeAutoEnd(gen);
}

async function playerAttack(defender) {
  const gen = generation;
  busy = true;
  await animateLunge(active, defender, gen);
  const events = attack(game, active, defender);
  actedAction = true;
  await playEvents(events, gen);
  if (gen !== generation) return;
  busy = false;
  await maybeAutoEnd(gen);
}

async function playerAbility(target) {
  const gen = generation;
  const ability = clsOf(active).ability;
  busy = true;
  abilityArmed = false;
  const events = useAbility(game, active, target);
  if (ability.id === 'dash') budgetLeft += 4;
  else actedAction = true;
  await playEvents(events, gen);
  if (gen !== generation) return;
  busy = false;
  await maybeAutoEnd(gen);
}

async function runEnemy(gen) {
  busy = true;
  while (gen === generation && active && active.side === 'enemy' && !game.over && mode === 'play') {
    const unit = active;
    showBanner(`${unit.name} — ${clsOf(unit).title}`, 950);
    await sleep(620);
    if (gen !== generation) return;
    const plan = planActivation(game, unit);
    if (plan) {
      if (plan.action.type === 'dash-attack') {
        const dashEvents = useAbility(game, unit, null);
        await playEvents(dashEvents, gen);
      }
      if (plan.path.length > 1) {
        await animateMove(unit, plan.path, gen);
        if (gen !== generation) return;
        moveUnit(game, unit, plan.node.x, plan.node.y);
        await sleep(140);
      }
      const action = plan.action;
      if (action.type === 'attack' || action.type === 'dash-attack') {
        if (action.target.alive && inRange(unit, action.target)) {
          await animateLunge(unit, action.target, gen);
          await playEvents(attack(game, unit, action.target), gen);
        }
      } else if (action.type === 'ability') {
        await playEvents(useAbility(game, unit, action.target), gen);
      } else {
        log(game, `${unit.name} waits, watching.`, 'info');
      }
    }
    await sleep(300);
    if (gen !== generation) return;
    if (game.over) { endBattle(); return; }
    const roundBefore = game.round;
    const next = advance(game);
    if (game.over) { endBattle(); return; }
    if (!next) break;
    if (game.round !== roundBefore) showBanner(`— Round ${game.round} —`);
    beginActivation(next);
  }
  busy = false;
  updateHint();
}

function startBattle() {
  if (mode !== 'title') return;
  mode = 'play';
  showBanner(`Round 1 — ${active.name} acts first!`, 1500);
  sfx.turn();
  updateHint();
  if (active.side === 'enemy') runEnemy(generation);
}

// ---------- input ----------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

function pressButton(id) {
  if (id === 'begin') startBattle();
  else if (id === 'help') { if (mode === 'play') mode = 'help'; }
  else if (id === 'close-help') mode = 'play';
  else if (id === 'sound') { toggleSound(); }
  else if (id === 'restart' || id === 'again') { reset(seed + Math.floor(Math.random() * 100000)); if (id === 'again') startBattle(); }
  else if (id === 'ability') armAbility();
  else if (id === 'end') endTurn();
}

function armAbility() {
  if (mode !== 'play' || busy || !active || active.side !== 'player' || actedAction || !abilityReady(active)) return;
  const ability = clsOf(active).ability;
  sfx.select();
  if (ability.id === 'cleave' || ability.id === 'dash') playerAbility(null);
  else { abilityArmed = true; updateHint(); }
}

function endTurn() {
  if (mode !== 'play' || busy || !active || active.side !== 'player' || game.over) return;
  abilityArmed = false;
  log(game, `${active.name} ends their activation.`, 'info');
  finishActivation(generation);
}

function clickTile(tile) {
  if (mode !== 'play' || busy || !active || active.side !== 'player' || game.over) return;
  cursor = { ...tile };
  const occ = unitAt(game, tile.x, tile.y);
  if (abilityArmed) {
    const ability = clsOf(active).ability;
    if (ability.id === 'mend') {
      if (occ && occ.side === 'player' && inRange(active, occ, ability.range)) { playerAbility(occ); return; }
      hint = 'Mend needs an ally within 2 tiles. Esc cancels.';
      return;
    }
    if (inRange(active, tile, ability.range)) { playerAbility({ x: tile.x, y: tile.y }); return; }
    hint = `${ability.name} must target a tile in the purple range. Esc cancels.`;
    return;
  }
  if (occ && occ.side === 'enemy') {
    if (actedAction) { hint = `${active.name} has already acted — move or press E to end.`; return; }
    if (inRange(active, occ)) { playerAttack(occ); return; }
    hint = `${occ.name} is out of ${active.name}'s range (${clsOf(active).range.join('–')}). Move closer first.`;
    return;
  }
  if (budgetLeft > 0 && lastReach) {
    const node = lastReach.get(key(tile.x, tile.y));
    if (node && node.cost > 0) { playerMove(node); return; }
  }
  if (occ) hint = `${occ.name}, ${clsOf(occ).title} — ${occ.hp}/${occ.maxHp} HP.`;
}

canvas.addEventListener('mousemove', (event) => {
  mouse = canvasPos(event);
  hover = tileAtPixel(mouse.x, mouse.y);
});
canvas.addEventListener('mouseleave', () => { mouse = null; hover = null; });
canvas.addEventListener('click', (event) => {
  const pos = canvasPos(event);
  const button = lastButtons.find((b) => b.enabled && pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  if (button) { pressButton(button.id); return; }
  const tile = tileAtPixel(pos.x, pos.y);
  if (tile) clickTile(tile);
});
canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (abilityArmed) { abilityArmed = false; updateHint(); }
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) event.preventDefault();
  if (mode === 'title' && (k === 'enter' || k === ' ')) { startBattle(); return; }
  if (k === 'h') { if (mode === 'play') mode = 'help'; else if (mode === 'help') mode = 'play'; return; }
  if (k === 'm') { toggleSound(); return; }
  if (k === 'r') { reset(seed + Math.floor(Math.random() * 100000)); startBattle(); return; }
  if (mode !== 'play') return;
  if (k === 'escape') { abilityArmed = false; updateHint(); return; }
  if (k === 'q') { armAbility(); return; }
  if (k === 'e') { endTurn(); return; }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    cursor = {
      x: Math.max(0, Math.min(10, cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(7, cursor.y + moves[k][1])),
    };
    hover = { ...cursor };
    return;
  }
  if (k === 'enter' || k === ' ') clickTile({ ...cursor });
});

// ---------- view ----------
function buildView() {
  const playerTurn = mode === 'play' && active && active.side === 'player' && !busy && !game.over;
  lastReach = playerTurn && budgetLeft > 0 && !abilityArmed
    ? reachable(game, active, budgetLeft - clsOf(active).move)
    : null;
  const hoverUnit = hover ? unitAt(game, hover.x, hover.y) : null;
  let preview = null;
  if (playerTurn && !actedAction && !abilityArmed && hoverUnit && hoverUnit.side === 'enemy' && inRange(active, hoverUnit)) {
    const dmg = previewDamage(game, active, hoverUnit);
    preview = {
      attacker: active, defender: hoverUnit, dmg,
      hit: hitChance(game, active, hoverUnit),
      kill: dmg >= hoverUnit.hp,
      counter: hoverUnit.hp > dmg && inRange(hoverUnit, active) ? previewDamage(game, hoverUnit, active, 0.5) : null,
    };
  }
  let abilityTiles = null;
  if (abilityArmed && active) {
    const ability = clsOf(active).ability;
    abilityTiles = rangeTiles(active.x, active.y, ability.range);
    if (hover && inRange(active, hover, ability.range) && (ability.id === 'volley' || ability.id === 'nova')) {
      abilityTiles = [{ x: hover.x, y: hover.y }, ...[[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: hover.x + dx, y: hover.y + dy }))
        .filter((t) => t.x >= 0 && t.y >= 0 && t.x < 11 && t.y < 8)];
    }
  }
  let pathPreview = null;
  if (lastReach && hover) {
    const node = lastReach.get(key(hover.x, hover.y));
    if (node && node.cost > 0) pathPreview = pathTo(node);
  }
  return {
    game, mode, active, hover, cursor: mode === 'play' ? cursor : null, mouse,
    reach: lastReach,
    rangeTiles: playerTurn && !actedAction && !abilityArmed ? rangeTiles(active.x, active.y, clsOf(active).range) : null,
    abilityTiles, pathPreview, preview,
    panelUnit: hoverUnit || active,
    floaters, particles, animPos, banner, hint,
    abilityArmed, actedAction, busy, soundOn, buttons: [],
  };
}

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  for (const f of floaters) { f.y -= dt * 34; f.life -= dt; }
  floaters = floaters.filter((f) => f.life > 0);
  for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += dt * 3.2; p.life -= dt; }
  particles = particles.filter((p) => p.life > 0);
  const view = buildView();
  drawScene(ctx, view, now);
  lastButtons = view.buttons;
  requestAnimationFrame(frame);
}

// ---------- screenshot scenes ----------
function place(name, x, y, hp) {
  const unit = game.units.find((u) => u.name === name);
  unit.x = x; unit.y = y;
  if (hp !== undefined) { unit.hp = hp; unit.alive = hp > 0; }
  return unit;
}

function setActive(name, actedNames = []) {
  for (const u of game.units) u.acted = actedNames.includes(u.name);
  const unit = game.units.find((u) => u.name === name);
  game.queue = [unit.id, ...game.queue.filter((id) => id !== unit.id)];
  game.turnIndex = 0;
  beginActivation(unit);
  return unit;
}

function setupShot(n) {
  mode = 'play';
  banner = null;
  if (n === 1) {
    // Opening: the knight's movement web and strike range over the vale.
    setActive('Ser Branna', ['Wren', 'The Pale One', 'Tomas']);
    hover = { x: 5, y: 3 };
    cursor = { x: 5, y: 3 };
    log(game, 'Wren darts ahead to scout the riverbank.', 'info');
    hint = "Ser Branna's activation — click a blue tile to move (4 left) · click a foe in the red range to strike · Q: Banner Cleave · E: end turn.";
  } else if (n === 2) {
    // Mid-battle: archer on high ground lining up a lethal preview.
    game.round = 3;
    place('Ser Branna', 4, 4, 24); place('Wren', 5, 5, 17); place('Tomas', 3, 2, 19);
    place('Ilya', 2, 6, 15); place('Sister Maude', 3, 4, 25);
    place('Ghor', 5, 3, 8); place('Magg', 8, 5, 30); place('Sable', 9, 2, 22);
    place('Mother Cinder', 8, 6, 21); place('The Pale One', 6, 4, 14); place('Rook', 7, 1, 20);
    setActive('Tomas', ['Wren', 'The Pale One']);
    hover = { x: 5, y: 3 }; cursor = { x: 5, y: 3 };
    log(game, 'Ser Branna hits Ghor for 9.', 'hit');
    log(game, 'Mother Cinder curses Ser Branna (−4 ATK).', 'curse');
    log(game, 'Sister Maude mends Wren (+11 HP).', 'heal');
    hint = "Tomas on high ground (+2 ATK) — Ghor is in range. Click to loose, or Q for Ember Volley.";
  } else if (n === 3) {
    // Ember Nova targeting: plus-shaped blast over two raiders, effects flying.
    game.round = 4;
    place('Ser Branna', 5, 4, 19); place('Wren', 6, 6, 12); place('Tomas', 3, 2, 19);
    place('Ilya', 5, 5, 13); place('Sister Maude', 3, 4, 21);
    place('Ghor', 6, 4, 16); place('Magg', 6, 5, 22); place('Sable', 9, 2, 22);
    place('Mother Cinder', 8, 6, 21); place('The Pale One', 6, 3, 9); place('Rook', 7, 1, 0);
    const ilya = setActive('Ilya', ['Wren', 'The Pale One', 'Tomas', 'Sable']);
    abilityArmed = true;
    hover = { x: 6, y: 4 }; cursor = { x: 6, y: 4 };
    log(game, 'Rook falls!', 'kill');
    log(game, 'The Pale One drains Wren for 3 HP.', 'heal');
    log(game, 'Ilya uses Ember Nova!', 'ability');
    floaters.push({ x: tileCenter(6, 4).px, y: tileCenter(6, 4).py - 58, text: '✦ Ember Nova', color: '#e6c2f5', size: 22, life: 30 });
    floaters.push({ x: tileCenter(6, 3).px, y: tileCenter(6, 3).py - 52, text: '-8', color: '#ffffff', size: 24, life: 30 });
    burst(game.units.find((u) => u.name === 'Ghor'), '#ffb347', 22);
    for (const p of particles) p.life = 30;
    hint = 'Choose a target for Ember Nova — the plus-shaped blast catches Ghor, Magg and The Pale One. Esc cancels.';
    void ilya;
  } else if (n === 4) {
    game.round = 6;
    place('Ser Branna', 7, 4, 17); place('Wren', 8, 5, 9); place('Tomas', 6, 2, 19);
    place('Ilya', 6, 6, 13); place('Sister Maude', 6, 4, 21);
    for (const name of ['Ghor', 'Magg', 'Sable', 'Mother Cinder', 'The Pale One', 'Rook']) place(name, 9, 3, 0);
    const stats = { 'Ser Branna': [2, 48], Wren: [1, 31], Tomas: [1, 36], Ilya: [2, 44], 'Sister Maude': [0, 12] };
    for (const u of game.units) if (stats[u.name]) { u.kills = stats[u.name][0]; u.dealt = stats[u.name][1]; }
    game.over = 'victory';
    mode = 'over';
    active = game.units[0];
    log(game, 'The vale is ours. The banner still flies!', 'end');
    hint = 'Victory! Press R to play again.';
  }
  updateHint();
  if (n === 1) hint = "Ser Branna's activation — click a blue tile to move (4 left) · click a foe in the red range to strike · Q: Banner Cleave · E: end turn.";
  if (n === 2) hint = "Tomas on high ground (+2 ATK) — Ghor is in range. Click to loose, or Q for Ember Volley.";
  if (n === 3) hint = 'Choose a target for Ember Nova — the plus-shaped blast catches Ghor, Magg and The Pale One. Esc cancels.';
}

reset(seed);
if (shot) setupShot(Number(shot));
window.__bannerfall = { get game() { return game; }, get mode() { return mode; } };
requestAnimationFrame(frame);
