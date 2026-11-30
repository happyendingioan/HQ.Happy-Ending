/*
  The Happy Rooms: the photocopiers (eggs.js opens this). Copy art, the old way: you're on the glass (your camera, or a
  picture you put there), you press START, and the light bar sweeps up the glass. Each line of the copy is taken at the
  moment the bar passes it, so whatever moves while it's going gets stretched, smeared, doubled, sliced (what copy
  artists call copy motion). Then it comes out as toner on paper: hard blacks, grain, streaks.
  DARKNESS is the copier's density dial. COPY THE COPY puts the print back on the glass: each go, it degrades a bit more.
  The copy can be saved, or pinned up on the noticeboard by the vending machine (in this browser).
*/
export function makeCopier({ openOv, ov, audio, tone, hiss, pin }){
  const W = 640, Hh = 480;
  const css = document.createElement('style');
  css.textContent = `
  .copier{width:min(980px,96vw);background:#d9d6cc;color:#17171a;border-radius:14px;padding:16px;box-shadow:0 30px 80px #000;font:600 13px/1.3 "Bricolage Grotesque",system-ui,sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:14px;box-sizing:border-box;max-height:92vh;overflow:auto}
  .copier h3{margin:0 0 6px;font:400 22px Anton,Impact,sans-serif;text-transform:uppercase;letter-spacing:.02em}
  .copier .glass{position:relative;background:#0b1410;border-radius:8px;overflow:hidden;aspect-ratio:4/3;border:6px solid #3a3a3e;touch-action:none;cursor:grab}
  .copier .glass canvas,.copier .print canvas{width:100%;height:100%;display:block}
  .copier .print{position:relative;background:#f6f4ee;border-radius:4px;aspect-ratio:4/3;box-shadow:0 6px 18px #0006;overflow:hidden}
  .copier .print .empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:30px;color:#888;font-weight:500}
  .copier .panel{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:12px;align-items:center;background:#2a2a2e;color:#e9e4d8;border-radius:10px;padding:10px 12px}
  .copier .panel label{display:flex;align-items:center;gap:6px}
  .copier .panel input[type=range]{accent-color:#7fe08a;width:110px}
  .copier .cpl{background:#9fbf7a;color:#1d2a14;font:700 14px monospace;padding:6px 10px;border-radius:4px;min-width:140px}
  .copier button{border:0;border-radius:99px;padding:10px 16px;font:700 14px/1 inherit;cursor:pointer;background:#e9e4d8;color:#17171a}
  .copier button.start{background:#3fb950;color:#0b1a0e;font-size:16px;padding:12px 22px}
  .copier button:disabled{opacity:.45;cursor:default}
  .copier .tip{grid-column:1/-1;opacity:.7;font-weight:500;margin:0}
  .copier .file{position:relative;overflow:hidden}.copier .file input{position:absolute;inset:0;opacity:0;cursor:pointer}
  @media (max-width:760px){ .copier{grid-template-columns:1fr} }
  `;
  document.head.append(css);

  function open(){
    openOv(`<div class="copier">
      <div><h3>The glass</h3><div class="glass"><canvas class="gl" width="${W}" height="${Hh}"></canvas></div></div>
      <div><h3>The copy</h3><div class="print"><canvas class="pr" width="${W}" height="${Hh}"></canvas><div class="empty">Press START, then move about while the light bar goes over the glass.</div></div></div>
      <div class="panel"><span class="cpl">READY</span>
        <label>DARKNESS <input class="dark" type="range" min="0" max="1" step="0.01" value="0.55"></label>
        <label>INK <select class="ink"><option value="bw" selected>Black &amp; white</option><option value="colour">Full colour</option></select></label>
        <label>SCAN <select class="dir"><option value="up" selected>↑ Up the glass</option><option value="across">→ Across the glass</option></select></label>
        <label>SPEED <select class="speed"><option value="7">Slow</option><option value="4" selected>Normal</option><option value="2">Fast</option></select></label>
        <button class="start" type="button">▶ START</button><button class="again" type="button" disabled>Copy the copy</button>
        <button class="save" type="button" disabled>Save</button><button class="pin" type="button" disabled>Pin it up</button>
        <button class="file" type="button">Put a picture on the glass<input type="file" accept="image/*"></button></div>
      <p class="tip">It copies a line at a time as the bar goes over (up the glass, or across it: SCAN): move, turn, slide your hand along with it, or (with a picture) drag it about while it scans. That's copy art.</p></div>`, () => {});
    const root = ov(), q = s => root.querySelector(s);
    const gl = q('.gl'), gx = gl.getContext('2d'), pr = q('.pr'), px = pr.getContext('2d'), lcd = q('.cpl');
    const src = document.createElement('canvas'); src.width = W; src.height = Hh; const sx = src.getContext('2d'); // what's on the glass, this moment
    const raw = document.createElement('canvas'); raw.width = W; raw.height = Hh; const rx = raw.getContext('2d');  // the scan, line by line
    let video = null, stream = null, pic = null, picAt = { x: 0, y: 0, s: 1 }, scan = null, printed = false, alive = true, generation = 0;

    // the camera (or a picture)
    (async () => {
      try{
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
        video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = stream; await video.play();
      }catch(e){ lcd.textContent = 'NO CAMERA: ADD A PICTURE'; }
    })();
    q('.file input').addEventListener('change', e => { const f = e.target.files[0]; if(!f) return; const im = new Image(); im.onload = () => { pic = im; const k = Math.max(W / im.width, Hh / im.height); picAt = { x: 0, y: 0, s: k }; lcd.textContent = 'READY'; }; im.src = URL.createObjectURL(f); });
    // drag the picture about on the glass (and scroll to size it)
    let drag = null;
    gl.parentElement.addEventListener('pointerdown', e => { if(!pic) return; drag = { x: e.clientX, y: e.clientY, ox: picAt.x, oy: picAt.y }; gl.parentElement.setPointerCapture(e.pointerId); });
    gl.parentElement.addEventListener('pointermove', e => { if(!drag) return; const r = gl.getBoundingClientRect(), k = W / r.width; picAt.x = drag.ox + (e.clientX - drag.x) * k; picAt.y = drag.oy + (e.clientY - drag.y) * k; });
    gl.parentElement.addEventListener('pointerup', () => { drag = null; });
    gl.parentElement.addEventListener('wheel', e => { if(!pic) return; e.preventDefault(); picAt.s *= e.deltaY < 0 ? 1.06 : 1 / 1.06; }, { passive: false });

    function frameSource(){ // the glass, now: the camera mirrored (so it moves the way you do), or the picture where you've put it
      sx.fillStyle = '#000'; sx.fillRect(0, 0, W, Hh);
      if(pic){ const w = pic.width * picAt.s, h = pic.height * picAt.s; sx.drawImage(pic, (W - w) / 2 + picAt.x, (Hh - h) / 2 + picAt.y, w, h); }
      else if(video && video.readyState >= 2){ const vw = video.videoWidth, vh = video.videoHeight, k = Math.max(W / vw, Hh / vh); sx.save(); sx.translate(W, 0); sx.scale(-1, 1); sx.drawImage(video, (W - vw * k) / 2, (Hh - vh * k) / 2, vw * k, vh * k); sx.restore(); }
    }
    function start(fromPrint){
      if(scan) return; const dur = +q('.speed').value, across = q('.dir').value === 'across';
      if(!fromPrint && !pic && !(video && video.readyState >= 2)) { lcd.textContent = 'NOTHING ON THE GLASS'; return; }
      if(fromPrint){ pic = null; generation++; const im = document.createElement('canvas'); im.width = W; im.height = Hh; im.getContext('2d').drawImage(pr, 0, 0); scan = { t: 0, dur, row: Hh, col: 0, across, from: im }; }
      else { generation = 0; scan = { t: 0, dur, row: Hh, col: 0, across }; }
      rx.fillStyle = '#000'; rx.fillRect(0, 0, W, Hh); q('.print .empty').style.display = 'none';
      for(const b of root.querySelectorAll('.panel button, .panel select')) b.disabled = true;
      lcd.textContent = 'COPYING…';
      const a = audio && audio(); if(a){ tone(110, 0, dur, { type: 'sawtooth', vol: .02 }); tone(55, 0, dur, { type: 'square', vol: .02 }); hiss(0, dur, { vol: .02, freq: 600, q: .5 }); }
    }
    q('.start').onclick = () => start(false);
    q('.again').onclick = () => start(true);
    q('.save').onclick = () => { const a = document.createElement('a'); a.download = `happy-rooms-copy-${Date.now()}.png`; a.href = pr.toDataURL('image/png'); a.click(); };
    q('.pin').onclick = () => { const t = document.createElement('canvas'); t.width = 320; t.height = 240; t.getContext('2d').drawImage(pr, 0, 0, 320, 240); pin(t.toDataURL('image/jpeg', .72)); q('.pin').disabled = true; }; // (the right way up, as it was copied)

    // toner on paper: the density dial, grain, hard edges, a streak or two from a dirty drum
    function toner(){
      if(q('.ink').value === 'colour') return colourToner();
      const img = rx.getImageData(0, 0, W, Hh), d = img.data, dark = +q('.dark').value, gamma = .6 + dark * 1.6, cut = .35 + dark * .3;
      const streaks = []; for(let i = 0; i < 2 + generation; i++) streaks.push([Math.random() * W, 1 + Math.random() * 3, .25 + Math.random() * .4]);
      for(let y = 0; y < Hh; y++) for(let x = 0; x < W; x++){
        const i = (y * W + x) * 4; let v = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255;
        v = Math.pow(v, gamma); v = (v - cut) * (3.2 + generation * .6) + .5;                  // the contrast of toner
        v += (Math.random() - .5) * (.25 + generation * .08);                                    // grain
        for(const [sxp, w, k] of streaks) if(Math.abs(x - sxp) < w) v -= k * (.6 + .4 * Math.sin(y * .05 + sxp));
        if(x < 6 || x > W - 7 || y < 5 || y > Hh - 6) v -= .5;                                    // the lid's shadow round the edge
        v = v > .5 ? 1 : v < .2 ? 0 : (v - .2) / .3;                                             // hard blacks and paper whites
        const o = Math.max(0, Math.min(1, v));
        d[i] = 246 * o + 18 * (1 - o); d[i + 1] = 244 * o + 18 * (1 - o); d[i + 2] = 238 * o + 22 * (1 - o); d[i + 3] = 255;
      }
      px.putImageData(img, 0, 0);
      if(generation){ px.globalAlpha = .15; px.drawImage(pr, 1 + generation, 0); px.globalAlpha = 1; } // (a copy of a copy slips a little)
    }

    // a colour copier: loud, flat colours (a few steps of each ink), grain, the colours not quite lined up, and the same dirty drum
    function colourToner(){
      const img = rx.getImageData(0, 0, W, Hh), s = new Uint8ClampedArray(img.data), d = img.data, dark = +q('.dark').value, gamma = .7 + dark * 1.3;
      const streaks = []; for(let i = 0; i < 2 + generation; i++) streaks.push([Math.random() * W, 1 + Math.random() * 3, .2 + Math.random() * .35]);
      const shift = [[2 + generation, 0], [0, 0], [-1 - generation, 1]]; // (red and blue a little off: misregistration)
      const steps = 5 - Math.min(2, generation); // (flatter, each copy of a copy)
      for(let y = 0; y < Hh; y++) for(let x = 0; x < W; x++){
        const i = (y * W + x) * 4, grain = (Math.random() - .5) * (.18 + generation * .06);
        let edge = 0; for(const [sxp, w, k] of streaks) if(Math.abs(x - sxp) < w) edge -= k * (.6 + .4 * Math.sin(y * .05 + sxp));
        if(x < 6 || x > W - 7 || y < 5 || y > Hh - 6) edge -= .45;
        for(let c = 0; c < 3; c++){
          const xx = Math.min(W - 1, Math.max(0, x + shift[c][0])), yy = Math.min(Hh - 1, Math.max(0, y + shift[c][1]));
          let v = s[(yy * W + xx) * 4 + c] / 255;
          v = Math.pow(v, gamma); v = (v - .5) * (1.7 + generation * .25) + .52 + grain + edge;   // punchy, grainy
          v = Math.round(Math.max(0, Math.min(1, v)) * (steps - 1)) / (steps - 1);                // a few flat steps of ink
          d[i + c] = [246, 244, 238][c] * v + [24, 18, 30][c] * (1 - v);                           // on the paper, with the toner's not-quite-black
        }
        d[i + 3] = 255;
      }
      px.putImageData(img, 0, 0);
      if(generation){ px.globalAlpha = .15; px.drawImage(pr, 1 + generation, 0); px.globalAlpha = 1; }
    }

    function keepCopy(){ // (the last few copies, for the computers' email: attach one)
      try{ const t = document.createElement('canvas'); t.width = 480; t.height = 360; t.getContext('2d').drawImage(pr, 0, 0, 480, 360);
        const l = JSON.parse(localStorage.getItem('upbyere-copylog') || '[]'); l.push({ at: Date.now(), src: t.toDataURL('image/jpeg', .78) }); localStorage.setItem('upbyere-copylog', JSON.stringify(l.slice(-8))); }catch(e){}
    }
    let last = performance.now();
    (function loop(){
      if(!alive) return;
      if(root.hidden || !root.contains(gl)){ alive = false; if(stream) stream.getTracks().forEach(t => t.stop()); return; } // (the copier's been closed)
      requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      if(scan && scan.from){ sx.drawImage(scan.from, Math.sin(now / 300) * 2, 0); } else frameSource();
      gx.drawImage(src, 0, 0);
      if(scan && scan.across){ // the bar goes across, left to right: a column at a time
        scan.t += dt; const col = Math.min(W, Math.round(W * scan.t / scan.dur));
        if(col > scan.col){ rx.drawImage(src, scan.col, 0, col - scan.col, Hh, scan.col, 0, col - scan.col, Hh); scan.col = col; }
        const g = gx.createLinearGradient(col - 26, 0, col + 26, 0); g.addColorStop(0, 'rgba(160,255,170,0)'); g.addColorStop(.5, 'rgba(220,255,225,.95)'); g.addColorStop(1, 'rgba(160,255,170,0)');
        gx.fillStyle = g; gx.fillRect(col - 26, 0, 52, Hh); gx.fillStyle = 'rgba(0,0,0,.35)'; gx.fillRect(col + 26, 0, W, Hh);
        px.fillStyle = '#f6f4ee'; px.fillRect(0, 0, W, Hh); if(col > 0){ px.globalAlpha = .9; px.drawImage(raw, 0, 0, col, Hh, 0, 0, col, Hh); px.globalAlpha = 1; }
      }
      else if(scan){
        scan.t += dt; const row = Math.max(0, Math.round(Hh * (1 - scan.t / scan.dur)));
        if(row < scan.row){ rx.drawImage(src, 0, row, W, scan.row - row, 0, row, W, scan.row - row); scan.row = row; } // the lines the bar's just passed, as they are right now
        // the light bar on the glass, and the copy forming beside it
        const g = gx.createLinearGradient(0, row - 26, 0, row + 26); g.addColorStop(0, 'rgba(160,255,170,0)'); g.addColorStop(.5, 'rgba(220,255,225,.95)'); g.addColorStop(1, 'rgba(160,255,170,0)');
        gx.fillStyle = g; gx.fillRect(0, row - 26, W, 52); gx.fillStyle = 'rgba(0,0,0,.35)'; gx.fillRect(0, 0, W, row - 26);
        px.fillStyle = '#f6f4ee'; px.fillRect(0, 0, W, Hh); if(row < Hh){ px.globalAlpha = .9; px.drawImage(raw, 0, row, W, Hh - row, 0, row, W, Hh - row); px.globalAlpha = 1; }
      }
      if(scan){
        if(scan.t >= scan.dur){ scan = null; toner(); printed = true; keepCopy(); lcd.textContent = generation ? `COPY OF A COPY ×${generation}` : 'DONE · TAKE YOUR COPY'; for(const b of root.querySelectorAll('.panel button, .panel select')) b.disabled = false;
          const a = audio && audio(); if(a){ hiss(0, .9, { vol: .03, freq: 2200, q: .8 }); tone(880, .9, .08, { vol: .03 }); } }
      }
    })();
  }
  return { open };
}
