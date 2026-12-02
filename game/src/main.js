// Boot: wire canvas, input, audio and the world together, read the ?shot=
// still mode, and drive the update + render loop.

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { setupCanvas, drawFrame, slotRects } from './render.js';
import { createWorld } from './world.js';
import { createParticles } from './particles.js';
import { update } from './game.js';
import { setShot } from './shots.js';
import { createCalendar } from './calendar.js';
import { makeRng } from './rng.js';
import { DEFAULT_SEED } from './config.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const { poll, setSlots } = createInput(canvas);
const { ctx } = setupCanvas(canvas);

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || DEFAULT_SEED;
const shot = params.get('shot');

const world = createWorld(seed, audio, createParticles());

// hooks the game loop uses to reach the calendar factory and story beats
const hooks = {
  makeCalendar: () => createCalendar(makeRng((seed ^ 0x9e3779b9) >>> 0)),
  onCropLost: (w, tile) => {
    w.stats.wilted++;
    w.particles.float(268 + tile.x * 108 + 54, 150 + tile.y * 108 + 20, 'eaten!', '#c25b4a');
  },
  onDawn: () => {},
};

if (shot) setShot(world, shot);
// exposed for local play-testing and the ?shot= harness; never required to play
window.bloomstead = world;

// announce state changes to screen readers without cluttering the screen
let lastAnnounced = '';
function announce(text) {
  if (text !== lastAnnounced) { status.textContent = text; lastAnnounced = text; }
}

let last = performance.now();
let frame = 0;
function loop() {
  const dtRaw = Math.min(0.1, (performance.now() - last) / 1000);
  last = performance.now();
  frame++;
  if (world.frozen) {
    // still mode: a staged scene rendered from a fixed clock, identical every run
    drawFrame(ctx, world, 0.8);
  } else {
    const input = poll();
    setSlots(slotRects);
    update(world, input, dtRaw, hooks);
    drawFrame(ctx, world, world.time);
  }
  if (world.screen === 'title') announce('Bloomstead title screen. Press enter to play.');
  else if (world.screen === 'end') announce(`season ended. final score ${world.score}. press enter to restart.`);
  else announce(`day ${world.calendar.day}, score ${world.score}, ${world.gold} gold, tool ${world.tool}`);
  requestAnimationFrame(loop);
}

// first user gesture unlocks WebAudio, per browser autoplay policy
function unlock() { audio.unlock(); }
window.addEventListener('keydown', unlock, { once: true });
window.addEventListener('pointerdown', unlock, { once: true });
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') audio.toggleMute();
});

requestAnimationFrame(loop);
