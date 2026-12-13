// Pure battle rules for Bannerfall: initiative, movement, combat, abilities.
// No DOM here, so the same module can be unit-tested under Node.
import { CLASSES, COLS, MAP, ROSTER, ROWS, TERRAIN } from './config.js';
import { makeRng } from './rng.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const tileChar = (x, y) => MAP[y][x];

let nextId = 1;
export function createGame(seed = 7) {
  nextId = 1;
  const units = ROSTER.map((r) => {
    const c = CLASSES[r.cls];
    return {
      id: nextId++, name: r.name, cls: r.cls, side: r.side, x: r.x, y: r.y,
      hp: c.hp, maxHp: c.hp, cd: 0, curse: 0, acted: false, alive: true,
      kills: 0, dealt: 0,
    };
  });
  const game = {
    seed, rng: makeRng(seed), units, round: 1, queue: [], turnIndex: 0,
    log: [], over: null, startedAt: Date.now(),
  };
  beginRound(game);
  log(game, 'The ash-raiders cross the river. Hold the vale!');
  return game;
}

export function log(game, text, kind = 'info') {
  game.log.push({ text, kind, round: game.round });
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
}

export const unitAt = (game, x, y) => game.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const byId = (game, id) => game.units.find((u) => u.id === id) || null;
export const living = (game, side) => game.units.filter((u) => u.alive && (!side || u.side === side));
export const clsOf = (unit) => CLASSES[unit.cls];

// Initiative: fastest first; ties go to the player, then roster order.
export function initiativeOrder(game) {
  return living(game).slice().sort((a, b) =>
    clsOf(b).speed - clsOf(a).speed ||
    (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
}

export function beginRound(game) {
  for (const u of game.units) {
    u.acted = false;
    if (u.cd > 0) u.cd -= 1;
    if (u.curse > 0) u.curse -= 1;
  }
  game.queue = initiativeOrder(game).map((u) => u.id);
  game.turnIndex = 0;
}

export function activeUnit(game) {
  while (game.turnIndex < game.queue.length) {
    const u = byId(game, game.queue[game.turnIndex]);
    if (u && u.alive) return u;
    game.turnIndex += 1;
  }
  return null;
}

// Advance after an activation; returns the next unit, or null when the battle ended.
export function advance(game) {
  const done = activeUnit(game);
  if (done) done.acted = true;
  game.turnIndex += 1;
  checkEnd(game);
  if (game.over) return null;
  let next = activeUnit(game);
  if (!next) {
    game.round += 1;
    beginRound(game);
    log(game, `— Round ${game.round} —`, 'round');
    next = activeUnit(game);
  }
  if (next) startActivation(game, next);
  return next;
}

export function startActivation(game, unit) {
  const t = terrainAt(unit.x, unit.y);
  if (t.heal && unit.hp < unit.maxHp) {
    const healed = Math.min(t.heal, unit.maxHp - unit.hp);
    unit.hp += healed;
    log(game, `${unit.name} rests at the shrine (+${healed} HP).`, 'heal');
    return healed;
  }
  return 0;
}

export function checkEnd(game) {
  if (game.over) return game.over;
  if (living(game, 'enemy').length === 0) game.over = 'victory';
  else if (living(game, 'player').length === 0) game.over = 'defeat';
  if (game.over) log(game, game.over === 'victory' ? 'The vale is ours. The banner still flies!' : 'The banner has fallen…', 'end');
  return game.over;
}

// Dijkstra over terrain costs. Enemy-occupied tiles block; allies can be passed
// through but not stopped on. Returns Map key -> {x,y,cost,prev}.
export function reachable(game, unit, bonusMove = 0) {
  const budget = clsOf(unit).move + bonusMove;
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  seen.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(x, y);
      if (!t.pass) continue;
      const occ = unitAt(game, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(x, y);
      if (seen.has(k) && seen.get(k).cost <= cost) continue;
      const node = { x, y, cost, prev: cur };
      seen.set(k, node);
      frontier.push(node);
    }
  }
  // Cannot end on an occupied tile (except staying put).
  for (const [k, node] of [...seen]) {
    const occ = unitAt(game, node.x, node.y);
    if (occ && occ.id !== unit.id) seen.delete(k);
  }
  return seen;
}

export function pathTo(node) {
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
}

export function inRange(unit, target, range = clsOf(unit).range) {
  const d = manhattan(unit, target);
  return d >= range[0] && d <= range[1];
}

// Tiles a unit could strike from a given position (for range overlays).
export function rangeTiles(x, y, range) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= range[0] && d <= range[1]) tiles.push({ x: tx, y: ty });
  }
  return tiles;
}

export function effectiveAtk(game, unit) {
  let atk = clsOf(unit).atk;
  if (terrainAt(unit.x, unit.y).atk) atk += terrainAt(unit.x, unit.y).atk;
  if (unit.curse > 0) atk -= 4;
  return Math.max(1, atk);
}

export function effectiveDef(game, unit) {
  return clsOf(unit).def + terrainAt(unit.x, unit.y).def;
}

// Deterministic preview (before crit/miss rolls): what the UI promises.
export function previewDamage(game, attacker, defender, scale = 1) {
  let raw = effectiveAtk(game, attacker) * scale;
  if (attacker.cls === 'scout' && defender.hp < defender.maxHp) raw += 3;
  let def = effectiveDef(game, defender);
  if (attacker.cls === 'mage' || attacker.cls === 'hexer') def = Math.floor(def / 2);
  return Math.max(1, Math.round(raw - def));
}

export function hitChance(game, attacker, defender) {
  let chance = 90;
  if (tileChar(defender.x, defender.y) === 'F') chance -= 10;
  if (tileChar(defender.x, defender.y) === 'R') chance -= 5;
  if (clsOf(attacker).range[1] > 1 && manhattan(attacker, defender) === clsOf(attacker).range[1]) chance -= 5;
  return chance;
}

// Resolve one strike. Returns an event list the UI animates: hit/miss/crit/kill.
export function strike(game, attacker, defender, scale = 1, opts = {}) {
  const events = [];
  const chance = opts.sure ? 100 : hitChance(game, attacker, defender);
  if (game.rng() * 100 >= chance) {
    events.push({ type: 'miss', attacker, defender });
    log(game, `${attacker.name} misses ${defender.name}.`, 'miss');
    return events;
  }
  const crit = !opts.noCrit && game.rng() < 0.1;
  let dmg = previewDamage(game, attacker, defender, scale);
  if (crit) dmg = Math.round(dmg * 1.5);
  defender.hp -= dmg;
  attacker.dealt += dmg;
  events.push({ type: crit ? 'crit' : 'hit', attacker, defender, dmg });
  log(game, `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' — CRITICAL!' : ''}.`, crit ? 'crit' : 'hit');
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    attacker.kills += 1;
    events.push({ type: 'kill', attacker, defender });
    log(game, `${defender.name} falls!`, 'kill');
  }
  checkEnd(game);
  return events;
}

// A normal attack plus a counterattack when the defender survives in range.
export function attack(game, attacker, defender) {
  const events = strike(game, attacker, defender, 1);
  if (defender.alive && attacker.alive && inRange(defender, attacker) && !game.over) {
    log(game, `${defender.name} counterattacks!`, 'counter');
    events.push(...strike(game, defender, attacker, 0.5));
  }
  return events;
}

export function abilityReady(unit) { return unit.cd <= 0; }

// Apply a special ability. `target` is a unit (mend/curse/drain) or a tile {x,y}
// (volley/nova) or null (cleave/dash). Returns events; sets cooldown.
export function useAbility(game, unit, target) {
  const ability = clsOf(unit).ability;
  const events = [{ type: 'ability', unit, ability }];
  unit.cd = ability.cd + 1; // ticked down at each round start
  log(game, `${unit.name} uses ${ability.name}!`, 'ability');
  const foes = living(game).filter((u) => u.side !== unit.side);
  switch (ability.id) {
    case 'cleave':
      for (const foe of foes.filter((f) => manhattan(unit, f) === 1)) {
        events.push(...strike(game, unit, foe, 0.7, { noCrit: true }));
      }
      break;
    case 'volley': {
      const tiles = [{ x: target.x, y: target.y }, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))];
      for (const foe of foes.filter((f) => tiles.some((t) => t.x === f.x && t.y === f.y))) {
        events.push(...strike(game, unit, foe, 0.6, { noCrit: true }));
      }
      break;
    }
    case 'nova': {
      const tiles = [{ x: target.x, y: target.y }, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))];
      for (const foe of foes.filter((f) => tiles.some((t) => t.x === f.x && t.y === f.y))) {
        events.push(...strike(game, unit, foe, 0.75, { noCrit: true }));
      }
      break;
    }
    case 'mend': {
      const healed = Math.min(13, target.maxHp - target.hp);
      target.hp += healed;
      events.push({ type: 'heal', unit, target, amount: healed });
      log(game, `${unit.name} mends ${target.name} (+${healed} HP).`, 'heal');
      break;
    }
    case 'curse':
      target.curse = 2;
      events.push({ type: 'curse', unit, target });
      log(game, `${target.name} is cursed (−4 ATK, 2 rounds).`, 'curse');
      break;
    case 'drain': {
      const before = target.hp;
      events.push(...strike(game, unit, target, 1, { sure: true }));
      const drained = Math.floor((before - Math.max(0, target.hp)) / 2);
      if (drained > 0 && unit.alive) {
        unit.hp = Math.min(unit.maxHp, unit.hp + drained);
        events.push({ type: 'heal', unit, target: unit, amount: drained });
        log(game, `${unit.name} drains ${drained} HP.`, 'heal');
      }
      break;
    }
    case 'dash':
      events.push({ type: 'dash', unit });
      break;
    default:
      break;
  }
  checkEnd(game);
  return events;
}

export function moveUnit(game, unit, x, y) {
  unit.x = x; unit.y = y;
}
