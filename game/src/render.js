// Canvas rendering for Bannerfall: dusk valley board, hand-drawn unit figures,
// initiative strip, unit card, damage preview and battle log. All art is code.
import { COLS, MAP, OBJECTIVE, ROWS, TERRAIN } from './config.js';
import { clsOf, initiativeOrder, key, living, terrainAt, unitAt } from './state.js';

export const W = 1280;
export const H = 800;
export const BX = 24, BY = 128, TILE = 68;
export const tileCenter = (x, y) => ({ px: BX + x * TILE + TILE / 2, py: BY + y * TILE + TILE / 2 });
export function tileAtPixel(px, py) {
  const x = Math.floor((px - BX) / TILE), y = Math.floor((py - BY) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

const GOLD = '#f2c14e';
const INK = '#f5eedd';
const DIM = '#b8ab90';

function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, fill = 'rgba(24,20,32,0.92)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function text(ctx, str, x, y, size = 14, color = INK, align = 'left', weight = '400', font = 'Georgia, serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH = size + 4) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color);
      line = word; yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lineH;
}

export function drawButton(ctx, view, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hot = enabled && view.mouse && view.mouse.x >= x && view.mouse.x <= x + w && view.mouse.y >= y && view.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = !enabled ? 'rgba(70,64,80,0.7)' : opts.primary ? (hot ? '#ffcf5e' : GOLD) : hot ? 'rgba(90,76,120,0.95)' : 'rgba(52,44,72,0.95)';
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#8a6414' : 'rgba(242,193,78,0.6)';
  ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 5, opts.size || 15, !enabled ? '#8d8496' : opts.primary ? '#33240a' : INK, 'center', '700');
  view.buttons.push({ id, x, y, w, h, enabled });
}

// A little cloaked figure with class weapon; s = overall height in px.
export function drawFigure(ctx, unit, cx, baseY, s, t, opts = {}) {
  const c = clsOf(unit);
  const bob = opts.bob ? Math.sin(t / 280 + unit.id * 1.7) * s * 0.02 : 0;
  const y = baseY + bob;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  // cloak
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.30, y);
  ctx.quadraticCurveTo(cx - s * 0.34, y - s * 0.55, cx - s * 0.16, y - s * 0.78);
  ctx.lineTo(cx + s * 0.16, y - s * 0.78);
  ctx.quadraticCurveTo(cx + s * 0.34, y - s * 0.55, cx + s * 0.30, y);
  ctx.closePath();
  const grad = ctx.createLinearGradient(cx, y - s, cx, y);
  grad.addColorStop(0, c.cloak); grad.addColorStop(1, shade(c.cloak, -45));
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.stroke();
  // sash / trim
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.20, y - s * 0.42);
  ctx.lineTo(cx + s * 0.20, y - s * 0.58);
  ctx.lineTo(cx + s * 0.20, y - s * 0.44);
  ctx.lineTo(cx - s * 0.20, y - s * 0.28);
  ctx.closePath();
  ctx.fillStyle = c.trim; ctx.fill();
  // belt buckle
  ctx.fillStyle = GOLD;
  ctx.fillRect(cx - s * 0.05, y - s * 0.34, s * 0.10, s * 0.07);
  // head + hair/hood
  const hy = y - s * 0.88;
  ctx.beginPath(); ctx.arc(cx, hy, s * 0.155, 0, Math.PI * 2);
  ctx.fillStyle = c.skin; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, hy - s * 0.03, s * 0.165, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(cx, hy - s * 0.30, cx - s * 0.165, hy - s * 0.03);
  ctx.fillStyle = c.hair; ctx.fill();
  // eyes
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.arc(cx - s * 0.055, hy + s * 0.01, s * 0.018, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.055, hy + s * 0.01, s * 0.018, 0, Math.PI * 2); ctx.fill();
  drawWeapon(ctx, c.weapon, cx, y, s, c);
  ctx.restore();
}

function drawWeapon(ctx, weapon, cx, y, s, c) {
  ctx.save();
  ctx.lineCap = 'round';
  const hx = cx + s * 0.30, hy = y - s * 0.52; // hand
  if (weapon === 'sword' || weapon === 'dagger') {
    const len = weapon === 'sword' ? s * 0.52 : s * 0.34;
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + len * 0.55, hy - len * 0.85); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = s * 0.04;
    ctx.beginPath(); ctx.moveTo(hx - s * 0.07, hy + s * 0.02); ctx.lineTo(hx + s * 0.09, hy - s * 0.10); ctx.stroke();
    if (weapon === 'sword') { // shield on the other arm
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.42, y - s * 0.66); ctx.lineTo(cx - s * 0.16, y - s * 0.66);
      ctx.lineTo(cx - s * 0.18, y - s * 0.30); ctx.quadraticCurveTo(cx - s * 0.29, y - s * 0.16, cx - s * 0.40, y - s * 0.30);
      ctx.closePath();
      ctx.fillStyle = '#33507e'; ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = s * 0.025; ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(cx - s * 0.29, y - s * 0.47, s * 0.055, 0, Math.PI * 2); ctx.fill();
    }
  } else if (weapon === 'bow') {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = s * 0.04;
    ctx.beginPath(); ctx.arc(cx + s * 0.34, y - s * 0.55, s * 0.34, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = s * 0.014;
    const bx = cx + s * 0.34 + Math.cos(Math.PI * 0.62) * s * 0.34;
    ctx.beginPath(); ctx.moveTo(bx, y - s * 0.55 - Math.sin(Math.PI * 0.62) * s * 0.34);
    ctx.lineTo(bx, y - s * 0.55 + Math.sin(Math.PI * 0.62) * s * 0.34); ctx.stroke();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = s * 0.025;
    ctx.beginPath(); ctx.moveTo(cx + s * 0.05, y - s * 0.55); ctx.lineTo(cx + s * 0.55, y - s * 0.55); ctx.stroke();
  } else if (weapon === 'staff') {
    ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = s * 0.04;
    ctx.beginPath(); ctx.moveTo(hx, y - s * 0.05); ctx.lineTo(hx + s * 0.06, y - s * 1.02); ctx.stroke();
    const glow = ctx.createRadialGradient(hx + s * 0.06, y - s * 1.06, 1, hx + s * 0.06, y - s * 1.06, s * 0.20);
    glow.addColorStop(0, 'rgba(255,190,90,0.95)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(hx + s * 0.06, y - s * 1.06, s * 0.20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.arc(hx + s * 0.06, y - s * 1.06, s * 0.065, 0, Math.PI * 2); ctx.fill();
  } else if (weapon === 'mace') {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = s * 0.04;
    ctx.beginPath(); ctx.moveTo(hx, hy + s * 0.08); ctx.lineTo(hx + s * 0.16, hy - s * 0.30); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(hx + s * 0.18, hy - s * 0.36, s * 0.10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6414'; ctx.lineWidth = s * 0.02; ctx.stroke();
  } else if (weapon === 'axe') {
    ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.moveTo(hx - s * 0.05, hy + s * 0.16); ctx.lineTo(hx + s * 0.14, hy - s * 0.42); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hx + s * 0.14, hy - s * 0.46);
    ctx.quadraticCurveTo(hx + s * 0.44, hy - s * 0.40, hx + s * 0.40, hy - s * 0.12);
    ctx.quadraticCurveTo(hx + s * 0.24, hy - s * 0.22, hx + s * 0.13, hy - s * 0.18);
    ctx.closePath();
    ctx.fillStyle = '#b9c4cf'; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = s * 0.02; ctx.stroke();
  } else if (weapon === 'claw') {
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = s * 0.03;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(hx, hy + i * s * 0.05);
      ctx.quadraticCurveTo(hx + s * 0.24, hy + i * s * 0.09, hx + s * 0.34, hy + i * s * 0.13 - s * 0.04);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

const TILE_COLORS = {
  '.': ['#4a6b3a', '#52753f'], F: ['#33512f', '#385735'], H: ['#7a6a45', '#84744c'],
  W: ['#2b5d7a', '#2f6484'], R: ['#5d5a52', '#655f55'], S: ['#6b5d43', '#75664a'],
};

function drawTile(ctx, x, y, t) {
  const ch = MAP[y][x];
  const px = BX + x * TILE, py = BY + y * TILE;
  ctx.fillStyle = TILE_COLORS[ch][(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  // speckles
  for (let i = 0; i < 7; i++) {
    const sx = px + hash(x, y, i) * TILE, sy = py + hash(y, x, i + 9) * TILE;
    ctx.fillStyle = hash(x, y, i + 20) > 0.5 ? 'rgba(255,240,200,0.10)' : 'rgba(0,0,0,0.13)';
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (ch === 'F') {
    for (const [ox, oy, s] of [[18, 46, 30], [44, 40, 36], [32, 54, 26]]) {
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(px + ox - 2, py + oy - 6, 4, 10);
      for (let layer = 0; layer < 3; layer++) {
        const w = s * (1 - layer * 0.24), top = py + oy - s + layer * s * 0.26;
        ctx.beginPath();
        ctx.moveTo(px + ox - w / 2, top + s * 0.42);
        ctx.lineTo(px + ox, top);
        ctx.lineTo(px + ox + w / 2, top + s * 0.42);
        ctx.closePath();
        ctx.fillStyle = ['#1f4426', '#27572f', '#2f6b3a'][layer];
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,150,60,0.75)';
      ctx.beginPath(); ctx.arc(px + ox + 5, py + oy - s * 0.55, 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(60,45,25,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE + 6, 16 + i * 13, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 7, py + 16); ctx.lineTo(px + TILE / 2, py + 8); ctx.lineTo(px + TILE / 2 + 7, py + 16);
    ctx.closePath(); ctx.fill();
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(190,230,250,0.55)'; ctx.lineWidth = 2;
    for (let row = 0; row < 3; row++) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = px + 6 + i * 14, wy = py + 16 + row * 18 + Math.sin(t / 500 + x + i * 1.4 + row) * 2.5;
        if (i === 0) ctx.moveTo(wx, wy); else ctx.quadraticCurveTo(wx - 7, wy - 4, wx, wy);
      }
      ctx.stroke();
    }
  } else if (ch === 'R') {
    for (const [ox, hgt] of [[14, 34], [34, 22], [52, 40]]) {
      ctx.fillStyle = '#8d877b';
      ctx.fillRect(px + ox - 5, py + TILE - 12 - hgt, 10, hgt);
      ctx.fillStyle = '#a39c8e';
      ctx.fillRect(px + ox - 7, py + TILE - 14 - hgt, 14, 5);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + ox - 5, py + TILE - 12 - hgt, 10, hgt);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(px + 8, py + TILE - 12, TILE - 16, 5);
  } else if (ch === 'S') {
    const glow = ctx.createRadialGradient(px + TILE / 2, py + TILE / 2, 4, px + TILE / 2, py + TILE / 2, TILE * 0.62);
    glow.addColorStop(0, 'rgba(255,205,110,0.5)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 14); ctx.lineTo(px + TILE / 2, py + TILE - 14);
    ctx.moveTo(px + 18, py + TILE / 2); ctx.lineTo(px + TILE - 18, py + TILE / 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20,16,10,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawBackground(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1c1830');
  sky.addColorStop(0.45, '#33243d');
  sky.addColorStop(0.75, '#5a3542');
  sky.addColorStop(1, '#2a1e2e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // moon + stars
  for (let i = 0; i < 70; i++) {
    const sx = hash(i, 3, 1) * W, sy = hash(i, 7, 2) * 300;
    ctx.fillStyle = `rgba(255,246,220,${0.25 + hash(i, 1, 5) * 0.6})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  const moon = ctx.createRadialGradient(1185, 52, 6, 1185, 52, 70);
  moon.addColorStop(0, 'rgba(255,240,200,0.9)'); moon.addColorStop(0.25, 'rgba(255,230,180,0.35)'); moon.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = moon; ctx.fillRect(1100, 0, 180, 140);
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath(); ctx.arc(1185, 52, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200,180,150,0.5)';
  ctx.beginPath(); ctx.arc(1178, 46, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1192, 60, 3, 0, Math.PI * 2); ctx.fill();
  // far hills
  ctx.fillStyle = 'rgba(24,18,38,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 150);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 118 + Math.sin(x / 190) * 26 + hash(x, 2, 3) * 14);
  ctx.lineTo(W, 190); ctx.lineTo(0, 190); ctx.closePath(); ctx.fill();
  // drifting embers
  for (let i = 0; i < 26; i++) {
    const ex = (hash(i, 11, 4) * W + t / 60 * (0.4 + hash(i, 2, 8))) % W;
    const ey = H - ((hash(i, 5, 6) * H + t / 45) % H);
    ctx.fillStyle = `rgba(255,${140 + Math.floor(hash(i, 9, 9) * 70)},60,${0.35 + hash(i, 4, 4) * 0.4})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHeader(ctx, view) {
  const { game } = view;
  text(ctx, '⚑ BANNERFALL', 24, 40, 30, GOLD, 'left', '700');
  text(ctx, 'Ashen Vale Tactics', 268, 40, 17, DIM, 'left', '400');
  const heroes = living(game, 'player').length, raiders = living(game, 'enemy').length;
  text(ctx, `Round ${game.round}`, 560, 40, 20, INK, 'center', '700');
  text(ctx, `Heroes ${heroes}  ·  Raiders ${raiders}`, 700, 40, 16, DIM, 'center');
  drawButton(ctx, view, 'help', 884, 12, 84, 38, '? Help [H]', { size: 14 });
  drawButton(ctx, view, 'sound', 976, 12, 104, 38, view.soundOn ? '♪ Sound [M]' : '♪ Muted [M]', { size: 14 });
  drawButton(ctx, view, 'restart', 1088, 12, 112, 38, '↻ Restart [R]', { size: 14 });
}

function drawTurnStrip(ctx, view, t) {
  const { game, active } = view;
  panel(ctx, 24, 62, W - 48, 56, 'rgba(20,16,30,0.88)');
  text(ctx, 'TURN ORDER', 40, 84, 12, GOLD, 'left', '700');
  text(ctx, 'fastest acts first', 40, 102, 11, DIM);
  const order = initiativeOrder(game);
  const startX = 150, chipW = Math.min(96, (W - 48 - 140) / Math.max(order.length, 1));
  order.forEach((unit, i) => {
    const x = startX + i * chipW;
    const isActive = active && unit.id === active.id && !game.over;
    rr(ctx, x + 3, 68, chipW - 6, 44, 9);
    ctx.fillStyle = isActive ? 'rgba(242,193,78,0.28)' : unit.side === 'player' ? 'rgba(46,95,163,0.30)' : 'rgba(150,52,40,0.30)';
    ctx.fill();
    ctx.strokeStyle = isActive ? GOLD : unit.side === 'player' ? 'rgba(120,170,240,0.7)' : 'rgba(240,130,110,0.7)';
    ctx.lineWidth = isActive ? 2.5 : 1.2; ctx.stroke();
    if (unit.acted && !isActive) { ctx.fillStyle = 'rgba(10,8,16,0.55)'; rr(ctx, x + 3, 68, chipW - 6, 44, 9); ctx.fill(); }
    drawFigure(ctx, unit, x + 14, 109, 29, t, { dim: unit.acted && !isActive });
    const label = unit.name.replace(/^Ser |^Sister |^Mother |^The /, '').split(' ')[0];
    text(ctx, label, x + 33, 86, 11.5, isActive ? GOLD : INK, 'left', isActive ? '700' : '400');
    // hp mini bar
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x + 31, 92, chipW - 40, 6);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#7ec850' : '#e04f39';
    ctx.fillRect(x + 31, 92, (chipW - 40) * Math.max(0, unit.hp / unit.maxHp), 6);
    text(ctx, isActive ? '▶ ACTING' : unit.acted ? '✓ done' : `SPD ${clsOf(unit).speed}`, x + 31, 110, 10, isActive ? GOLD : DIM);
  });
}

function drawBoard(ctx, view, t) {
  const { game } = view;
  // frame
  rr(ctx, BX - 7, BY - 7, COLS * TILE + 14, ROWS * TILE + 14, 14);
  ctx.fillStyle = '#241b30'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, t);

  // movement reach
  if (view.reach) {
    for (const node of view.reach.values()) {
      const px = BX + node.x * TILE, py = BY + node.y * TILE;
      ctx.fillStyle = 'rgba(80,160,255,0.24)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(150,205,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      ctx.fillStyle = 'rgba(220,240,255,0.9)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // strike range: red frame over the movement wash
  if (view.rangeTiles) {
    for (const tile of view.rangeTiles) {
      const px = BX + tile.x * TILE, py = BY + tile.y * TILE;
      ctx.fillStyle = 'rgba(224,79,57,0.13)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,110,85,0.85)'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 4.5, py + 4.5, TILE - 9, TILE - 9);
    }
  }
  // ability target area
  if (view.abilityTiles) {
    for (const tile of view.abilityTiles) {
      const px = BX + tile.x * TILE, py = BY + tile.y * TILE;
      ctx.fillStyle = 'rgba(190,110,255,0.38)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(220,170,255,0.95)'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  // path preview
  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,230,160,0.95)'; ctx.lineWidth = 3.5; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    view.pathPreview.forEach((p, i) => {
      const { px, py } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // hover + keyboard cursor
  if (view.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(BX + view.hover.x * TILE + 2, BY + view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.strokeRect(BX + view.cursor.x * TILE + 5, BY + view.cursor.y * TILE + 5, TILE - 10, TILE - 10);
    ctx.setLineDash([]);
  }

  // units, back row first
  const units = living(game).slice().sort((a, b) => a.y - b.y);
  for (const unit of units) {
    const pos = view.animPos.get(unit.id) || tileCenter(unit.x, unit.y);
    const isActive = view.active && unit.id === view.active.id && !game.over;
    // shadow + team base
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(pos.px, pos.py + 24, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(pos.px, pos.py + 23, 23, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = unit.side === 'player' ? 'rgba(46,95,163,0.85)' : 'rgba(150,52,40,0.85)';
    ctx.fill();
    ctx.strokeStyle = unit.side === 'player' ? '#9cc4f5' : '#f0a08c'; ctx.lineWidth = 1.8; ctx.stroke();
    if (isActive) {
      const pulse = 26 + Math.sin(t / 180) * 3;
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(pos.px, pos.py + 23, pulse, pulse * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
      const bounce = Math.abs(Math.sin(t / 240)) * 6;
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(pos.px - 8, pos.py - 52 - bounce);
      ctx.lineTo(pos.px + 8, pos.py - 52 - bounce);
      ctx.lineTo(pos.px, pos.py - 42 - bounce);
      ctx.closePath(); ctx.fill();
    }
    drawFigure(ctx, unit, pos.px, pos.py + 24, 56, t, { bob: isActive, dim: unit.acted && !isActive });
    // hp bar
    const bw = 46, bx = pos.px - bw / 2, by = pos.py - 40;
    ctx.fillStyle = 'rgba(8,6,14,0.8)'; rr(ctx, bx - 1, by - 1, bw + 2, 9, 3); ctx.fill();
    ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#7ec850' : '#e04f39';
    if (unit.hp > 0) { rr(ctx, bx, by, bw * unit.hp / unit.maxHp, 7, 3); ctx.fill(); }
    text(ctx, `${unit.hp}`, pos.px, by - 3, 11, '#ffffff', 'center', '700', 'Verdana, sans-serif');
    if (unit.curse > 0) text(ctx, '☠', pos.px + 24, pos.py - 24, 15, '#d291ff', 'center');
    if (unit.cd <= 0 && !unit.acted) {
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(pos.px - 24, pos.py - 28, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  // particles + floaters
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of view.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.text, f.x, f.y, f.size || 22, f.color, 'center', '800', 'Verdana, sans-serif');
  }
  ctx.globalAlpha = 1;

  // footer strip under the board
  panel(ctx, BX - 7, BY + ROWS * TILE + 18, COLS * TILE + 14, 92, 'rgba(20,16,30,0.88)');
  text(ctx, '🎯 ' + OBJECTIVE, BX + 12, BY + ROWS * TILE + 46, 16, GOLD, 'left', '700');
  wrap(ctx, view.hint || '', BX + 12, BY + ROWS * TILE + 72, COLS * TILE - 24, 14.5, INK, 20);
}

function statBox(ctx, x, y, w, label, value, color = INK) {
  rr(ctx, x, y, w, 44, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.3)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, label, x + w / 2, y + 16, 10.5, DIM, 'center', '700');
  text(ctx, value, x + w / 2, y + 37, 18, color, 'center', '700');
}

function drawSidePanel(ctx, view, t) {
  const { game } = view;
  const x = 792, w = W - x - 24;
  panel(ctx, x, BY - 7, w, H - BY - 17);
  const unit = view.panelUnit;
  if (!unit) return;
  const c = clsOf(unit);
  const isActive = view.active && unit.id === view.active.id;
  // portrait medallion
  const cx = x + 62, cy = BY + 58;
  const medallion = ctx.createRadialGradient(cx, cy - 10, 8, cx, cy, 58);
  medallion.addColorStop(0, unit.side === 'player' ? '#3a5a8f' : '#7a3a34');
  medallion.addColorStop(1, '#1c1628');
  ctx.beginPath(); ctx.arc(cx, cy, 54, 0, Math.PI * 2);
  ctx.fillStyle = medallion; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.clip();
  drawFigure(ctx, unit, cx, cy + 50, 96, t, { bob: isActive });
  ctx.restore();
  text(ctx, unit.name, x + 132, BY + 34, 25, isActive ? GOLD : INK, 'left', '700');
  text(ctx, c.title + (unit.side === 'player' ? '  ·  Hero' : '  ·  Ash-raider'), x + 132, BY + 58, 15, unit.side === 'player' ? '#9cc4f5' : '#f0a08c');
  wrap(ctx, c.desc, x + 132, BY + 80, w - 150, 13.5, DIM, 17);
  // hp bar
  const hx = x + 24, hw = w - 48, hy = BY + 128;
  text(ctx, `HP  ${unit.hp} / ${unit.maxHp}`, hx, hy - 6, 14, INK, 'left', '700');
  if (unit.curse > 0) text(ctx, `☠ Cursed −4 ATK (${unit.curse} rd)`, x + w - 24, hy - 6, 13, '#d291ff', 'right', '700');
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, hx, hy, hw, 16, 7); ctx.fill();
  const hpGrad = ctx.createLinearGradient(hx, 0, hx + hw, 0);
  hpGrad.addColorStop(0, unit.hp / unit.maxHp > 0.35 ? '#5da83c' : '#c23a28');
  hpGrad.addColorStop(1, unit.hp / unit.maxHp > 0.35 ? '#95e06a' : '#f0684f');
  ctx.fillStyle = hpGrad;
  if (unit.hp > 0) { rr(ctx, hx, hy, hw * unit.hp / unit.maxHp, 16, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(242,193,78,0.5)'; rr(ctx, hx, hy, hw, 16, 7); ctx.stroke();

  const rangeLabel = c.range[0] === c.range[1] ? `${c.range[0]}` : `${c.range[0]}–${c.range[1]}`;
  const sw = (hw - 32) / 5;
  const sy = hy + 28;
  statBox(ctx, hx, sy, sw, 'ATK', `${c.atk}${unit.curse > 0 ? '−4' : ''}`, unit.curse > 0 ? '#d291ff' : INK);
  statBox(ctx, hx + (sw + 8), sy, sw, 'DEF', `${c.def}`);
  statBox(ctx, hx + 2 * (sw + 8), sy, sw, 'MOVE', `${c.move}`);
  statBox(ctx, hx + 3 * (sw + 8), sy, sw, 'SPEED', `${c.speed}`);
  statBox(ctx, hx + 4 * (sw + 8), sy, sw, 'RANGE', rangeLabel, '#f0a08c');

  // ability card
  const ay = sy + 58;
  rr(ctx, hx, ay, hw, 66, 10);
  ctx.fillStyle = unit.cd <= 0 ? 'rgba(122,59,143,0.35)' : 'rgba(255,255,255,0.05)'; ctx.fill();
  ctx.strokeStyle = unit.cd <= 0 ? '#c98fe0' : 'rgba(242,193,78,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `✦ ${c.ability.name}`, hx + 14, ay + 24, 17, unit.cd <= 0 ? '#e6c2f5' : DIM, 'left', '700');
  text(ctx, unit.cd <= 0 ? 'READY' : `cooldown ${unit.cd} rd`, hx + hw - 14, ay + 24, 13, unit.cd <= 0 ? '#95e06a' : DIM, 'right', '700');
  wrap(ctx, c.ability.blurb, hx + 14, ay + 46, hw - 28, 13.5, INK, 17);

  // action buttons (only meaningful on a hero activation)
  const by = ay + 78;
  const actor = view.active;
  const canAct = view.mode === 'play' && actor && actor.side === 'player' && !view.busy && !game.over;
  drawButton(ctx, view, 'ability', hx, by, hw * 0.58, 44,
    view.abilityArmed ? '✦ Click a target… (Esc cancels)' : `✦ ${actor ? clsOf(actor).ability.name : 'Ability'} [Q]`,
    { enabled: canAct && actor.cd <= 0 && !view.actedAction, size: 15 });
  drawButton(ctx, view, 'end', hx + hw * 0.62, by, hw * 0.38, 44, 'End Turn [E] ▸',
    { enabled: canAct, primary: true, size: 15 });

  // preview / terrain box
  const py = by + 58;
  rr(ctx, hx, py, hw, 92, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  if (view.preview) {
    const p = view.preview;
    text(ctx, `⚔ ${p.attacker.name} → ${p.defender.name}`, hx + 14, py + 26, 16, GOLD, 'left', '700');
    text(ctx, `Damage ${p.dmg}   ·   Hit ${p.hit}%${p.kill ? '   ·   ☠ LETHAL' : ''}`, hx + 14, py + 50, 15, p.kill ? '#ff8a75' : INK, 'left', '700');
    text(ctx, p.counter !== null ? `Counterattack: ${p.counter} damage back` : 'No counterattack (out of their range)', hx + 14, py + 74, 13.5, DIM);
  } else if (view.hover) {
    const terr = terrainAt(view.hover.x, view.hover.y);
    const occ = unitAt(game, view.hover.x, view.hover.y);
    text(ctx, `⛰ ${terr.name}`, hx + 14, py + 26, 16, GOLD, 'left', '700');
    wrap(ctx, terr.blurb, hx + 14, py + 50, hw - 28, 13.5, INK, 17);
    if (occ) text(ctx, `${occ.name} stands here — ${occ.hp}/${occ.maxHp} HP`, hx + 14, py + 82, 13.5, occ.side === 'player' ? '#9cc4f5' : '#f0a08c');
  } else {
    text(ctx, 'Hover a tile or foe for details.', hx + 14, py + 40, 14, DIM);
    text(ctx, 'Blue tiles = movement · red tint = strike range.', hx + 14, py + 64, 13, DIM);
  }

  // battle log
  const ly = py + 108;
  text(ctx, 'BATTLE LOG', hx, ly, 12, GOLD, 'left', '700');
  const colors = { hit: '#f5eedd', crit: '#ffb347', kill: '#ff8a75', heal: '#95e06a', ability: '#e6c2f5', miss: '#9a8fb0', counter: '#f0c48c', curse: '#d291ff', round: GOLD, end: GOLD, info: DIM };
  const lines = game.log.slice(-6);
  lines.forEach((entry, i) => {
    text(ctx, entry.text, hx, ly + 22 + i * 19, 13, colors[entry.kind] || DIM);
  });
  const legendY = BY + ROWS * 68 + 58;
  text(ctx, 'TERRAIN', hx, legendY, 12, GOLD, 'left', '700');
  const legend = [['#33512f', 'Emberwood +2 DEF'], ['#5d5a52', 'Ruins +3 DEF'], ['#7a6a45', 'High ground +2 ATK'], ['#6b5d43', 'Shrine heals 4'], ['#2b5d7a', 'River: impassable']];
  legend.forEach(([color, label], i) => {
    const lx = hx + (i % 3) * (hw / 3), lyy = legendY + 14 + Math.floor(i / 3) * 22;
    ctx.fillStyle = color; rr(ctx, lx, lyy - 11, 14, 14, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.4)'; ctx.stroke();
    text(ctx, label, lx + 20, lyy, 11.5, DIM);
  });
}

function overlay(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(12,9,20,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, view, t) {
  overlay(ctx, 0.62);
  panel(ctx, 300, 120, 680, 560, 'rgba(26,20,40,0.96)');
  text(ctx, '⚑', W / 2, 205, 44, GOLD, 'center');
  text(ctx, 'BANNERFALL', W / 2, 262, 58, GOLD, 'center', '700');
  text(ctx, '— Ashen Vale Tactics —', W / 2, 296, 21, INK, 'center');
  wrap(ctx, 'Ash-raiders have crossed the river at dusk. Five heroes hold the vale: a knight, a scout, an archer, an ember mage and a dawn cleric. Out-think six raiders on a map of emberwood, ruins and high ground.', 370, 338, 540, 16, DIM, 22);
  const rules = [
    '▶  Units act in SPEED order — watch the turn strip.',
    '▶  Click blue tiles to move; click a foe in range to strike.',
    '▶  Hover a foe to preview damage, hit chance and counters.',
    '▶  Every hero has a special ability [Q]. Terrain is armour:',
    '      woods +2 DEF, ruins +3, high ground +2 ATK, shrine heals.',
    '▶  Keyboard: arrows/WASD cursor · Enter confirm · E end turn.',
  ];
  rules.forEach((line, i) => text(ctx, line, 380, 428 + i * 26, 15.5, INK));
  drawButton(ctx, view, 'begin', W / 2 - 150, 596, 300, 56, '⚔  Begin the Battle  [Enter]', { primary: true, size: 19 });
}

function drawHelp(ctx, view) {
  overlay(ctx, 0.78);
  panel(ctx, 290, 90, 700, 620, 'rgba(26,20,40,0.97)');
  text(ctx, 'How to Play', W / 2, 148, 36, GOLD, 'center', '700');
  const lines = [
    ['Goal', 'Defeat all six ash-raiders before your five heroes fall.'],
    ['Turn order', 'Every round, all units act once, fastest first (see the strip).'],
    ['Move', 'Click a blue tile (or move the gold cursor and press Enter).'],
    ['Attack', 'Click an enemy inside your red strike range. Hover first to'],
    ['', 'preview damage, hit % and the counterattack you will take.'],
    ['Ability [Q]', 'Cleave, volley, nova, mend, dash — then it cools down.'],
    ['End turn [E]', 'Finish the activation. You may move and act in any order.'],
    ['Terrain', 'Emberwood +2 DEF · Ruins +3 DEF · High ground +2 ATK/+1 DEF'],
    ['', 'Dawn shrine +2 DEF and heals 4 · River is impassable.'],
    ['Keys', 'Arrows/WASD cursor · Enter/Space confirm · Q ability · E end'],
    ['', 'H help · M sound · R restart · Esc cancel targeting.'],
    ['Raiders', 'Brutes cleave, the hexer curses (−4 ATK), the wraith drains'],
    ['', 'health, and their archer shoots over the river. Focus fire!'],
  ];
  lines.forEach(([head, body], i) => {
    if (head) text(ctx, head, 350, 196 + i * 30, 15.5, GOLD, 'left', '700');
    text(ctx, body, 490, 196 + i * 30, 15.5, INK);
  });
  drawButton(ctx, view, 'close-help', W / 2 - 110, 626, 220, 50, 'Back to Battle [H]', { primary: true, size: 16 });
}

function drawEnd(ctx, view, t) {
  const { game } = view;
  overlay(ctx, 0.66);
  panel(ctx, 320, 130, 640, 540, 'rgba(26,20,40,0.96)');
  const won = game.over === 'victory';
  text(ctx, won ? '🏆 VICTORY' : '☠ DEFEAT', W / 2, 212, 52, won ? GOLD : '#ff8a75', 'center', '700');
  text(ctx, won ? 'The banner still flies over the Ashen Vale.' : 'The banner has fallen. The vale remembers.', W / 2, 248, 18, INK, 'center');
  text(ctx, `Battle lasted ${game.round} round${game.round === 1 ? '' : 's'}`, W / 2, 280, 15, DIM, 'center');
  text(ctx, 'HERO', 420, 326, 13, GOLD, 'left', '700');
  text(ctx, 'HP LEFT', 640, 326, 13, GOLD, 'center', '700');
  text(ctx, 'KILLS', 750, 326, 13, GOLD, 'center', '700');
  text(ctx, 'DAMAGE', 850, 326, 13, GOLD, 'center', '700');
  game.units.filter((u) => u.side === 'player').forEach((u, i) => {
    const y = 356 + i * 36;
    drawFigure(ctx, u, 396, y + 4, 34, t, { dim: !u.alive });
    text(ctx, u.name + (u.alive ? '' : '  ✝'), 420, y, 16, u.alive ? INK : DIM);
    text(ctx, u.alive ? `${u.hp}/${u.maxHp}` : 'fallen', 640, y, 16, INK, 'center');
    text(ctx, `${u.kills}`, 750, y, 16, INK, 'center');
    text(ctx, `${u.dealt}`, 850, y, 16, INK, 'center');
  });
  drawButton(ctx, view, 'again', W / 2 - 150, 566, 300, 54, '↻  Play Again  [R]', { primary: true, size: 18 });
}

export function drawScene(ctx, view, t) {
  view.buttons = [];
  drawBackground(ctx, t);
  drawHeader(ctx, view);
  drawTurnStrip(ctx, view, t);
  drawBoard(ctx, view, t);
  drawSidePanel(ctx, view, t);
  if (view.banner && t < view.banner.until) {
    const remain = view.banner.until - t;
    ctx.globalAlpha = Math.min(1, remain / 350);
    panel(ctx, W / 2 - 260, 300, 520, 74, 'rgba(20,14,32,0.92)');
    text(ctx, view.banner.text, W / 2, 348, 30, GOLD, 'center', '700');
    ctx.globalAlpha = 1;
  }
  if (view.mode === 'title') drawTitle(ctx, view, t);
  else if (view.mode === 'help') drawHelp(ctx, view);
  else if (view.mode === 'over') drawEnd(ctx, view, t);
}

export { key as tileKey };
