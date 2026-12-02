// Particles and floating text: water droplets, harvest sparkles, dirt crumbs,
// pest poofs and the little "+gold" popups that make every action answer.

export function createParticles() {
  const parts = [];
  const floaters = [];

  function spawn(x, y, kind, count = 8, opts = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = opts.spread ?? 60;
      parts.push({
        x, y,
        vx: Math.cos(a) * sp * (0.4 + Math.random() * 0.8) + (opts.vx ?? 0),
        vy: Math.sin(a) * sp * (0.4 + Math.random() * 0.8) + (opts.vy ?? 0),
        life: opts.life ?? 0.7,
        age: 0,
        kind,
        size: opts.size ?? 4,
        hue: opts.hue ?? null,
      });
    }
  }

  function float(x, y, text, hue) {
    floaters.push({ x, y, text, hue, age: 0, life: 1.1 });
  }

  function update(dt) {
    for (const p of parts) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'drop') p.vy += 420 * dt;
      if (p.kind === 'spark' || p.kind === 'leaf') { p.vy += 60 * dt; p.vx *= 0.98; }
      if (p.kind === 'poof') { p.vx *= 0.92; p.vy *= 0.92; }
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].age >= parts[i].life) parts.splice(i, 1);
    for (const f of floaters) { f.age += dt; f.y -= 34 * dt; }
    for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].age >= floaters[i].life) floaters.splice(i, 1);
  }

  function clear() { parts.length = 0; floaters.length = 0; }

  return { spawn, float, update, clear, parts, floaters };
}
