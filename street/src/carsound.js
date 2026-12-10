// Car sounds: the pack's engine loop (pitched up through the gears as you go faster, with a drop at each change),
// start-up, switch-off, doors, horn and handbrake from GGBot's PSX Style Cars; tyre squeal and crunches are made in code.
const GEARS = [0, 7, 13, 20, 28, 99];
export function makeCarSound(AUDIO, base) {
  const files = ['engine', 'engine2', 'start', 'start2', 'stop', 'door_open', 'door_close', 'horn', 'handbrake'];
  const buf = {};
  let loading = null, eng = null, squeal = null, rpm = 0, horned = 0;
  const ctx = () => AUDIO.ctx, out = () => AUDIO.out;
  function load() {
    if (loading || !ctx()) return loading;
    loading = Promise.all(files.map(async (f) => {
      try { const r = await fetch(`${base}sfx/${f}.mp3`); buf[f] = await ctx().decodeAudioData(await r.arrayBuffer()); } catch (e) { /* (no sound, no matter) */ }
    }));
    return loading;
  }
  function play(name, vol = 1, rate = 1, when = 0) {
    const c = ctx(); if (!c || !buf[name]) return null;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(out()); s.start(c.currentTime + when); return s;
  }
  function noise(secs = 2) {
    const c = ctx(), n = c.sampleRate * secs, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s;
  }
  return {
    thud(k = 0.6) {   // you, hit by a car: a dull body thump (made in code) and a short horn
      const c = ctx(); if (!c) return;
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55 * k + 0.1, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g).connect(out()); o.start(t); o.stop(t + 0.32);
      load().then(() => play('horn', 0.3 * k, 1.05, 0.15));
    },
    async getIn(car) {
      await load(); if (!ctx()) return;
      play('door_open', 0.7); play('door_close', 0.8, 1, 0.45);
      play(car.spec.engine === 'engine2' ? 'start2' : 'start', 0.75, 1, 0.8);
      this.stopEngine();
      const c = ctx(), s = c.createBufferSource(), g = c.createGain(); s.buffer = buf[car.spec.engine] || buf.engine; s.loop = true; g.gain.value = 0;
      s.connect(g).connect(out()); s.start(c.currentTime + 1.3); g.gain.setTargetAtTime(0.32, c.currentTime + 1.3, 0.2);
      eng = { s, g };
      if (!squeal) { // a tyre squeal: noise through a narrow resonant filter, wobbling a bit
        const n = noise(), bp = c.createBiquadFilter(), bp2 = c.createBiquadFilter(), sg = c.createGain();
        bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 9; bp2.type = 'bandpass'; bp2.frequency.value = 2300; bp2.Q.value = 6; sg.gain.value = 0;
        n.connect(bp).connect(sg); n.connect(bp2).connect(sg); sg.connect(out()); n.start(); squeal = { g: sg, bp };
      }
    },
    getOut(car) {
      if (!ctx()) return;
      this.stopEngine(); play('stop', 0.6); play('door_open', 0.7, 1, 0.3); play('door_close', 0.8, 1, 0.8);
      if (squeal) squeal.g.gain.setTargetAtTime(0, ctx().currentTime, 0.05);
    },
    stopEngine() { if (eng) { const c = ctx(); eng.g.gain.setTargetAtTime(0, c.currentTime, 0.08); eng.s.stop(c.currentTime + 0.5); eng = null; } },
    // every frame you're driving: revs from road speed and the gear you'd be in, louder on the throttle
    update(car, thr, dt) {
      const c = ctx(); if (!c) return;
      if (eng) {
        const v = Math.abs(car.u), wheel = car.wheelspin ? v + 10 : v;
        let gi = 1; while (gi < GEARS.length - 1 && wheel > GEARS[gi]) gi++;
        const lo = GEARS[gi - 1], hi = Math.min(GEARS[gi], car.spec.top + 2), target = car.hp <= 0 ? 0.1 : Math.min(1.1, 0.15 + (0.85 * (wheel - lo)) / (hi - lo) + (Math.abs(thr) > 0.1 && v < 1 ? 0.25 : 0));
        rpm += (target - rpm) * Math.min(1, dt * 7);
        eng.s.playbackRate.setTargetAtTime(0.72 + rpm * 0.95, c.currentTime, 0.04);
        eng.g.gain.setTargetAtTime(car.hp <= 0 ? 0.05 : 0.2 + Math.abs(thr) * 0.16, c.currentTime, 0.08);
      }
      if (squeal) {
        const slide = Math.max(car.slipR - 2.2, car.slipF - 3, car.locked ? Math.abs(car.u) - 3 : 0, car.wheelspin ? 4 : 0);
        squeal.g.gain.setTargetAtTime(Math.min(0.14, Math.max(0, slide) * 0.025), c.currentTime, 0.05);
        squeal.bp.frequency.setTargetAtTime(1000 + Math.min(500, Math.abs(car.u) * 15) + Math.random() * 60, c.currentTime, 0.05);
      }
      horned -= dt;
    },
    horn(vol = 0.6, rate = 1) { if (horned > 0 && vol > 0.5) return; horned = 0.35; play('horn', vol, rate); },
    handbrake() { play('handbrake', 0.4); },
    // a crash: a thump and a clatter of metal, louder the harder it was
    crash(dv, far = 0) {
      const c = ctx(); if (!c || dv < 1.5) return;
      const v = Math.min(1, (dv - 1) / 10) * (1 - Math.min(1, far / 60)); if (v < 0.02) return;
      const t = c.currentTime, n = noise(1), lp = c.createBiquadFilter(), g = c.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 500 + dv * 120; g.gain.setValueAtTime(0.9 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + v * 0.3);
      n.connect(lp).connect(g).connect(out()); n.start(t); n.stop(t + 0.8);
      for (let i = 0; i < 3; i++) { // metal
        const o = c.createOscillator(), og = c.createGain(), bp = c.createBiquadFilter();
        o.type = 'square'; o.frequency.value = 180 + Math.random() * 500; bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 1600; bp.Q.value = 3;
        og.gain.setValueAtTime(0.09 * v, t + i * 0.03); og.gain.exponentialRampToValueAtTime(0.001, t + 0.15 + Math.random() * 0.25);
        o.connect(bp).connect(og).connect(out()); o.start(t + i * 0.03); o.stop(t + 0.5);
      }
    },
    scrape(v) { // grinding along a wall
      const c = ctx(); if (!c || v < 0.05) return;
      const t = c.currentTime, n = noise(0.3), bp = c.createBiquadFilter(), g = c.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 2500 + Math.random() * 1500; bp.Q.value = 2; g.gain.setValueAtTime(Math.min(0.12, v * 0.1), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      n.connect(bp).connect(g).connect(out()); n.start(t); n.stop(t + 0.15);
    },
  };
}
