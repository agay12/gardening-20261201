// Entities: the magnet core (player), the three rustbot kinds, ion bolts and
// the sparks they drop. Pure data + behaviour helpers; the wave director owns
// when things spawn and the simulation owns collision.

import { FIELD, PLAYER, ENEMY, BOLT, SPARK } from './config.js';

export function createPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height * 0.72,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    aim: -Math.PI / 2,
    lives: PLAYER.startLives,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    invuln: 0,
    dashDirX: 0,
    dashDirY: 0,
  };
}

export function movePlayer(player, axis, dt, { focus, dash }) {
  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.x += player.dashDirX * PLAYER.dashSpeed * dt;
    player.y += player.dashDirY * PLAYER.dashSpeed * dt;
    if (player.dashTimer <= 0) player.invuln = Math.max(player.invuln, 0.12);
  } else {
    const speed = focus ? PLAYER.focusSpeed : PLAYER.speed;
    player.x += axis.x * speed * dt;
    player.y += axis.y * speed * dt;
    if (dash && player.dashCooldown <= 0) {
      const len = Math.hypot(axis.x, axis.y);
      player.dashDirX = len > 0 ? axis.x / len : Math.cos(player.aim);
      player.dashDirY = len > 0 ? axis.y / len : Math.sin(player.aim);
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      return 'dash';
    }
  }
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  const r = player.radius;
  player.x = Math.min(Math.max(player.x, r), FIELD.width - r);
  player.y = Math.min(Math.max(player.y, r + 64), FIELD.height - r);
  return null;
}

/** A rustbot is one of: drifter (walks straight), weaver (steers), brute (slow, tough), splitter (splits). */
export function spawnEnemy(rng, wave, kind) {
  const edge = Math.floor(rng() * 4);
  const margin = 40;
  let x;
  let y;
  if (edge === 0) { x = rng() * FIELD.width; y = -margin; }
  else if (edge === 1) { x = FIELD.width + margin; y = rng() * FIELD.height; }
  else if (edge === 2) { x = rng() * FIELD.width; y = FIELD.height + margin; }
  else { x = -margin; y = rng() * FIELD.height; }

  const speedBoost = ENEMY.speedBase + (wave - 1) * ENEMY.speedPerWave;
  const base = {
    x, y,
    hits: 1,
    flash: 0,
    kind,
  };
  if (kind === 'brute') {
    return { ...base, radius: ENEMY.bruteRadius, speed: ENEMY.bruteSpeed + wave * 4, hits: ENEMY.bruteHits, vx: 0, vy: 0, angle: 0 };
  }
  if (kind === 'splitter') {
    return { ...base, radius: ENEMY.splitterRadius, speed: speedBoost * 0.7, vx: 0, vy: 0, wobble: rng() * 6 };
  }
  if (kind === 'weaver') {
    return { ...base, radius: ENEMY.radius, speed: speedBoost * 1.15, heading: rng() * Math.PI * 2, turn: (rng() < 0.5 ? -1 : 1) * ENEMY.weaverTurn };
  }
  const angle = Math.atan2(FIELD.height / 2 - y, FIELD.width / 2 - x) + (rng() - 0.5) * 0.7;
  return { ...base, radius: ENEMY.radius, speed: speedBoost, vx: Math.cos(angle) * speedBoost, vy: Math.sin(angle) * speedBoost };
}

export function moveEnemy(enemy, player, dt) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  if (enemy.kind === 'weaver') {
    // steer toward the player while weaving side to side
    const wanted = Math.atan2(dy, dx);
    let diff = wanted - enemy.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    enemy.heading += Math.sign(diff) * Math.abs(enemy.turn) * dt * 0.5 + enemy.turn * dt * 0.25;
    enemy.x += Math.cos(enemy.heading) * enemy.speed * dt;
    enemy.y += Math.sin(enemy.heading) * enemy.speed * dt;
  } else if (enemy.kind === 'splitter') {
    enemy.wobble += dt * 4;
    enemy.x += (ux + Math.cos(enemy.wobble) * 0.5) * enemy.speed * dt;
    enemy.y += (uy + Math.sin(enemy.wobble) * 0.5) * enemy.speed * dt;
  } else {
    enemy.x += (enemy.vx || ux * enemy.speed) * dt;
    enemy.y += (enemy.vy || uy * enemy.speed) * dt;
  }
  enemy.flash = Math.max(0, enemy.flash - dt * 6);
}

export function childOf(enemy, rng) {
  return {
    x: enemy.x + (rng() - 0.5) * 20,
    y: enemy.y + (rng() - 0.5) * 20,
    radius: ENEMY.splitterChildRadius,
    speed: ENEMY.splitterChildSpeed,
    heading: rng() * Math.PI * 2,
    turn: (rng() < 0.5 ? -1 : 1) * ENEMY.weaverTurn,
    hits: 1,
    flash: 0,
    kind: 'weaver',
  };
}

export function fireBolt(player, list) {
  list.push({
    x: player.x + Math.cos(player.aim) * player.radius,
    y: player.y + Math.sin(player.aim) * player.radius,
    vx: Math.cos(player.aim) * PLAYER.boltSpeed,
    vy: Math.sin(player.aim) * PLAYER.boltSpeed,
    life: BOLT.life,
  });
}

export function moveBolts(bolts, dt) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -30 || b.x > FIELD.width + 30 || b.y < -30 || b.y > FIELD.height + 30) {
      bolts.splice(i, 1);
    }
  }
}

export function dropSpark(list, x, y, rng) {
  const angle = rng() * Math.PI * 2;
  list.push({
    x, y,
    vx: Math.cos(angle) * 60,
    vy: Math.sin(angle) * 60,
    life: SPARK.life,
    value: SPARK.baseValue,
  });
}

export function moveSparks(sparks, player, dt) {
  const pulled = [];
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    const dx = player.x - s.x;
    const dy = player.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist < SPARK.pullRadius) {
      const pull = SPARK.pullSpeed * (1 - dist / SPARK.pullRadius);
      s.vx += (dx / dist) * pull * dt * 6;
      s.vy += (dy / dist) * pull * dt * 6;
    }
    s.vx *= Math.max(0, 1 - 2.2 * dt);
    s.vy *= Math.max(0, 1 - 2.2 * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) sparks.splice(i, 1);
    else if (dist < player.radius + SPARK.radius) {
      pulled.push(s);
      sparks.splice(i, 1);
    }
  }
  return pulled;
}
