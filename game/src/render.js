// Rendering: everything you see. Sky and light follow the day clock, beds and
// crops are drawn per stage so growth is visible between days, and the HUD
// carries the calendar strip, tool belt, seed pouch and harvest basket.

import {
  PAL, CROPS, GRID, BOARD, TILE, LAYOUT, TOOLS, WATER_MAX, COMBO_MULT_MAX,
} from './config.js';

export function setupCanvas(canvas) {
  canvas.width = 1280;
  canvas.height = 720;
  return { ctx: canvas.getContext('2d') };
}

// hit-test rectangles for the tool belt, shared with the input layer
export const slotRects = [];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, text, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

// ---------- sky, light, backdrop ----------

function skyColors(dayTime) {
  const t = dayTime;
  if (t < 0.06) return [PAL.skyNightTop, PAL.skyNightBot];
  if (t < 0.16) return [PAL.skyDuskTop, PAL.skyDuskBot];
  if (t < 0.85) return [PAL.skyDayTop, PAL.skyDayBot];
  if (t < 0.94) return [PAL.skyDuskTop, PAL.skyDuskBot];
  return [PAL.skyNightTop, PAL.skyNightBot];
}

function drawBackdrop(ctx, world, t) {
  const [top, bot] = skyColors(world.calendar.dayTime);
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, top);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);

  // sun / moon arc across the day
  const p = world.calendar.dayTime;
  const cx = 140 + p * 1050;
  const cy = 210 - Math.sin(p * Math.PI) * 150;
  const night = p < 0.06 || p > 0.94;
  ctx.save();
  if (night) {
    ctx.fillStyle = '#e8e4d8';
    ctx.beginPath(); ctx.arc(cx, 120, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = top; ctx.beginPath(); ctx.arc(cx - 9, 112, 18, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = PAL.gold;
    ctx.shadowColor = 'rgba(244,185,66,0.8)'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(cx, Math.max(46, cy), 26, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // distant hills and hedgerow behind the beds
  ctx.fillStyle = 'rgba(63,122,66,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.quadraticCurveTo(200, 110, 430, 175);
  ctx.quadraticCurveTo(660, 235, 880, 160);
  ctx.quadraticCurveTo(1080, 100, 1280, 170);
  ctx.lineTo(1280, 260); ctx.lineTo(0, 260); ctx.fill();
  if (world.calendar.weather === 'rain') {
    ctx.strokeStyle = 'rgba(120,160,200,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const rx = (i * 173 + t * 500) % 1300;
      const ry = (i * 97 + t * 700) % 720;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 16); ctx.stroke();
    }
  }
  // clouds on soft days
  if (world.calendar.weather !== 'sun') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const [wx, wy, s] of [[180, 80, 1.2], [620, 60, 1.5], [1020, 95, 1.1]]) {
      ctx.beginPath();
      ctx.arc(wx, wy, 24 * s, 0, Math.PI * 2);
      ctx.arc(wx + 26 * s, wy + 6, 18 * s, 0, Math.PI * 2);
      ctx.arc(wx - 26 * s, wy + 8, 16 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWell(ctx, t) {
  const { x, y } = LAYOUT.well;
  ctx.save();
  ctx.translate(x, y);
  // stone ring
  ctx.fillStyle = '#8f8b84';
  rr(ctx, -44, -26, 88, 52, 16); ctx.fill();
  ctx.fillStyle = '#a8a49c';
  rr(ctx, -38, -22, 76, 44, 13); ctx.fill();
  ctx.fillStyle = PAL.water;
  ctx.beginPath(); ctx.ellipse(0, -4, 30, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -4 + Math.sin(t * 3) * 2, 20, 6, 0, 0, Math.PI * 2); ctx.stroke();
  // posts and roof
  ctx.fillStyle = PAL.woodDark;
  ctx.fillRect(-40, -86, 7, 62); ctx.fillRect(33, -86, 7, 62);
  ctx.fillStyle = PAL.wood;
  ctx.beginPath(); ctx.moveTo(-52, -84); ctx.lineTo(0, -108); ctx.lineTo(52, -84); ctx.closePath(); ctx.fill();
  // bucket
  ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(0, -52); ctx.stroke();
  ctx.fillStyle = PAL.wood; rr(ctx, -8, -52, 16, 12, 3); ctx.fill();
  ctx.restore();
  label(ctx, 'well', x, y + 42, 13, PAL.ink, 'center');
}

// ---------- garden beds and crops ----------

function drawCrop(ctx, cell, t) {
  const x = BOARD.x + cell.x * TILE + TILE / 2;
  const y = BOARD.y + cell.y * TILE + TILE / 2 + 18;
  const sway = Math.sin(t * 1.6 + cell.x * 1.3 + cell.y) * 2.2;
  const crop = CROPS[cell.crop];
  if (!crop) return;
  ctx.save();
  ctx.translate(x, y);
  const s = cell.stage;

  if (s === 0) { // seeded: a dark mound and a hopeful dot
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 6, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (s === 1) { // sprout: two seed leaves
    ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -4 + sway * 0.4); ctx.stroke();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.ellipse(-6, -6 + sway * 0.4, 7, 3.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -5 + sway * 0.4, 7, 3.6, 0.5, 0, Math.PI * 2); ctx.fill();
  } else {
    // mid and mature silhouettes per crop, sway applied to tops
    drawMatureShape(ctx, crop, s, sway, t);
  }
  ctx.restore();
}

function drawMatureShape(ctx, crop, s, sway, t) {
  const leaf = crop.leaf, hue = crop.hue;
  ctx.lineCap = 'round';
  switch (crop.key) {
    case 'radish': {
      ctx.strokeStyle = leaf; ctx.lineWidth = 4;
      for (const a of [-0.5, 0, 0.5]) {
        ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(sway + a * 16, s === 3 ? -18 : -8); ctx.stroke();
      }
      if (s === 3) { ctx.fillStyle = hue; ctx.beginPath(); ctx.ellipse(0, 12, 11, 9, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'lettuce': {
      const R = s === 3 ? 22 : 13;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + sway * 0.04;
        ctx.fillStyle = i % 2 ? leaf : '#8fd06a';
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.4 - 2, R * 0.5, R * 0.34, a, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'carrot': {
      ctx.strokeStyle = leaf; ctx.lineWidth = 3;
      for (const a of [-0.7, -0.3, 0.1, 0.5]) {
        ctx.beginPath(); ctx.moveTo(0, 12);
        ctx.quadraticCurveTo(sway + a * 10, s === 3 ? -14 : -4, sway + a * 22, s === 3 ? -24 : -10);
        ctx.stroke();
      }
      if (s === 3) { ctx.fillStyle = hue; ctx.beginPath(); ctx.ellipse(0, 16, 9, 7, 0, Math.PI, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'tomato': {
      ctx.strokeStyle = '#5e7d3c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(sway, s === 3 ? -26 : -12); ctx.stroke();
      ctx.fillStyle = leaf;
      const H = s === 3 ? 26 : 12;
      for (const [dx, dy] of [[-10, -14], [10, -18], [-8, -4], [9, -6]]) {
        ctx.beginPath(); ctx.ellipse(dx + sway * 0.5, dy - H * 0.35, 8, 4.5, 0.6, 0, Math.PI * 2); ctx.fill();
      }
      if (s === 3) for (const [dx, dy] of [[-8, -10], [6, -18], [2, -4]]) {
        ctx.fillStyle = hue;
        ctx.beginPath(); ctx.arc(dx + sway * 0.5, dy, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.arc(dx + sway * 0.5 - 2, dy - 2, 2, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'sunflower': {
      const H = s === 3 ? 52 : 30;
      ctx.strokeStyle = '#4c7d3a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.quadraticCurveTo(sway * 0.5, 16 - H / 2, sway, 16 - H); ctx.stroke();
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.ellipse(-11, 16 - H * 0.45, 10, 5, -0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(11, 16 - H * 0.3, 10, 5, 0.7, 0, Math.PI * 2); ctx.fill();
      if (s === 3) {
        ctx.fillStyle = hue;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + t * 0.1;
          ctx.beginPath(); ctx.ellipse(sway + Math.cos(a) * 15, 16 - H + Math.sin(a) * 15, 8, 4, a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#7a5228';
        ctx.beginPath(); ctx.arc(sway, 16 - H, 10, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#b7d95a';
        ctx.beginPath(); ctx.arc(sway, 16 - H, 6, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    default: { // pumpkin: a vine with a swelling fruit
      ctx.strokeStyle = leaf; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-18, 14);
      ctx.quadraticCurveTo(0, s === 3 ? -6 : 2, sway + 14, s === 3 ? -14 : -4); ctx.stroke();
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.ellipse(-20, 10, 9, 5, -0.5, 0, Math.PI * 2); ctx.fill();
      if (s === 3) {
        ctx.fillStyle = hue;
        ctx.beginPath(); ctx.ellipse(sway + 2, 10, 26, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
        for (const dx of [-10, 0, 10]) {
          ctx.beginPath(); ctx.ellipse(sway + 2 + dx, 10, 6, 19, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = '#4c6d33';
        ctx.fillRect(sway - 3, -12, 7, 6);
      } else {
        ctx.fillStyle = '#9cc457';
        ctx.beginPath(); ctx.arc(sway + 8, -4, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawTile(ctx, cell, t, world) {
  const x = BOARD.x + cell.x * TILE;
  const y = BOARD.y + cell.y * TILE;
  // grass base for every tile
  ctx.fillStyle = (cell.x + cell.y) % 2 ? PAL.grass : PAL.grassLight;
  rr(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 10); ctx.fill();
  // tufts
  ctx.strokeStyle = PAL.grassDark; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const gx = x + 22 + i * 30, gy = y + 18 + ((i * 37 + cell.x * 13) % 60);
    ctx.beginPath(); ctx.moveTo(gx, gy + 6); ctx.lineTo(gx + 2, gy - 2); ctx.stroke();
  }
  if (cell.state === 'tilled' || cell.state === 'planted' || cell.state === 'wilted') {
    const wet = cell.moisture > 0.5;
    ctx.fillStyle = wet ? PAL.tilledWet : PAL.tilled;
    rr(ctx, x + 10, y + 10, TILE - 20, TILE - 20, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 26 + r * 22);
      ctx.lineTo(x + TILE - 16, y + 26 + r * 22);
      ctx.stroke();
    }
    if (wet) {
      ctx.fillStyle = 'rgba(90,140,90,0.25)';
      rr(ctx, x + 10, y + 10, TILE - 20, TILE - 20, 8); ctx.fill();
    }
  }
  if (cell.weed) {
    const wx = x + TILE - 26, wy = y + 26;
    ctx.strokeStyle = PAL.weed; ctx.lineWidth = 3;
    for (const a of [-0.4, 0, 0.4]) {
      ctx.beginPath(); ctx.moveTo(wx, wy + 14);
      ctx.quadraticCurveTo(wx + a * 14, wy, wx + a * 20, wy - 14 + Math.sin(t * 2 + a * 9) * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9de7a';
    ctx.beginPath(); ctx.arc(wx, wy - 16, 3, 0, Math.PI * 2); ctx.fill();
  }
  if (cell.state === 'planted') drawCrop(ctx, cell, t);
  if (cell.state === 'wilted') {
    const cx = x + TILE / 2, cy = y + TILE / 2 + 12;
    ctx.strokeStyle = '#9c7a4e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy + 8); ctx.lineTo(cx, cy - 10); ctx.stroke();
    ctx.fillStyle = '#b0926a';
    ctx.beginPath(); ctx.ellipse(cx - 6, cy - 8, 7, 4, 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 6, cy - 4, 7, 4, -0.8, 0, Math.PI * 2); ctx.fill();
  }
  // growth progress pip on planted beds
  if (cell.state === 'planted' && cell.stage < 3) {
    const frac = cell.progress % 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, x + TILE / 2 - 18, y + TILE - 14, 36, 5, 2.5); ctx.fill();
    ctx.fillStyle = PAL.good;
    rr(ctx, x + TILE / 2 - 18, y + TILE - 14, 36 * (cell.progress / CROPS[cell.crop].days), 5, 2.5); ctx.fill();
  }
  if (isMatureGlow(cell)) {
    ctx.strokeStyle = `rgba(255,236,160,${0.55 + Math.sin(t * 4 + cell.x) * 0.25})`;
    ctx.lineWidth = 3;
    rr(ctx, x + 6, y + 6, TILE - 12, TILE - 12, 10); ctx.stroke();
  }
}

function isMatureGlow(cell) { return cell.state === 'planted' && cell.stage >= 3; }

function drawCrow(ctx, world) {
  const crow = world.crow;
  if (!crow) return;
  const tile = world.grid[crow.tile];
  const x = BOARD.x + tile.x * TILE + TILE / 2;
  const y = BOARD.y + tile.y * TILE + TILE / 2 - 6 + (crow.hop ?? 0);
  if (crow.flying > 0) {
    ctx.save(); ctx.translate(x + (crow.flyX ?? 0), y + (crow.flyY ?? 0));
    ctx.fillStyle = PAL.crow;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(14, -6); ctx.lineTo(-8, 6); ctx.fill();
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PAL.crow;
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -7, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0a63c';
  ctx.beginPath(); ctx.moveTo(17, -7); ctx.lineTo(27, -4); ctx.lineTo(17, -2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(13, -9, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (crow.age > 6) {
    label(ctx, 'shoo it!', x, y - 26, 14, PAL.bad, 'center', '700');
  }
}

function drawBoard(ctx, world, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  rr(ctx, BOARD.x - 14, BOARD.y - 14, GRID.cols * TILE + 28, GRID.rows * TILE + 28, 18); ctx.fill();
  for (const cell of world.grid) drawTile(ctx, cell, t, world);
  drawCrow(ctx, world);
  // cursor
  const { x, y } = world.cursor;
  const cx = BOARD.x + x * TILE, cy = BOARD.y + y * TILE;
  ctx.strokeStyle = world.tool === 1 ? '#4a9ecf' : 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3.5;
  rr(ctx, cx + 4, cy + 4, TILE - 8, TILE - 8, 12); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  rr(ctx, cx + 7, cy + 7, TILE - 14, TILE - 14, 10); ctx.stroke();
}

// ---------- HUD: calendar strip, purse, tool belt, pouches ----------

function weatherIcon(ctx, w, x, y, r = 9) {
  if (w === 'sun') {
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
      ctx.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); ctx.stroke();
    }
  } else if (w === 'cloud') {
    ctx.fillStyle = '#dfe6ea';
    ctx.beginPath();
    ctx.arc(x - r * 0.6, y, r * 0.7, 0, Math.PI * 2);
    ctx.arc(x + r * 0.5, y - 2, r * 0.8, 0, Math.PI * 2);
    ctx.arc(x, y + 2, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#9fb4c6';
    ctx.beginPath();
    ctx.arc(x - r * 0.5, y - 2, r * 0.7, 0, Math.PI * 2);
    ctx.arc(x + r * 0.5, y - 3, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f9fd0'; ctx.lineWidth = 2;
    for (const dx of [-r * 0.5, r * 0.3]) {
      ctx.beginPath(); ctx.moveTo(x + dx, y + 5); ctx.lineTo(x + dx - 2, y + 11); ctx.stroke();
    }
  }
}

function drawTopBar(ctx, world, t) {
  const cal = world.calendar;
  ctx.fillStyle = 'rgba(43,34,26,0.82)';
  ctx.fillRect(0, 0, 1280, 64);

  // day clock arc
  ctx.strokeStyle = 'rgba(251,243,223,0.3)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(150, 32, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = cal.weather === 'rain' ? '#6f9fd0' : PAL.gold;
  ctx.beginPath(); ctx.arc(150, 32, 17, -Math.PI / 2, -Math.PI / 2 + cal.dayTime * Math.PI * 2); ctx.stroke();
  weatherIcon(ctx, cal.weather, 150, 32, 8);

  // season calendar strip: 12 cells, today in gold
  const cX = 236, cY = 10;
  label(ctx, `day ${cal.day} / ${cal.seasonDays}`, cX - 8, 40, 13, '#e8ddc4', 'right', '700');
  for (let d = 0; d < cal.seasonDays; d++) {
    const dx = cX + d * 33;
    const current = d === cal.day - 1;
    const past = d < cal.day - 1;
    ctx.fillStyle = current ? PAL.gold : past ? 'rgba(251,243,223,0.26)' : 'rgba(251,243,223,0.1)';
    rr(ctx, dx, cY, 28, 40, 6); ctx.fill();
    label(ctx, String(d + 1), dx + 14, cY + 15, 11, current ? PAL.ink : past ? '#8f8778' : '#b9ae96', 'center', '700');
    if (current) weatherIcon(ctx, cal.weather, dx + 14, cY + 27, 6);
    else if (past) {
      ctx.fillStyle = 'rgba(90,61,28,0.35)';
      ctx.beginPath(); ctx.arc(dx + 14, cY + 27, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // score (the season's earnings) and purse
  label(ctx, 'SCORE', 700, 24, 11, '#b8ac90', 'left', '700');
  label(ctx, String(world.score), 700, 50, 26, PAL.paper, 'left', '800');
  ctx.fillStyle = PAL.gold;
  ctx.beginPath(); ctx.arc(806, 33, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a8842c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(806, 33, 10, 0, Math.PI * 2); ctx.stroke();
  label(ctx, String(world.gold), 824, 40, 20, '#fbe9c0', 'left', '700');
  label(ctx, 'gold', 824, 22, 11, '#b8ac90');

  // watering-can charges
  for (let i = 0; i < WATER_MAX; i++) {
    ctx.fillStyle = i < world.water ? PAL.water : 'rgba(255,255,255,0.14)';
    rr(ctx, 900 + i * 17, 22, 11, 24, 3); ctx.fill();
  }
  label(ctx, 'can', 900, 58, 11, '#b8ac90');

  // weather + season ends note
  weatherIcon(ctx, cal.weather, 1100, 32, 12);
  label(ctx, cal.weather === 'rain' ? 'rain waters all beds' : 'water beds before dusk', 1126, 37, 13, '#cfc4a6');
  ctx.fillStyle = 'rgba(251,243,223,0.16)';
  ctx.fillRect(0, 62, 1280, 2);
}

function toolIcon(ctx, tool, x, y) {
  ctx.save();
  ctx.translate(x + 22, y + 22);
  const n = tool.key;
  if (n === 'hoe') {
    ctx.strokeStyle = '#7a5330'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(6, -8); ctx.stroke();
    ctx.fillStyle = '#b7b3aa';
    ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(14, -6); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
  } else if (n === 'can') {
    ctx.fillStyle = '#6fa8c9';
    rr(ctx, -10, -4, 20, 14, 4); ctx.fill();
    ctx.strokeStyle = '#6fa8c9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(10, -2, 8, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(17, 6); ctx.stroke();
  } else if (n.startsWith('seed')) {
    const crop = CROPS[Number(n.slice(4))];
    ctx.fillStyle = '#e6d3a7';
    rr(ctx, -10, -12, 20, 24, 3); ctx.fill();
    ctx.fillStyle = crop.hue;
    rr(ctx, -10, -12, 20, 8, 3); ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.arc(0, 4, 4, 0, Math.PI * 2); ctx.fill();
  } else { // harvest basket
    ctx.strokeStyle = '#7a5330'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a3784b';
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.lineTo(8, 11); ctx.lineTo(-8, 11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.good;
    ctx.beginPath(); ctx.arc(-4, -2, 4, 0, Math.PI * 2); ctx.arc(5, -2, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawToolBelt(ctx, world, t) {
  slotRects.length = 0;
  const bx = 16, by = 96;
  ctx.fillStyle = 'rgba(43,34,26,0.82)';
  rr(ctx, bx - 8, by - 12, 96, TOOLS.length * 58 + 24, 14); ctx.fill();
  label(ctx, 'tool belt', bx + 38, by - 1, 12, '#e8ddc4', 'center', '700');
  TOOLS.forEach((tool, i) => {
    const x = bx, y = by + 8 + i * 58;
    const selected = i === world.tool;
    ctx.fillStyle = selected ? 'rgba(244,185,66,0.95)' : 'rgba(251,243,223,0.14)';
    rr(ctx, x, y, 84, 50, 10); ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#fff6dd'; ctx.lineWidth = 2;
      rr(ctx, x + 1, y + 1, 82, 48, 10); ctx.stroke();
    }
    toolIcon(ctx, tool, x, y);
    label(ctx, tool.hotkey, x + 62, y + 18, 12, selected ? PAL.ink : '#d8cdb2', 'center', '700');
    if (tool.key === 'can') label(ctx, `${world.water}/${WATER_MAX}`, x + 58, y + 42, 12, selected ? PAL.ink : '#d8cdb2');
    else if (tool.key.startsWith('seed')) {
      const crop = CROPS[Number(tool.key.slice(4))];
      label(ctx, `${crop.cost}g`, x + 56, y + 42, 11, selected ? '#5a3d1c' : '#d8cdb2');
    }
    slotRects.push({ x: x - 12, y, w: 96, h: 50, index: i });
  });
}

function drawPouches(ctx, world) {
  // seed pouch + harvest basket along the bottom of the garden
  const y = 648;
  ctx.fillStyle = 'rgba(43,34,26,0.82)';
  rr(ctx, 210, y, 860, 58, 14); ctx.fill();
  label(ctx, 'seed pouch', 228, y + 22, 13, '#e8ddc4', 'left', '700');
  CROPS.forEach((crop, i) => {
    const x = 330 + i * 92;
    ctx.fillStyle = crop.hue;
    ctx.beginPath(); ctx.arc(x, y + 18, 7, 0, Math.PI * 2); ctx.fill();
    label(ctx, `${world.sown[crop.key] ?? 0} sown`, x, y + 44, 11, '#cfc4a6', 'center');
    label(ctx, crop.name.toLowerCase(), x + 14, y + 22, 10, '#b8ac90', 'left');
  });
  const bx = 830;
  ctx.fillStyle = PAL.paper;
  rr(ctx, bx, y + 8, 224, 40, 10); ctx.fill();
  label(ctx, 'harvest basket', bx + 10, y + 24, 12, PAL.ink, 'left', '700');
  const items = CROPS.map((c) => `${c.key[0]}${world.basket[c.key] ?? 0}`).join('  ');
  label(ctx, `${items}  ·  ${Object.values(world.basket).reduce((a, b) => a + b, 0)} picked`, bx + 10, y + 40, 12, '#5a5142');
}

function drawReportAndHints(ctx, world) {
  const cal = world.calendar;
  if (cal.reportTimer > 0 && cal.report) {
    const a = Math.min(1, cal.reportTimer);
    ctx.fillStyle = `rgba(251,243,223,${0.92 * a})`;
    rr(ctx, 268, 96, 724, 34, 10); ctx.fill();
    label(ctx, cal.report, 630, 118, 15, PAL.ink, 'center', '600');
  }
  if (world.hint) {
    label(ctx, world.hint, 640, 706, 14, PAL.paper, 'center');
    world.hint = '';
  } else {
    const tool = TOOLS[world.tool];
    label(ctx, `${tool.name} — ${tool.tip}`, 640, 708, 13, 'rgba(251,243,223,0.75)', 'center');
  }
  // combo banner
  if (world.combo.timer > 0 && world.combo.count > 1) {
    const mult = Math.min(COMBO_MULT_MAX, 1 + 0.5 * (world.combo.count - 1));
    ctx.save();
    ctx.translate(1100, 220);
    ctx.rotate(-0.08);
    ctx.fillStyle = 'rgba(244,185,66,0.95)';
    rr(ctx, -80, -30, 160, 60, 14); ctx.fill();
    label(ctx, `combo ×${mult.toFixed(1)}`, 0, -2, 22, PAL.ink, 'center', '800');
    label(ctx, `${world.combo.count} in a row!`, 0, 20, 13, '#5a3d1c', 'center');
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles.parts) {
    const a = 1 - p.age / p.life;
    ctx.globalAlpha = a;
    if (p.kind === 'drop') { ctx.fillStyle = p.hue ?? '#6fb7e0'; ctx.fillRect(p.x, p.y, 3, 6); }
    else if (p.kind === 'spark') {
      ctx.fillStyle = p.hue ?? PAL.gold;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'leaf') {
      ctx.fillStyle = p.hue ?? PAL.good;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 5 * a + 1, 3 * a + 1, p.age * 4, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'dirt') { ctx.fillStyle = '#7c5836'; ctx.fillRect(p.x, p.y, 3, 3); }
    else if (p.kind === 'feather') { ctx.fillStyle = '#4a4550'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 6, 2.5, p.age * 2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  for (const f of world.particles.floaters) {
    const a = 1 - f.age / f.life;
    ctx.globalAlpha = a;
    label(ctx, f.text, f.x, f.y, 17, f.hue ?? PAL.paper, 'center', '800');
  }
  ctx.globalAlpha = 1;
}

// ---------- screens ----------

function drawTitle(ctx, world, t) {
  ctx.fillStyle = '#3f7a3e';
  ctx.fillRect(0, 0, 1280, 720);
  // rolling meadow bands
  ctx.fillStyle = '#4f9448';
  ctx.beginPath(); ctx.moveTo(0, 470);
  for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, 470 + Math.sin(x * 0.01 + t * 0.6) * 12);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
  ctx.fillStyle = '#63ab52';
  ctx.beginPath(); ctx.moveTo(0, 560);
  for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, 560 + Math.sin(x * 0.014 + t * 0.8 + 2) * 14);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
  // a swaying showcase row of every crop at stage 3, in soil mounds
  CROPS.forEach((crop, i) => {
    const x = 190 + i * 180, y = 620;
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath(); ctx.ellipse(x, y + 6, 44, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, y - 6);
    drawMatureShape(ctx, crop, 3, Math.sin(t * 1.6 + i) * 2.5, t + i * 0.4);
    ctx.restore();
    label(ctx, crop.name.toLowerCase(), x, y + 34, 13, 'rgba(43,34,26,0.8)', 'center', '700');
  });
  // title card
  ctx.fillStyle = 'rgba(43,34,26,0.55)';
  rr(ctx, 340, 150, 600, 190, 22); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3;
  rr(ctx, 348, 158, 584, 174, 18); ctx.stroke();
  label(ctx, 'BLOOMSTEAD', 640, 235, 62, PAL.paper, 'center', '800');
  label(ctx, 'a season of small harvests', 640, 275, 20, '#f2d9a6', 'center');
  label(ctx, 'till, sow, water and harvest — 12 days, one garden', 640, 310, 16, '#e8ddc4', 'center');
  label(ctx, `press Enter or click to begin`, 640, 420, 26, PAL.paper, 'center', '700');
  label(ctx, 'arrows/WASD move · 1–9 pick a tool · Space acts · N sleeps · P pause · M mute', 640, 470, 15, '#f2ecdc', 'center');
  label(ctx, 'or click a bed to act, and tap the tool belt on the left', 640, 495, 14, 'rgba(242,236,220,0.85)', 'center');
  label(ctx, 'watch the weather, water before dusk, and shoo the crow', 640, 660, 15, 'rgba(43,34,26,0.75)', 'center');
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(43,34,26,0.88)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(251,243,223,0.97)';
  rr(ctx, 290, 96, 700, 520, 22); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3;
  rr(ctx, 302, 108, 676, 496, 18); ctx.stroke();
  label(ctx, 'the season closes', 640, 175, 40, PAL.ink, 'center', '800');
  label(ctx, `${world.stats.harvested} crops gathered over ${world.calendar.seasonDays} days`, 640, 215, 18, '#6b5d47', 'center');
  label(ctx, `final score`, 640, 290, 22, '#8a7a5c', 'center', '700');
  label(ctx, String(world.score), 640, 360, 72, PAL.ink, 'center', '800');
  const rows = [
    ['crops harvested', world.stats.harvested],
    ['seeds sown', world.stats.planted],
    ['beds watered', world.stats.watered],
    ['crows shooed', world.stats.shooed],
    ['crops lost', world.stats.wilted],
    ['gold in purse', world.gold],
  ];
  rows.forEach(([k, v], i) => {
    const y = 410 + i * 28;
    label(ctx, k, 480, y, 16, '#6b5d47');
    label(ctx, String(v), 800, y, 16, PAL.ink, 'right', '700');
  });
  label(ctx, 'press Enter or click to grow a new season', 640, 610, 18, '#5a5142', 'center', '700');
  label(ctx, 'R restarts too', 640, 638, 13, '#9a8c72', 'center');
}

// ---------- frame ----------

export function drawFrame(ctx, world, t) {
  ctx.save();
  ctx.clearRect(0, 0, 1280, 720);
  if (world.screen === 'title') { drawTitle(ctx, world, t); ctx.restore(); return; }
  drawBackdrop(ctx, world, t);
  drawBoard(ctx, world, t);
  drawWell(ctx, t);
  drawTopBar(ctx, world, t);
  drawToolBelt(ctx, world, t);
  drawPouches(ctx, world);
  drawReportAndHints(ctx, world);
  drawParticles(ctx, world);
  if (world.paused) {
    ctx.fillStyle = 'rgba(43,34,26,0.6)';
    ctx.fillRect(0, 0, 1280, 720);
    label(ctx, 'paused — P to resume', 640, 366, 30, PAL.paper, 'center', '700');
  }
  if (world.screen === 'end') drawEnd(ctx, world);
  ctx.restore();
}
