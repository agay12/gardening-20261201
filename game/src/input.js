// Input: keyboard (arrows/WASD, number hotkeys, Space/N/P/M/R) and
// pointer/touch (tap a bed to act, tap the tool belt to switch tools).
// The input layer only records intents; game.js decides what they mean.

import { TOOLS, LAYOUT, GRID, BOARD, TILE } from './config.js';

export function createInput(canvas) {
  const input = {
    moveX: 0, moveY: 0,          // cursor movement intent, consumed each step
    actPressed: false,           // Space/Enter or click — one-shot
    sleepPressed: false,         // N — skip to evening
    pausePressed: false,
    toolSelected: null,          // clicked a tool-belt slot (index)
    pointerTile: null,           // hovered / tapped bed
    pointerOnHud: false,
    restartPressed: false,
    startPressed: false,
  };

  const keys = new Set();
  const keyToTool = {};
  for (const t of TOOLS) keyToTool[t.hotkey] = t.key;

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys.add(k);
    if (k === 'enter') input.startPressed = true;
    if (k === ' ') input.actPressed = true;
    if (k === 'n') input.sleepPressed = true;
    if (k === 'p') input.pausePressed = true;
    if (k === 'r') input.restartPressed = true;
    if (keyToTool[k]) input.toolSelected = TOOLS.findIndex((t) => t.hotkey === k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  function tileFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    const col = Math.floor((px - BOARD.x) / TILE);
    const row = Math.floor((py - BOARD.y) / TILE);
    if (col >= 0 && col < GRID.cols && row >= 0 && row < GRID.rows) return row * GRID.cols + col;
    return null;
  }

  // Hit-testing for the on-screen tool belt: render.js pushes its slot rects
  // in each frame, so taps land on the same slots that are drawn.
  const hitSlots = [];

  canvas.addEventListener('pointermove', (e) => {
    input.pointerTile = tileFromEvent(e);
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    const slot = hitSlots.findIndex((s) => px >= s.x && px < s.x + s.w && py >= s.y && py < s.y + s.h);
    if (slot >= 0) { input.toolSelected = slot; return; }
    const tile = tileFromEvent(e);
    if (tile !== null) { input.pointerTile = tile; input.actPressed = true; }
    else if (py > 560 && px > 1080) { input.pointerTile = 'well'; input.actPressed = true; }
    else input.startPressed = true;   // tap anywhere else starts / dismisses
  });

  function setSlots(rects) {
    hitSlots.length = 0;
    hitSlots.push(...rects);
  }

  function poll() {
    const mv = { x: 0, y: 0 };
    if (keys.has('arrowleft') || keys.has('a')) mv.x -= 1;
    if (keys.has('arrowright') || keys.has('d')) mv.x += 1;
    if (keys.has('arrowup') || keys.has('w')) mv.y -= 1;
    if (keys.has('arrowdown') || keys.has('s')) mv.y += 1;
    const snapshot = {
      moveX: mv.x, moveY: mv.y,
      actPressed: input.actPressed,
      sleepPressed: input.sleepPressed,
      pausePressed: input.pausePressed,
      toolSelected: input.toolSelected,
      pointerTile: input.pointerTile,
      restartPressed: input.restartPressed,
      startPressed: input.startPressed,
    };
    input.actPressed = false;
    input.sleepPressed = false;
    input.pausePressed = false;
    input.toolSelected = null;
    input.restartPressed = false;
    input.startPressed = false;
    return snapshot;
  }

  return { poll, setSlots };
}
