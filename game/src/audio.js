// WebAudio synth: every sound in the game is generated, no asset files.
// Small envelopes over oscillators plus a filtered-noise splash for water.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch { return false; }
  }

  function unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); }
  function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.22; return muted; }

  function tone(freq, dur, { type = 'sine', vol = 1, slide = 0, delay = 0 } = {}) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, { vol = 1, freq = 1200, q = 1, slideTo = 0, delay = 0 } = {}) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    if (slideTo) filter.frequency.linearRampToValueAtTime(slideTo, t0 + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  return {
    unlock,
    toggleMute,
    get muted() { return muted; },
    dig()      { noise(0.18, { vol: 0.9, freq: 220, q: 0.7, slideTo: 90 }); tone(90, 0.15, { type: 'triangle', vol: 0.5 }); },
    splash()   { noise(0.3, { vol: 0.7, freq: 2400, slideTo: 700, q: 2 }); tone(520, 0.1, { type: 'sine', vol: 0.25, slide: 180 }); },
    pluck()    { tone(320, 0.1, { type: 'triangle', vol: 0.5, slide: -120 }); noise(0.08, { vol: 0.3, freq: 900 }); },
    harvest(combo) {
      const base = 440 * Math.pow(1.12, Math.min(combo, 8));
      [0, 0.07, 0.14].forEach((d, i) => tone(base * [1, 1.25, 1.5][i], 0.22, { type: 'triangle', vol: 0.7, delay: d }));
      tone(base * 2, 0.3, { type: 'sine', vol: 0.3, delay: 0.14 });
    },
    shoo()     { tone(700, 0.08, { type: 'square', vol: 0.35, slide: 300 }); tone(900, 0.08, { type: 'square', vol: 0.3, slide: 350, delay: 0.09 }); },
    chime()    { [523, 659, 784].forEach((f, i) => tone(f, 0.4, { type: 'sine', vol: 0.4, delay: i * 0.12 })); },
    wilt()     { tone(200, 0.5, { type: 'sawtooth', vol: 0.25, slide: -110 }); },
    coin()     { tone(880, 0.12, { type: 'square', vol: 0.3 }); tone(1320, 0.18, { type: 'square', vol: 0.25, delay: 0.08 }); },
    ui()       { tone(660, 0.06, { type: 'sine', vol: 0.25 }); },
    deny()     { tone(160, 0.16, { type: 'square', vol: 0.3, slide: -50 }); },
    fanfare()  { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, { type: 'triangle', vol: 0.5, delay: i * 0.16 })); },
  };
}
