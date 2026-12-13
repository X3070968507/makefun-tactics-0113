// Enemy planning: every raider scores every tile it can reach against every
// action it could take from there — damage, kills, counterattack risk, terrain
// safety and focus on wounded heroes — then commits to the best plan.
import {
  abilityReady, clsOf, hitChance, inRange, living, manhattan, pathTo,
  previewDamage, reachable, terrainAt,
} from './state.js';

function strikeScore(game, unit, foe, fromX, fromY, scale = 1) {
  const ghost = { ...unit, x: fromX, y: fromY };
  const dmg = previewDamage(game, ghost, foe, scale);
  const expected = dmg * (hitChance(game, ghost, foe) / 100);
  let score = expected * 3;
  if (dmg >= foe.hp) score += 60;                       // secure the kill
  if (foe.hp < foe.maxHp * 0.4) score += 8;             // focus the wounded
  if (foe.cls === 'cleric' || foe.cls === 'mage') score += 6; // hunt soft targets
  // Counterattack risk if the foe survives and can reach back.
  if (dmg < foe.hp && inRange(foe, ghost)) {
    score -= previewDamage(game, foe, ghost, 0.5) * 2.2;
    if (previewDamage(game, foe, ghost, 0.5) >= unit.hp) score -= 50;
  }
  return score;
}

export function planActivation(game, unit) {
  const foes = living(game, unit.side === 'player' ? 'enemy' : 'player');
  const ability = clsOf(unit).ability;
  const canAbility = abilityReady(unit);
  let best = null;

  const consider = (node, action, score) => {
    // Prefer safer ground and shorter walks on ties; committing to an action
    // always beats camping, so battles cannot stall in a ruins standoff.
    const aggression = action.type === 'wait' ? 0 : 8;
    const total = score + aggression + terrainAt(node.x, node.y).def * 2 - node.cost * 0.4;
    if (!best || total > best.score) best = { node, path: pathTo(node), action, score: total };
  };

  for (const node of reachable(game, unit).values()) {
    const ghost = { ...unit, x: node.x, y: node.y };
    let acted = false;

    // Normal attacks from this tile.
    for (const foe of foes) {
      if (inRange(ghost, foe)) {
        consider(node, { type: 'attack', target: foe }, strikeScore(game, unit, foe, node.x, node.y));
        acted = true;
      }
    }

    if (canAbility) {
      if (ability.id === 'cleave') {
        const adjacent = foes.filter((f) => manhattan(ghost, f) === 1);
        if (adjacent.length >= 2 || (adjacent.length === 1 && previewDamage(game, ghost, adjacent[0], 0.7) >= adjacent[0].hp)) {
          const s = adjacent.reduce((sum, f) => sum + strikeScore(game, unit, f, node.x, node.y, 0.7), 0);
          consider(node, { type: 'ability', target: null }, s + 4);
          acted = true;
        }
      } else if (ability.id === 'volley' || ability.id === 'nova') {
        const scale = ability.id === 'volley' ? 0.6 : 0.75;
        for (const foe of foes) {
          if (!inRange(ghost, foe, ability.range)) continue;
          const splash = foes.filter((f) => manhattan(foe, f) <= 1);
          const s = splash.reduce((sum, f) => sum + strikeScore(game, unit, f, node.x, node.y, scale), 0);
          if (splash.length >= 2) consider(node, { type: 'ability', target: { x: foe.x, y: foe.y } }, s + 4);
        }
      } else if (ability.id === 'curse') {
        for (const foe of foes) {
          if (inRange(ghost, foe, ability.range) && foe.curse <= 0) {
            consider(node, { type: 'ability', target: foe }, 26 + clsOf(foe).atk);
            acted = true;
          }
        }
      } else if (ability.id === 'mend') {
        for (const ally of living(game, unit.side)) {
          const missing = ally.maxHp - ally.hp;
          if (missing >= 6 && inRange(ghost, ally, ability.range)) {
            consider(node, { type: 'ability', target: ally }, 18 + Math.min(13, missing) * 2.4);
            acted = true;
          }
        }
      } else if (ability.id === 'drain') {
        for (const foe of foes) {
          if (inRange(ghost, foe, ability.range)) {
            const bonus = unit.hp < unit.maxHp * 0.6 ? 14 : 2;
            consider(node, { type: 'ability', target: foe }, strikeScore(game, unit, foe, node.x, node.y) + bonus);
            acted = true;
          }
        }
      }
    }

    if (!acted) {
      // No shot from here: close the distance to the nearest foe, but ranged
      // units keep their preferred standoff instead of walking into melee.
      const nearest = Math.min(...foes.map((f) => manhattan(ghost, f)));
      const ideal = clsOf(unit).range[0] > 1 ? 3 : 1;
      const gap = Math.abs(nearest - ideal);
      consider(node, { type: 'wait' }, 10 - gap * 4 - nearest);
    }
  }

  // Dash-extended reach: if nothing can be hit, a dasher re-plans with +4 move.
  if (best && best.action.type === 'wait' && canAbility && ability.id === 'dash') {
    let dashBest = null;
    for (const node of reachable(game, unit, 4).values()) {
      const ghost = { ...unit, x: node.x, y: node.y };
      for (const foe of foes) {
        if (inRange(ghost, foe)) {
          const s = strikeScore(game, unit, foe, node.x, node.y) - 2;
          if (!dashBest || s > dashBest.score) dashBest = { node, path: pathTo(node), action: { type: 'dash-attack', target: foe }, score: s };
        }
      }
    }
    if (dashBest) return dashBest;
  }
  return best;
}
