// Crows: the garden's hazard. One may land at dawn on a young crop; it hops,
// gets bolder, and eats the crop when the day ends unless the player shoos it.

import { CROW_EAT_DAYS } from './config.js';

export function updateCrow(world, dt) {
  const crow = world.crow;
  if (!crow) return;
  crow.age += dt;
  crow.hop = Math.sin(crow.age * 3.2) * 3;
  if (crow.flying > 0) {
    crow.flying += dt;
    crow.flyX = (crow.flyX ?? 0) + 260 * dt;
    crow.flyY = (crow.flyY ?? 0) - 150 * dt;
    if (crow.flying > 0.9) world.crow = null;
  }
}

// Called when the day flips: an unshooed crow gets its meal.
export function resolveCrow(world) {
  const crow = world.crow;
  if (!crow || crow.flying > 0) return null;
  const tile = world.grid[crow.tile];
  if (!tile || tile.state !== 'planted') { world.crow = null; return null; }
  tile.pecked += 1;
  if (tile.pecked >= CROW_EAT_DAYS) {
    tile.state = 'tilled'; tile.crop = -1; tile.stage = 0; tile.progress = 0;
    world.crow = null;
    world.audio.wilt();
    world.particles.spawn(268 + tile.x * 108 + 54, 150 + tile.y * 108 + 40, 'feather', 12, { spread: 100, life: 1 });
    return tile;
  }
  return null;
}
