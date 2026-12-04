// City sound, all made in code: the low roar of traffic with cars swelling past, a distant siren now and then,
// birds in the day, rain when it rains. It starts on your first click or key (browsers insist), and the Sound button mutes it.
export function makeAudio() {
  let ctx = null, master = null, on = true, started = false;
  try { on = localStorage.getItem('shoreditch.sound') !== '0'; } catch {}
  const st = { day: 1, rain: 0, busy: 1 };
  let hum, rainG, nextCar = 0, nextSiren = 20, nextBird = 0;

  function noise(type = 'white', secs = 4) {
    const n = ctx.sampleRate * secs, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s;
  }
  function start() {
    if (started) return; started = true;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(ctx.destination);
    // the roar of the city
    const h = noise('brown', 6), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    hum = ctx.createGain(); hum.gain.value = 0.16; h.connect(lp).connect(hum).connect(master); h.start();
    // rain
    const r = noise('white', 3), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
    const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 7000;
    rainG = ctx.createGain(); rainG.gain.value = 0; r.connect(hp).connect(lp2).connect(rainG).connect(master); r.start();
  }
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { start(); ctx && ctx.state === 'suspended' && ctx.resume(); }, { passive: true });

  function car() { // a car going by: filtered noise swelling and fading, panned across
    const s = noise('white', 3), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
    const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, t = ctx.currentTime, d = 2.5 + Math.random() * 2.5;
    bp.frequency.setValueAtTime(300 + Math.random() * 200, t); bp.frequency.linearRampToValueAtTime(700 + Math.random() * 400, t + d / 2); bp.frequency.linearRampToValueAtTime(260, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07 + Math.random() * 0.06, t + d / 2); g.gain.linearRampToValueAtTime(0, t + d);
    let n = s.connect(bp).connect(g); if (p) { p.pan.setValueAtTime(Math.random() < 0.5 ? -0.8 : 0.8, t); p.pan.linearRampToValueAtTime(-p.pan.value, t + d); n = n.connect(p); }
    n.connect(master); s.start(t); s.stop(t + d + 0.1);
  }
  function siren() { // far off, two-tone, through the buildings
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime, d = 9;
    o.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 1200;
    for (let k = 0; k < d / 0.9; k++) { o.frequency.setValueAtTime(k % 2 ? 640 : 860, t + k * 0.9); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 3); g.gain.linearRampToValueAtTime(0.02, t + 6); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(lp).connect(g).connect(master); o.start(t); o.stop(t + d);
  }
  function bird() { // a sparrow's chirp or two
    const t = ctx.currentTime, n = 1 + Math.floor(Math.random() * 4);
    for (let k = 0; k < n; k++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = t + k * (0.12 + Math.random() * 0.1), f = 3200 + Math.random() * 1800;
      o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * (0.7 + Math.random() * 0.6), t0 + 0.08);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.018, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
      o.connect(g).connect(master); o.start(t0); o.stop(t0 + 0.12);
    }
  }
  function update(dt, { day, rain, hour }) {
    if (!ctx) return;
    const busy = hour >= 7 && hour < 20 ? 1 : hour >= 20 || hour < 1 ? 0.7 : 0.35;
    hum.gain.setTargetAtTime(0.09 + 0.1 * busy, ctx.currentTime, 1);
    rainG.gain.setTargetAtTime(rain * 0.14, ctx.currentTime, 1.5);
    nextCar -= dt; nextSiren -= dt; nextBird -= dt;
    if (nextCar <= 0) { car(); nextCar = (1.5 + Math.random() * 5) / busy; }
    if (nextSiren <= 0) { siren(); nextSiren = 70 + Math.random() * 120; }
    if (nextBird <= 0) { if (day > 0.6 && rain < 0.3) bird(); nextBird = 2 + Math.random() * 6; }
  }
  return {
    update, get on() { return on; }, get ctx() { return ctx; }, get out() { return master; },
    toggle() { on = !on; try { localStorage.setItem('shoreditch.sound', on ? '1' : '0'); } catch {} start(); master && master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.2); return on; },
  };
}
