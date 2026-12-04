// Time of day and weather for the street: the real sun over Shoreditch right now, and the live weather there
// (Open-Meteo, free, no key), or whatever you pick in the Sky panel.
import * as THREE from 'three';
import { NIGHT, PAVE } from './world.js';
import { PSX_MATS } from './people.js';

const LAT = 51.5245, LON = -0.0782, RAD = Math.PI / 180;

// where the sun is (altitude, and azimuth clockwise from north), from the standard low-precision solar formulae
export function sunPosition(date) {
  const d = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
  const H = (gmst * 15 + LON) * RAD - ra, lat = LAT * RAD;
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));
  return { alt, az };
}
// towards the sun in street coordinates (x east, y up, z south)
const towards = (alt, az) => new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));

// London's clock, whatever time zone the viewer is in
export function londonHours(date) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  return +p.find((x) => x.type === 'hour').value + +p.find((x) => x.type === 'minute').value / 60;
}
function dateAtLondon(hours) { // today, at that London time
  const now = new Date(), off = londonHours(now) - (now.getUTCHours() + now.getUTCMinutes() / 60);
  const d = new Date(now); d.setUTCHours(0, 0, 0, 0); return new Date(d.getTime() + (((hours - off) % 24 + 24) % 24) * 3600e3);
}

// the kinds of weather, as numbers the lighting can blend between
export const WEATHER = {
  clear: { label: 'Sunny', cloud: 0, rain: 0, snow: 0, fog: 0 },
  partly: { label: 'Sunny spells', cloud: 0.45, rain: 0, snow: 0, fog: 0 },
  cloudy: { label: 'Grey', cloud: 1, rain: 0, snow: 0, fog: 0.2 },
  rain: { label: 'Rain', cloud: 1, rain: 1, snow: 0, fog: 0.45 },
  snow: { label: 'Snow', cloud: 1, rain: 0, snow: 1, fog: 0.5 },
  fog: { label: 'Fog', cloud: 1, rain: 0, snow: 0, fog: 1 },
};
function fromWMO(code, cloud, precip) {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 || precip > 0.05) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (code === 3 || cloud >= 80) return 'cloudy';
  if (code === 2 || cloud >= 35) return 'partly';
  return 'clear';
}
const DESC = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Fog', 51: 'Drizzle', 53: 'Drizzle', 55: 'Drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
  80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm' };

export function makeSky({ scene, renderer, sun, hemi, skyMat, W, touch }) {
  const state = { live: true, hours: null, weatherKey: 'live', live_w: null, desc: '', temp: null, cur: { ...WEATHER.partly }, dir: new THREE.Vector3(0, 1, 0), dark: 0 };
  const C = (h) => new THREE.Color(h);
  const tmp = new THREE.Color(), tmp2 = new THREE.Color();

  // ---- the live weather (every 10 minutes)
  async function fetchWeather() {
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code,cloud_cover,precipitation&timezone=Europe%2FLondon`;
      const j = await (await fetch(u)).json(), c = j.current;
      state.live_w = fromWMO(c.weather_code, c.cloud_cover, c.precipitation);
      state.desc = DESC[c.weather_code] || WEATHER[state.live_w].label; state.temp = Math.round(c.temperature_2m);
    } catch { if (!state.live_w) { state.live_w = 'partly'; state.desc = ''; } }
    state.changed?.();
  }
  fetchWeather(); setInterval(fetchWeather, 10 * 60e3);

  // ---- rain and snow, in a box that follows the camera
  const N = touch ? 2200 : 5000, BOX = 50, HGT = 26;
  const rainGeo = new THREE.BufferGeometry(), rp = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * BOX, y = Math.random() * HGT, z = (Math.random() - 0.5) * BOX; rp.set([x, y, z, x + 0.04, y - 0.55, z + 0.02], i * 6); }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaebdcc, transparent: true, opacity: 0.38, depthWrite: false }));
  rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const snowGeo = new THREE.BufferGeometry(), sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) sp.set([(Math.random() - 0.5) * BOX, Math.random() * HGT, (Math.random() - 0.5) * BOX], i * 3);
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const flake = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: flake, color: 0xffffff, size: 0.07, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false; snow.visible = false; scene.add(snow);

  // ---- street lamps at night: a glowing head, a halo, a pool of light on the pavement, and real lights on the nearest few
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const L = W.lamps;
  const halos = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(L.flat(), 3)),
    new THREE.PointsMaterial({ map: glowTex, color: 0xffc98a, size: 2.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halos.frustumCulled = false; scene.add(halos);
  const pools = (() => {
    const p = [], u = [], s = 4.8;
    for (const [x, , z] of L) { const y = PAVE + 0.035; const q = [[x - s, z - s, 0, 0], [x + s, z - s, 1, 0], [x + s, z + s, 1, 1], [x - s, z + s, 0, 1]];
      for (const k of [0, 2, 1, 0, 3, 2]) { p.push(q[k][0], y, q[k][1]); u.push(q[k][2], q[k][3]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb56b, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m;
  })();
  const near = Array.from({ length: touch ? 4 : 8 }, () => { const l = new THREE.PointLight(0xffc48a, 0, 18, 1.3); scene.add(l); return l; });
  let nearT = 0;
  // a lamp knocked over goes out (its glow and its pool), and comes back on when it's put back
  const lampOff = new Set();
  function lamp(i, on) {
    if (!L[i]) return; if (on) lampOff.delete(i); else lampOff.add(i);
    const hp = halos.geometry.attributes.position; hp.setY(i, on ? L[i][1] : -999); hp.needsUpdate = true;
    const pp = pools.geometry.attributes.position; for (let k = 0; k < 6; k++) pp.setY(i * 6 + k, on ? PAVE + 0.035 : -999); pp.needsUpdate = true;
    nearT = 0;
  }

  // ---- reflections and soft light come from the current sky (redone every couple of seconds)
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat.clone()); envSky.material.uniforms = skyMat.uniforms; envScene.add(envSky);
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(9.5, 24), new THREE.MeshBasicMaterial({ color: 0x3a3a3c })); envGround.rotation.x = -Math.PI / 2; envGround.position.y = -0.3; envScene.add(envGround);
  let envT = 0, envRT = null;
  function refreshEnv() { const rt = pmrem.fromScene(envScene, 0.02); scene.environment = rt.texture; envRT?.dispose(); envRT = rt; }

  // ---- the controls in the Sky panel
  function setTime(h) { state.live = h === null; state.hours = h; state.changed?.(); }
  function setWeather(k) { state.weatherKey = k; state.changed?.(); }
  function now() { return state.live ? new Date() : dateAtLondon(state.hours); }
  function weatherNow() { return state.weatherKey === 'live' ? state.live_w || 'partly' : state.weatherKey; }

  // ---- every frame: blend towards the target look, move the precipitation
  const SKY = {
    dayTop: C(0x4a82c4), dayBot: C(0xcfdfeb), greyTop: C(0x8d949a), greyBot: C(0xb9bdbf),
    duskTop: C(0x3d5682), duskBot: C(0xf0a060), nightTop: C(0x0b1222), nightBot: C(0x2a2a33),
  };
  function update(dt, camera, P) {
    const date = now(), { alt, az } = sunPosition(date), wk = weatherNow(), tgt = WEATHER[wk];
    const k = Math.min(1, dt * 1.5); // ease weather changes
    for (const key of ['cloud', 'rain', 'snow', 'fog']) state.cur[key] += (tgt[key] - state.cur[key]) * k;
    const { cloud, rain: wet, snow: snw, fog } = state.cur;
    const day = THREE.MathUtils.smoothstep(alt / RAD, -7, 4), dusk = Math.max(0, 1 - Math.abs(alt / RAD - 1) / 9) * (1 - cloud * 0.8);
    state.dark = 1 - day;

    // the sun (or, at night, a dim moon from the opposite side so shapes still read)
    const sunUp = alt > -0.02;
    const dir = sunUp ? towards(Math.max(alt, 0.05), az) : towards(0.6, az + Math.PI);
    state.dir.copy(dir);
    const elev = Math.max(0, Math.sin(alt));
    sun.intensity = sunUp ? THREE.MathUtils.lerp(3.2, 0.55, cloud) * Math.min(1, elev * 3.2 + 0.15) : 0.45 * (1 - cloud * 0.5);
    tmp.setHSL(0.09, 0.85, 0.5 + 0.5 * Math.min(1, elev * 2.5)); sun.color.copy(sunUp ? tmp.lerp(C(0xfff4e6), Math.min(1, elev * 2)) : C(0x9fb4dd));
    if (!sunUp) sun.color.lerp(C(0xc9d0dc), cloud);
    sun.shadow.intensity = sunUp ? THREE.MathUtils.lerp(1, 0.28, cloud) : 0.5;
    sun.shadow.radius = THREE.MathUtils.lerp(1.2, 7, cloud);

    // sky and fog
    const top = tmp.copy(SKY.dayTop).lerp(SKY.duskTop, dusk).lerp(SKY.greyTop, cloud * day).lerp(SKY.nightTop, 1 - day);
    const bot = tmp2.copy(SKY.dayBot).lerp(SKY.duskBot, dusk).lerp(SKY.greyBot, cloud * day).lerp(SKY.nightBot, 1 - day);
    bot.lerp(C(0x4a3c2e), (0.35 + cloud * 0.5) * (1 - day)); // the city's orange glow, stronger on low cloud
    skyMat.uniforms.top.value.copy(top); skyMat.uniforms.bot.value.copy(bot);
    scene.fog.color.copy(bot); scene.background.copy(bot);
    scene.fog.near = THREE.MathUtils.lerp(100, 22, fog); scene.fog.far = THREE.MathUtils.lerp(430, 190, fog); // a bit of haze down the long streets
    // the sky itself: clouds drifting, the sun's disc and glow
    const su = skyMat.uniforms; su.uTime.value += dt; su.uCloud.value = cloud; su.uDay.value = day;
    su.uSunDir.value.copy(towards(alt, az)); su.uSunCol.value.copy(sun.color).multiplyScalar(sunUp ? Math.min(1, elev * 4 + 0.2) : 0);
    // the San Andreas-style grade for the time and weather (the post pass applies it)
    const gday = { tint: [1.05, 1.0, 0.9], sat: 1.12, contrast: 1.06, lift: [0.02, 0.015, 0], glow: 0.35, vig: 0.35 };
    const gdusk = { tint: [1.16, 0.96, 0.8], sat: 1.2, contrast: 1.05, lift: [0.03, 0.01, 0], glow: 0.5, vig: 0.4 };
    const gnight = { tint: [0.86, 0.96, 1.1], sat: 0.85, contrast: 1.1, lift: [0, 0.012, 0.03], glow: 0.75, vig: 0.5 };
    const ggrey = { tint: [0.98, 1.0, 1.03], sat: 0.84, contrast: 1.0, lift: [0.01, 0.012, 0.015], glow: 0.3, vig: 0.38 };
    const grain = { tint: [0.92, 0.98, 1.06], sat: 0.76, contrast: 1.04, lift: [0, 0.01, 0.025], glow: 0.55, vig: 0.45 };
    const mixg = (a, b, t) => ({ tint: a.tint.map((v, i) => v + (b.tint[i] - v) * t), sat: a.sat + (b.sat - a.sat) * t, contrast: a.contrast + (b.contrast - a.contrast) * t,
      lift: a.lift.map((v, i) => v + (b.lift[i] - v) * t), glow: a.glow + (b.glow - a.glow) * t, vig: a.vig + (b.vig - a.vig) * t });
    let gr = mixg(gday, gdusk, dusk); gr = mixg(gr, ggrey, cloud * 0.85 * day); gr = mixg(gr, grain, wet * day); gr = mixg(gr, gnight, 1 - day);
    state.grade = { tint: new THREE.Vector3(...gr.tint), sat: gr.sat, contrast: gr.contrast, lift: new THREE.Vector3(...gr.lift), glow: gr.glow, vig: gr.vig };
    state.wet = wet; state.day = day;

    // fill light: bright and even under cloud, blue and dim at night
    hemi.intensity = THREE.MathUtils.lerp(0.55, THREE.MathUtils.lerp(0.95, 1.55, cloud), day);
    hemi.color.copy(C(0xcfe0f7)).lerp(C(0xdfe2e4), cloud).lerp(C(0x6f7fa6), 1 - day);
    hemi.groundColor.copy(C(0x7a6b5a)).lerp(C(0x4a3a2a), 1 - day); // (street light bouncing up off the pavement)
    scene.environmentIntensity = THREE.MathUtils.lerp(0.15, 0.5, day);
    envGround.material.color.copy(C(0x46433f)).multiplyScalar(0.15 + 0.85 * day);
    envT -= dt; if (envT <= 0) { envT = 2; refreshEnv(); }
    // the characters are unlit (painted shading, as in the meeting room): dim them with the light
    const lum = THREE.MathUtils.lerp(0.42, THREE.MathUtils.lerp(1, 0.88, cloud), day);
    for (const m of PSX_MATS) m.color.setScalar(lum);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.5, 1.0, day);

    // lit windows: offices in the working day, homes in the evening, few in the small hours; shops until late
    const h = londonHours(date);
    const busy = h >= 7 && h < 19 ? 0.55 : h >= 19 && h < 23.5 ? 0.45 : h >= 5.5 && h < 7 ? 0.3 : 0.16;
    NIGHT.uLit.value = Math.max(1 - day, Math.max(0, cloud - 0.7) * day * 1.2 * (h >= 8 && h < 18 ? 1 : 0)); // (only gloomy days light the offices)
    NIGHT.uFrac.value = busy; NIGHT.uShopFrac.value = h >= 8 && h < 22.5 ? 0.92 : 0.15;

    // lamps on at dusk
    const lampsOn = THREE.MathUtils.smoothstep(1 - day + cloud * 0.25 * (1 - day * 0.6), 0.35, 0.75);
    halos.material.opacity = lampsOn; pools.material.opacity = lampsOn * 0.7;
    nearT -= dt;
    if (nearT <= 0) {
      nearT = 0.5;
      const byDist = L.filter((l, i) => !lampOff.has(i)).map((l) => [l, (l[0] - P.x) ** 2 + (l[2] - P.z) ** 2]).sort((a, b) => a[1] - b[1]);
      near.forEach((pl, i) => { const l = byDist[i]; if (l) pl.position.set(l[0][0], l[0][1] - 0.3, l[0][2]); });
    }
    for (const pl of near) pl.intensity = lampsOn * 90;

    // wet streets in the rain
    for (const key of ['road', 'pave', 'setts', 'kerb', 'd_brickpave', 'd_plazastone', 'd_channel']) { const m = W.mats[key]; if (!m) continue; m.roughness = THREE.MathUtils.lerp(0.95, 0.42, wet); m.color.setScalar(THREE.MathUtils.lerp(1, 0.62, wet)); }

    // rain and snow
    rain.visible = wet > 0.05; snow.visible = snw > 0.05;
    rain.material.opacity = 0.38 * wet * (0.6 + 0.4 * day); snow.material.opacity = 0.9 * snw;
    if (rain.visible || snow.visible) {
      const cx = camera.position.x, cy = camera.position.y - 6, cz = camera.position.z;
      if (rain.visible) {
        const a = rainGeo.attributes.position.array, fall = 14 * dt;
        for (let i = 0; i < N; i++) {
          const o = i * 6; let y = a[o + 1] - fall;
          if (y < cy - 2 || Math.abs(a[o] - cx) > BOX / 2 || Math.abs(a[o + 2] - cz) > BOX / 2) { a[o] = cx + (Math.random() - 0.5) * BOX; a[o + 2] = cz + (Math.random() - 0.5) * BOX; y = cy + HGT * (0.5 + Math.random() * 0.5); }
          a[o + 1] = y; a[o + 3] = a[o] + 0.04; a[o + 4] = y - 0.55; a[o + 5] = a[o + 2] + 0.02;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
      if (snow.visible) {
        const a = snowGeo.attributes.position.array, t = performance.now() / 1000;
        for (let i = 0; i < N; i++) {
          const o = i * 3; let y = a[o + 1] - 1.1 * dt; a[o] += Math.sin(t * 0.8 + i) * 0.25 * dt;
          if (y < cy - 2 || Math.abs(a[o] - cx) > BOX / 2 || Math.abs(a[o + 2] - cz) > BOX / 2) { a[o] = cx + (Math.random() - 0.5) * BOX; a[o + 2] = cz + (Math.random() - 0.5) * BOX; y = cy + HGT * Math.random(); }
          a[o + 1] = y;
        }
        snowGeo.attributes.position.needsUpdate = true;
      }
    }
    return { h, wk };
  }

  function label() {
    const h = state.live ? londonHours(new Date()) : state.hours, hh = Math.floor(h), mm = Math.round((h - hh) * 60) % 60;
    const t = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const w = state.weatherKey === 'live' ? (state.desc || WEATHER[weatherNow()].label) + (state.temp !== null ? ` ${state.temp}°` : '') : WEATHER[state.weatherKey].label;
    return `${t} · ${w}`;
  }
  return { state, update, setTime, setWeather, label, weatherNow, lamp };
}
