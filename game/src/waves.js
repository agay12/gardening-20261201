// Wave director: builds each wave's spawn queue from the wave number. Early
// waves are drifters; weavers join at 2, brutes at 3, splitters at 5, and the
// mix keeps tilting so every wave reads as a step up.

import { WAVE } from './config.js';

/** What the wave banner announces, and the queue the spawner drains. */
export function planWave(wave, rng) {
  const total = WAVE.count(wave);
  const pool = ['drifter'];
  if (wave >= 2) pool.push('weaver');
  if (wave >= WAVE.bruteAt) pool.push('brute');
  if (wave >= WAVE.splitterAt) pool.push('splitter');

  const queue = [];
  let brutes = 0;
  let splitters = 0;
  for (let i = 0; i < total; i++) {
    let kind = pool[Math.floor(rng() * pool.length)];
    // keep the heavies rare: at most one brute and (wave>=6) two splitters per wave
    if (kind === 'brute') { if (brutes >= 1 + Math.floor(wave / 6)) kind = 'drifter'; else brutes++; }
    if (kind === 'splitter') { if (splitters >= Math.min(2, 1 + Math.floor((wave - 5) / 3))) kind = 'weaver'; else splitters++; }
    queue.push(kind);
  }
  // a wave always opens with something readable
  if (!queue.includes('drifter')) queue[0] = 'drifter';
  return { wave, queue, gap: WAVE.spawnGap(wave), rest: WAVE.rest };
}
