/*
  The Happy Rooms: the sound of the decks in the breakout area (eggs.js builds the decks and works them).
  Two decks and a two-channel mixer, the way a club booth works.

  Each deck: a track dropped on it is decoded, its tempo (BPM) and where its beats fall (the beat grid) worked out,
  and its waveform drawn. The pitch fader speeds it up or slows it down like vinyl (the pitch goes with it): ±8%, ±16%
  or ±50% (WIDE). Pushing the platter nudges it while it plays; turning it while it's stopped moves through the track.

  CUE and PLAY work like a club CD player's:
    - stopped: CUE sets the cue point where you are, and plays from it for as long as you hold it; let go and it goes
      back. Press PLAY while you're holding CUE and it carries on.
    - playing: CUE jumps back to the cue point and stops.
  QUANTISE (on to begin with): starting a track lines its beats up with the other one's, if that's playing; cue
  points snap to the nearest beat.
  SYNC: the deck matches the other deck's tempo and keeps its beats on the other's.

  The mixer: trim, high/mid/low EQ (all the way down kills it), a filter (left: low-pass, right: high-pass), the channel
  fader; the crossfader and the master. CUE buttons on each channel send it to the headphones; the CUE/MIX knob mixes
  the headphones between what's cued and the master. PHONES: where your headphones are. If the browser can send sound
  to two places (Chrome, Edge), pick your headphones and the cue goes there while the master plays out loud, as in a
  club; otherwise the PHONES button swaps what you hear between the master and the headphone mix.
*/
export function makeDJ({ duck }){
  const ac = (window.SFX && window.SFX.ctx && window.SFX.ctx()) || new (window.AudioContext || window.webkitAudioContext)();
  const db = d => Math.pow(10, d / 20);
  const master = ac.createGain(), room = ac.createGain(), mMeter = ac.createAnalyser(); mMeter.fftSize = 1024;
  const speakers = ac.createGain(), cueBus = ac.createGain(), phCue = ac.createGain(), phMix = ac.createGain(), phones = ac.createGain(), phonesLocal = ac.createGain();
  // master -> speakers (-> room -> out); cue + master -> phones -> (out, when you're listening to the headphones here | another device)
  master.connect(speakers); speakers.connect(room); room.connect(ac.destination); master.connect(mMeter);
  cueBus.connect(phCue); master.connect(phMix); phCue.connect(phones); phMix.connect(phones); phones.connect(phonesLocal); phonesLocal.connect(ac.destination);
  phonesLocal.gain.value = 0;
  let listen = 'master', phonesOut = null; // (phonesOut: { ctx, dest } when the headphones are another device)

  function makeDeck(i){
    const trim = ac.createGain(), lo = ac.createBiquadFilter(), mid = ac.createBiquadFilter(), hi = ac.createBiquadFilter(), filt = ac.createBiquadFilter(), fader = ac.createGain(), xf = ac.createGain(), meter = ac.createAnalyser(), cue = ac.createGain();
    lo.type = 'lowshelf'; lo.frequency.value = 220; mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = .7; hi.type = 'highshelf'; hi.frequency.value = 3200;
    filt.type = 'lowpass'; filt.frequency.value = 22050; filt.Q.value = .9; meter.fftSize = 1024; cue.gain.value = 0;
    trim.connect(lo); lo.connect(mid); mid.connect(hi); hi.connect(filt); filt.connect(fader); fader.connect(xf); xf.connect(master); filt.connect(meter); filt.connect(cue); cue.connect(cueBus);
    return { i, trim, lo, mid, hi, filt, fader, xf, meter, cueSend: cue, buf: null, name: '', bpm: 0, beat0: 0, pos: 0, cue: 0, playing: false, pitch: 0, range: .08, bend: 0, nudge: 0, nudgeTo: 0, nudged: false, startAt: 0, src: null, lastT: 0, lastRate: 1, peaks: null, previewing: false, latched: false, angle: 0, loading: false, sync: false, startedAt: 0, pfl: false };
  }
  const D = [makeDeck(0), makeDeck(1)];
  let quantize = true;
  const rate = d => (1 + d.pitch * d.range) * (1 + d.bend + d.nudge); // (bend: sync's own small corrections; nudge: yours)
  const bpmNow = d => d.bpm * (1 + d.pitch * d.range);
  const period = d => 60 / d.bpm; // (a beat, in the track's own seconds)
  const phase = d => { const p = (d.pos - d.beat0) / period(d); return p - Math.floor(p); };
  const other = d => D[1 - d.i];
  const leader = d => { const o = other(d); return o.buf && o.bpm && o.playing && (!o.sync || o.startedAt < d.startedAt || !d.playing) ? o : null; };
  function tick(d){ const now = ac.currentTime; if(d.playing){ const from = Math.max(d.lastT, d.startAt); if(now > from) d.pos += (now - from) * d.lastRate; } d.lastT = now; d.lastRate = rate(d); } // (startAt: a quantised start waits for the beat)
  function align(d){ // quantise: move this deck (by under half a beat) so its beats fall on the playing deck's
    const o = other(d); if(!d.bpm || !o.bpm || !o.playing || !d.buf) return;
    tick(o); let diff = phase(o) - phase(d); if(diff > .5) diff -= 1; if(diff < -.5) diff += 1;
    d.pos = Math.max(0, d.pos + diff * period(d));
  }
  function start(d, now){ // quantised: from exactly where it is, on the other deck's next beat (not moved to fit, which put the cue in the wrong place)
    if(!d.buf || d.playing) return; if(ac.state === 'suspended') ac.resume();
    if(d.pos >= d.buf.duration - .05) d.pos = 0;
    if(d.sync) matchTempo(d);
    let wait = 0; const o = other(d);
    if(!now && (quantize || d.sync) && d.bpm && o.bpm && o.playing){ // quantised: straight away, from a moment before where it is, so where it is lands on the other deck's next beat
      tick(o); let w = phase(d) - phase(o); w -= Math.floor(w); if(w > .97) w = 0; wait = w * period(o) / rate(o);
      if(d.pos - wait * rate(d) >= 0){ d.pos -= wait * rate(d); wait = 0; } // (right at the start of the track there's nothing before it: then it waits for the beat)
    }
    const t0 = ac.currentTime, s = ac.createBufferSource(); s.buffer = d.buf; s.playbackRate.value = rate(d); s.connect(d.trim); s.start(t0 + wait, d.pos);
    d.src = s; d.playing = true; d.startedAt = performance.now(); d.lastT = t0; d.startAt = t0 + wait; d.lastRate = rate(d); playingChanged();
  }
  function stop(d){ if(!d.playing) return; tick(d); d.playing = false; if(d.src){ try{ d.src.stop(); }catch(e){} d.src.disconnect(); d.src = null; } playingChanged(); }
  function seek(d, t){ if(!d.buf) return; const was = d.playing; if(was){ tick(d); if(d.src){ try{ d.src.stop(); }catch(e){} d.src.disconnect(); d.src = null; } d.playing = false; } d.pos = Math.max(0, Math.min(d.buf.duration - .01, t)); if(was){ const s = ac.createBufferSource(); s.buffer = d.buf; s.playbackRate.value = rate(d); s.connect(d.trim); s.start(0, d.pos); d.src = s; d.playing = true; d.lastT = ac.currentTime; d.startAt = 0; } }
  function retune(d){ tick(d); if(d.src) d.src.playbackRate.setTargetAtTime(rate(d), ac.currentTime, .01); d.lastRate = rate(d); }
  function setPitch(d, v){ d.pitch = Math.max(-1, Math.min(1, v)); retune(d); }
  function setBpm(d, b){ // the pitch that gives this tempo (the range opens up if it has to)
    if(!d.bpm || !(b > 0)) return; const want = b / d.bpm - 1;
    if(Math.abs(want) > d.range){ d.range = Math.abs(want) <= .16 ? .16 : .5; }
    setPitch(d, want / d.range);
  }
  function matchTempo(d){ const l = leader(d) || (other(d).bpm ? other(d) : null); if(l && d.bpm) setBpm(d, bpmNow(l)); }
  let anyWas = false;
  function playingChanged(){ const any = D.some(d => d.playing); if(any !== anyWas){ anyWas = any; duck && duck(any ? 1 : 0); } }
  function snapCue(d){ // (quantise: right by a beat, it goes on it; anywhere else, it stays where you put it)
    if(quantize && d.bpm){ const p = period(d), k = Math.round((d.pos - d.beat0) / p), b = d.beat0 + k * p; if(Math.abs(b - d.pos) < p / 12) d.pos = Math.max(0, b); } }
  function cueDown(d){ // like a CDJ: playing -> back to the cue, stopped; stopped -> the cue goes here, and plays while held
    if(!d.buf) return; tick(d);
    if(d.playing && !d.previewing){ stop(d); d.pos = d.cue; return; }
    if(!d.playing){ d.cue = d.pos; d.previewing = true; d.latched = false; start(d, true); }
  }
  function cueUp(d){ if(d.previewing && !d.latched){ stop(d); d.pos = d.cue; } d.previewing = false; }
  function playBtn(d){ if(!d.buf) return; if(d.previewing){ d.latched = true; return; } if(d.playing) stop(d); else start(d); }

  async function loadFile(d, file, onDone){
    if(!file || !/^audio\/|\.(mp3|wav|m4a|aac|ogg|flac|aif|aiff)$/i.test(file.type || file.name)) return 'That doesn\'t look like a music file.';
    d.loading = true; d.name = file.name.replace(/\.[^.]+$/, '');
    try{
      const buf = await ac.decodeAudioData(await file.arrayBuffer());
      stop(d); d.buf = buf; d.pos = 0; d.cue = 0; d.bpm = 0; d.beat0 = 0; d.sync = false; d.peaks = peaks(buf, Math.ceil(buf.duration * 60)); d.loading = false; onDone && onDone();
      const g = await findGrid(buf); d.bpm = g.bpm; d.beat0 = g.beat0; d.pos = d.cue = g.bpm ? g.beat0 : 0; onDone && onDone(); return '';
    }catch(e){ d.loading = false; d.name = ''; return "Couldn't read that file."; }
  }
  function peaks(buf, n){ // the loudest point in each slice, and how bassy it is
    const ch = buf.getChannelData(0), step = Math.max(1, Math.floor(ch.length / n)), max = new Float32Array(n), low = new Float32Array(n);
    let lp = 0;
    for(let i = 0; i < n; i++){ let m = 0, e = 0, el = 0; const s0 = i * step, s1 = Math.min(ch.length, s0 + step); for(let s = s0; s < s1; s += 2){ const v = ch[s]; lp += .02 * (v - lp); const av = Math.abs(v); if(av > m) m = av; e += av; el += Math.abs(lp); } max[i] = m; low[i] = e ? Math.min(1, el / e * 2.2) : 0; }
    return { max, low, n, per: n / buf.duration };
  }
  async function findGrid(buf){ // the tempo, and where the beats fall: the bass, its onsets; a rough tempo from a stretch of it, then an exact one from the whole track
    try{
      const SR = 8000, hop = 20, hs = hop / SR, W = 60; // (2.5 ms steps; the loudness over 15 ms round each, a whole wave of a kick drum, so it rises smoothly from where the kick starts)
      if(buf.duration < 12) return { bpm: 0, beat0: 0 };
      const all = Math.min(buf.duration, 480);
      // two versions: just the bass (which beat is which), and everything (exactly when each one hits)
      const off = new OfflineAudioContext(2, Math.floor(all * SR), SR), s = off.createBufferSource(), f = off.createBiquadFilter(), f2 = off.createBiquadFilter(), mg = off.createChannelMerger(2);
      s.buffer = buf; f.type = f2.type = 'lowpass'; f.frequency.value = f2.frequency.value = 150; s.connect(f); f.connect(f2); f2.connect(mg, 0, 0); s.connect(mg, 0, 1); mg.connect(off.destination); s.start(0, 0, all);
      const rb = await off.startRendering(), x = rb.getChannelData(0), y = rb.getChannelData(1), N = Math.floor(x.length / hop), env = new Float32Array(N), onAll = new Float32Array(N);
      const cs = new Float64Array(x.length + 1); for(let i = 0; i < x.length; i++) cs[i + 1] = cs[i] + x[i] * x[i];
      for(let i = 0; i < N; i++){ const c = i * hop + hop / 2, a0 = Math.max(0, c - W), a1 = Math.min(x.length, c + W); env[i] = Math.sqrt((cs[a1] - cs[a0]) / Math.max(1, a1 - a0)); }
      for(let i = 1; i < N; i++) onAll[i] = Math.max(0, env[i] - env[i - 1]);
      // rough: the comb, over 70 seconds from a quarter of the way in (in 5 ms steps)
      const i0 = Math.floor(Math.min(all * .25, 40) / hs), n = Math.floor(Math.min(N - i0, Math.floor(70 / hs)) / 2), on = new Float32Array(n), hc = hs * 2;
      for(let i = 0; i < n; i++) on[i] = onAll[i0 + 2 * i] + onAll[i0 + 2 * i + 1];
      const at = t => { const k = Math.floor(t), fr = t - k; return k >= 0 && k + 1 < n ? on[k] * (1 - fr) + on[k + 1] * fr : 0; };
      let best = 0, bs = -1;
      for(let bpm = 70; bpm <= 180; bpm += .1){ const L = 60 / bpm / hc; let sc = 0; for(let i = 0; i < n - 4 * L; i += 2){ const o = on[i]; if(o) sc += o * (at(i + L) + .5 * at(i + 2 * L) + .25 * at(i + 4 * L)); } if(sc > bs){ bs = sc; best = bpm; } }
      while(best < 85) best *= 2; while(best > 175) best /= 2;
      // exact: how well the strongest onsets in the whole track line up with a beat every 60/bpm seconds (the length of their
      // sum round a circle, one turn per beat); its angle is where the beats are
      let mean = 0; for(let i = 0; i < N; i++) mean += onAll[i]; mean /= N;
      const ts = [], ws = []; for(let i = 1; i < N - 1; i++){ const o = onAll[i]; if(o > mean * 2){ ts.push(i * hs); ws.push(o); } }
      const fit = bpm => { const w = 2 * Math.PI * bpm / 60; let re = 0, im = 0; for(let k = 0; k < ts.length; k++){ re += ws[k] * Math.cos(w * ts[k]); im += ws[k] * Math.sin(w * ts[k]); } return { m: Math.hypot(re, im), a: Math.atan2(im, re) }; };
      let fb = best, fm = -1;
      for(let b = best - .4; b <= best + .4; b += .01){ const r = fit(b).m; if(r > fm){ fm = r; fb = b; } }
      for(let b = fb - .01; b <= fb + .01; b += .001){ const r = fit(b).m; if(r > fm){ fm = r; fb = b; } }
      // most tracks are made at a whole (or half) tempo: take it if it lines up (nearly) as well
      for(const q of [Math.round(fb), Math.round(fb * 2) / 2]){ if(Math.abs(q - fb) < .06 && fit(q).m >= fm * .97){ fb = q; break; } }
      const period = 60 / fb, a = fit(fb).a; let beat0 = (a / (2 * Math.PI)) * period; beat0 -= Math.floor(beat0 / period) * period;
      // then exactly: round each beat, where the hit starts (halfway up, from the quiet before it to its loudest), in 1 ms steps
      const cy = new Float64Array(y.length + 1); for(let i = 0; i < y.length; i++) cy[i + 1] = cy[i] + y[i] * y[i];
      const ey = ms => { const c = Math.round(ms * SR / 1000), a0 = Math.max(0, c - 16), a1 = Math.min(y.length, c + 16); return a1 > a0 ? (cy[a1] - cy[a0]) / (a1 - a0) : 0; };
      const offs = [];
      for(let T = beat0 + period; T < all - .1; T += period){
        const t0 = T * 1000 - 60, t1 = T * 1000 + 40; let lo = Infinity, hi = 0, hiAt = t0;
        for(let m = t0; m <= t1; m++){ const e = ey(m); if(e > hi){ hi = e; hiAt = m; } }
        for(let m = t0; m <= hiAt; m++) lo = Math.min(lo, ey(m));
        if(!(hi > lo * 4)) continue; // (no clear hit on this beat)
        const half = lo + (hi - lo) * .25; let m = hiAt; while(m > t0 && ey(m - 1) > half) m--;
        offs.push(m - T * 1000);
      }
      if(offs.length > 16){ offs.sort((p, q) => p - q); beat0 += offs[offs.length >> 1] / 1000; beat0 -= Math.floor(beat0 / period) * period; }
      return { bpm: Math.round(fb * 1000) / 1000, beat0 };
    }catch(e){ return { bpm: 0, beat0: 0 }; }
  }

  // the mixer: 0..1 for every control (0.5 the middle of a knob)
  const V = { 0: { trim: .5, hi: .5, mid: .5, lo: .5, filt: .5, fader: .85 }, 1: { trim: .5, hi: .5, mid: .5, lo: .5, filt: .5, fader: .85 }, master: .8, cross: .5, cuemix: 0, phones: .8 };
  const fcurve = v => v * v * (3 - 2 * v);
  function apply(){
    const t = ac.currentTime;
    master.gain.setTargetAtTime(V.master * 1.25, t, .02);
    const anyPfl = D.some(d => d.pfl);
    D.forEach((d, c) => {
      const v = V[c];
      d.trim.gain.setTargetAtTime(db((v.trim - .5) * 24), t, .02);
      for(const k of ['hi', 'mid', 'lo']){ const x = v[k], g = x <= .02 ? -45 : x < .5 ? (x - .5) / .5 * 26 : (x - .5) / .5 * 6; d[k].gain.setTargetAtTime(g, t, .02); }
      const x = (v.filt - .5) * 2, f = d.filt;
      if(Math.abs(x) < .04){ f.type = 'lowpass'; f.frequency.setTargetAtTime(22050, t, .02); } else if(x < 0){ f.type = 'lowpass'; f.frequency.setTargetAtTime(22050 * Math.pow(150 / 22050, -x), t, .02); } else { f.type = 'highpass'; f.frequency.setTargetAtTime(20 * Math.pow(6000 / 20, x), t, .02); }
      d.fader.gain.setTargetAtTime(fcurve(v.fader), t, .015);
      d.xf.gain.setTargetAtTime(c ? Math.sin(V.cross * Math.PI / 2) : Math.cos(V.cross * Math.PI / 2), t, .015);
      d.cueSend.gain.setTargetAtTime(d.pfl || !anyPfl ? 1 : 0, t, .01); // (no CUE pressed: both decks in the headphones, at full volume, whatever the faders say)
    });
    phCue.gain.setTargetAtTime(Math.cos(V.cuemix * Math.PI / 2), t, .02); phMix.gain.setTargetAtTime(Math.sin(V.cuemix * Math.PI / 2), t, .02);
    phones.gain.setTargetAtTime(V.phones * 1.25, t, .02);
    // what you hear here: the headphones are another device -> master out loud here, the headphones there;
    // one output -> the master, or the headphone mix (PHONES)
    const hearPhones = !phonesOut && listen === 'phones';
    speakers.gain.setTargetAtTime(hearPhones ? 0 : 1, t, .02); phonesLocal.gain.setTargetAtTime(hearPhones ? 1 : 0, t, .02);
  }
  apply();
  const tbuf = new Float32Array(1024);
  const level = an => { an.getFloatTimeDomainData(tbuf); let s = 0; for(let i = 0; i < tbuf.length; i++) s += tbuf[i] * tbuf[i]; return Math.min(1, Math.sqrt(s / tbuf.length) * 2.6); };
  let roomWant = 1;
  // headphones on another output device (Chrome, Edge): a second audio context sent there, fed the headphone mix
  const canSplit = typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype && !!ac.createMediaStreamDestination;
  async function phonesDevice(id){
    if(phonesOut){ try{ phonesOut.ctx.close(); }catch(e){} phones.disconnect(phonesOut.dest); phonesOut = null; }
    if(id){ const dest = ac.createMediaStreamDestination(); phones.connect(dest); const ctx = new AudioContext(); await ctx.setSinkId(id); const src = ctx.createMediaStreamSource(dest.stream); src.connect(ctx.destination); phonesOut = { ctx, dest }; }
    apply();
  }
  return {
    D, V, apply,
    get quantize(){ return quantize; }, set quantize(v){ quantize = !!v; },
    get listen(){ return listen; }, toggleListen(){ listen = listen === 'master' ? 'phones' : 'master'; apply(); return listen; },
    canSplit, phonesDevice, get split(){ return !!phonesOut; },
    pfl(i, on){ D[i].pfl = on === undefined ? !D[i].pfl : on; apply(); },
    cueDown: i => cueDown(D[i]), cueUp: i => cueUp(D[i]), play: i => playBtn(D[i]),
    load: (i, file, onDone) => loadFile(D[i], file, onDone),
    setPitch(i, v){ D[i].sync = false; setPitch(D[i], v); },
    setBpm(i, b){ D[i].sync = false; setBpm(D[i], b); },
    bpmNow: i => bpmNow(D[i]),
    range(i){ const d = D[i]; const r = d.range, eff = d.pitch * r; d.range = r === .08 ? .16 : r === .16 ? .5 : .08; d.pitch = Math.max(-1, Math.min(1, eff / d.range)); retune(d); },
    sync(i, on){ const d = D[i]; d.sync = on === undefined ? !d.sync : on; if(d.sync){ matchTempo(d); if(d.playing){ tick(d); align(d); seek(d, d.pos); } } return d.sync; },
    bend(i, v, smooth){ const d = D[i]; d.nudgeTo = v; if(!smooth){ d.nudge = v; retune(d); } }, // (smooth: eases in and out, like DJ software's pitch bend buttons)
    setCue(i, t){ const d = D[i]; if(!d.buf) return; d.cue = Math.max(0, Math.min(d.buf.duration - .05, t)); if(!d.playing) d.pos = d.cue; },
    start(i){ seek(D[i], 0); },
    scrub(i, sec){ const d = D[i]; if(!d.buf) return; if(d.playing) seek(d, d.pos + sec); else d.pos = Math.max(0, Math.min(d.buf.duration, d.pos + sec)); },
    seek: (i, t) => seek(D[i], t),
    rate: i => rate(D[i]),
    levels: () => [level(D[0].meter), level(D[1].meter), level(mMeter)],
    tick(dt, near){ // every frame: positions; sync keeping the beats together
      D.forEach(d => { if(d.nudge !== d.nudgeTo){ d.nudge += (d.nudgeTo - d.nudge) * (1 - Math.exp(-dt / .18)); if(Math.abs(d.nudge - d.nudgeTo) < 2e-4) d.nudge = d.nudgeTo; retune(d); } });
      D.forEach(d => { tick(d); if(d.playing && ac.currentTime >= d.startAt) d.angle += dt * 3.49 * rate(d); if(d.playing && d.buf && d.pos >= d.buf.duration - .02){ stop(d); d.pos = d.buf.duration; d.previewing = false; } });
      D.forEach(d => {
        if(!d.sync || !d.playing || !d.bpm || ac.currentTime < d.startAt) return; const l = leader(d); if(!l || ac.currentTime < l.startAt) return;
        const want = bpmNow(l) / d.bpm - 1; if(Math.abs(want - d.pitch * d.range) > .0005){ if(Math.abs(want) > d.range) d.range = Math.abs(want) <= .16 ? .16 : .5; d.pitch = want / d.range; }
        let diff = phase(l) - phase(d); if(diff > .5) diff -= 1; if(diff < -.5) diff += 1;
        // you're nudging one of them (by hand, by ear): sync lets go; when you let go, where you've put the beats is where it keeps them
        if(d.nudge || l.nudge){ d.nudged = true; d.bend = 0; retune(d); return; }
        if(d.nudged){ d.nudged = false; d.beat0 -= diff * period(d); d.bend = 0; retune(d); return; }
        if(Math.abs(diff) > .25) seek(d, d.pos + diff * period(d)); else { d.bend = Math.max(-.02, Math.min(.02, diff * .5)); }
        retune(d);
      });
      room.gain.setTargetAtTime(near ? 1 : roomWant, ac.currentTime, .15);
    },
    setRoom: g => { roomWant = g; },
    playing: () => D.some(d => d.playing),
    stopAll(){ D.forEach(stop); },
  };
}
