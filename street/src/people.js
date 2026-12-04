// The PSX characters from the Happy Rooms meeting room (same models, same Mixamo animations, same PSX texture wobble),
// in their own clothes for the street. Retargeting is the meeting room's own code (characters.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const PEOPLE = ['Male_01_Workwear', 'Male_02_Bowling_Shirt', 'Male_03_Plaid_Shirt', 'Male_04_Orange_Polo', 'Male_05_Tropical_Shirt',
  'Female_01_Urban_Tank', 'Female_02_Blue_Blouse', 'Female_03_Plaid_Shirt', 'Female_04_Classic_Top', 'Female_05_Sportswear'];
export const SCALE = 1.75 / 4.62; // the models are modelled at about 4.6 units tall

// PlayStation textures weren't perspective-corrected, so they swim a little (boardroom.js)
// every character material, so the street can dim them at night (they're unlit, with painted-on shading)
export const PSX_MATS = new Set();
let SNAP = (m) => m; export function setSnap(fn) { SNAP = fn; }
export function psx(mat){
  PSX_MATS.add(mat);
  mat.onBeforeCompile = sh => {
    if(!sh.vertexShader.includes('vMapUv')) return;
    sh.vertexShader = sh.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying float vAffW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_MAP\n vAffW = gl_Position.w; vMapUv *= gl_Position.w;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvarying float vAffW;')
      .replace(/texture2D\( map, vMapUv \)/g, 'texture2D( map, vMapUv / vAffW )').replace(/texture\( map, vMapUv \)/g, 'texture( map, vMapUv / vAffW )');
  };
  mat.customProgramCacheKey = () => 'psx';
  return SNAP(mat);
}

const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const KID = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', Head: 'HeadTop_End',
  LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandMiddle1',
  RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', RightHand: 'RightHandMiddle1',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', LeftToeBase: 'LeftToe_End',
  RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase', RightToeBase: 'RightToe_End' };
function pointBone(bone, child, dir){
  const a = bone.getWorldPosition(new THREE.Vector3()), b = child.getWorldPosition(new THREE.Vector3()), cur = b.sub(a);
  if(cur.lengthSq() < 1e-10) return;
  const turn = new THREE.Quaternion().setFromUnitVectors(cur.normalize(), new THREE.Vector3(...dir).normalize());
  const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn), parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parent.invert().multiply(world)); bone.updateMatrixWorld(true);
}
function retarget(tpl, byName, anims){
  const bind = new Map(); tpl.traverse(o => { if(o.isBone) bind.set(o, o.quaternion.clone()); });
  tpl.updateMatrixWorld(true);
  const kid = b => byName[KID[b]] || (b.endsWith('Hand') ? byName[b.replace('Hand', 'HandIndex1')] : null) || byName[b].children.find(c => c.isBone);
  for(const b of ORDER){ if(byName[b] && anims.dirs[b] && kid(b)) pointBone(byName[b], kid(b), anims.dirs[b]); }
  const ref = {}; for(const b of ORDER) if(byName[b]) ref[b] = byName[b].getWorldQuaternion(new THREE.Quaternion());
  const hipsParent = byName.Hips.parent.getWorldQuaternion(new THREE.Quaternion());
  for(const [o, q] of bind) o.quaternion.copy(q); tpl.updateMatrixWorld(true);
  const parentOf = b => { const p = byName[b].parent; return ORDER.find(n => byName[n] === p) || null; };
  const clips = {}, D = new THREE.Quaternion(), W = {}, inv = new THREE.Quaternion();
  for(const [n, a] of Object.entries(anims.clips)){
    const times = new Float32Array(a.frames); for(let f = 0; f < a.frames; f++) times[f] = f / a.fps;
    const out = {}; for(const b of ORDER) if(byName[b] && a.tracks[b]) out[b] = new Float32Array(a.frames * 4);
    for(let f = 0; f < a.frames; f++){
      for(const b of ORDER){
        if(!out[b]) continue;
        D.fromArray(a.tracks[b], f * 4);
        const w = (W[b] = W[b] || new THREE.Quaternion()).copy(D).multiply(ref[b]);   // this frame's turn, applied to the model's T-pose
        const pb = parentOf(b), pw = pb ? W[pb] : hipsParent;
        inv.copy(pw).invert().multiply(w).toArray(out[b], f * 4);                     // as a turn from its parent
      }
    }
    const tracks = Object.entries(out).map(([b, v]) => new THREE.QuaternionKeyframeTrack(byName[b].name + '.quaternion', times, v));
    if (a.hipY && anims.hipY) { // the hips rising and falling (a roll goes right down to the ground), scaled to this body
      const hips = byName.Hips, w0 = hips.getWorldPosition(new THREE.Vector3()), k = w0.y / anims.hipY, pinv = hips.parent.matrixWorld.clone().invert();
      const pos = new Float32Array(a.frames * 3), v = new THREE.Vector3();
      for (let f = 0; f < a.frames; f++) { v.set(w0.x, w0.y + a.hipY[f] * k, w0.z).applyMatrix4(pinv).toArray(pos, f * 3); }
      tracks.push(new THREE.VectorKeyframeTrack(hips.name + '.position', times, pos));
    }
    clips[n] = new THREE.AnimationClip(n, (a.frames - 1) / a.fps, tracks);
  }
  return clips;
}


let kitsOnce = null, UAL = null;
const ONCE = new Set(['jump_land', 'roll', 'yes']), OLD = new Set(['sit_idle', 'sit_idle2', 'sit_idle3', 'sit_pose', 'sit_talk', 'sit_aggravated', 'stand_talk', 'point']);
export const MOODS = ['idle', 'idle', 'idle', 'phone', 'phone', 'fold', 'fold', 'talk', 'no', 'dance'];
function actionsFor(mixer, clips) {
  const actions = {};
  for (const [n, clip] of Object.entries(clips)) {
    const a = mixer.clipAction(clip);
    if (ONCE.has(n)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    else if (OLD.has(n) || (!UAL && n !== 'walk')) a.setLoop(THREE.LoopPingPong, Infinity);
    actions[n] = a;
  }
  return actions;
}
// animations for a character that wasn't made here (your own from the office): the same retargeting onto its bones
export function rigCharacter(root) {
  if (!UAL) return null;
  root.updateMatrixWorld(true);
  const byName = {}; root.traverse((o) => { if (o.isBone) byName[o.name.replace(/^mixamorig:?/, '')] = o; });
  if (!byName.Hips) return null;
  const clips = retarget(root, byName, UAL), body = byName.Hips.parent;
  const mixer = new THREE.AnimationMixer(root), ch = { root, body, mixer, actions: actionsFor(mixer, clips), cur: null };
  play(ch, 'idle', 0); return ch;
}
export function loadPeople(base = 'models/'){ return kitsOnce ||= (async () => {
  const loader = new GLTFLoader();
  const get = window.__getJSON || (async (n, raw) => { const t = await (await fetch(n)).text(); return raw ? t : JSON.parse(t); });
  const anims = await get(base + 'people/anims.json');
  // Quaternius's Universal Animation Library (CC0): walk, jog, sprint, jump, a dive-roll, and idles (phone, arms
  // folded, chatting, dancing...), baked to the same format by bones' world turns from their T-pose
  UAL = await get(base + 'people/anims_ual.json').catch(() => null);
  return Promise.all(PEOPLE.map(async (file) => {
    const inl = document.querySelector(`script[data-file="${base}street/${file}.gltf.json"]`);
    const g = inl ? await loader.parseAsync(inl.textContent, '') : await loader.loadAsync(base + 'street/' + file + '.glb');
    // exported from the Blender files facing +x: turn them to face +z (forward) like the meeting room's copies
    const tpl = new THREE.Group(); g.scene.rotation.y = -Math.PI / 2; tpl.add(g.scene); tpl.updateMatrixWorld(true);
    const byName = {}; tpl.traverse(o => { if(o.isBone) byName[o.name.replace(/^mixamorig:?/, '')] = o; });
    let map = null; tpl.traverse(o => { if(o.isMesh && o.material.map) map = o.material.map; });
    if(map){ map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; }
    const clips = { ...retarget(tpl, byName, anims), ...(UAL ? retarget(tpl, byName, UAL) : {}) };
    return { file, woman: file.startsWith('Female'), tpl, map, clips };
  }));
})(); }

export function makePerson(kit){
  const root = new THREE.Group(), body = SkeletonUtils.clone(kit.tpl);
  body.scale.multiplyScalar(SCALE); root.add(body);
  const mat = psx(new THREE.MeshBasicMaterial({ map: kit.map }));
  body.traverse(o => { if(o.isMesh){ o.material = mat; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(body), actions = actionsFor(mixer, kit.clips);
  const ch = { kit, root, body, mixer, actions, cur: null, formal: Math.random() < 0.3 && !!actions.walk_formal };
  play(ch, 'idle', 0); ch.actions.idle.time = Math.random() * kit.clips.idle.duration;
  return ch;
}
function play(ch, name, fade = .3){
  if(ch.cur === name || !ch.actions[name]) return;
  const next = ch.actions[name]; next.reset(); next.setEffectiveWeight(1); next.setEffectiveTimeScale(1); next.play();
  if(ch.cur && fade > 0) ch.actions[ch.cur].crossFadeTo(next, fade, false); else if(ch.cur) ch.actions[ch.cur].stop();
  ch.cur = name;
}
// speed in m/s. Walk, jog and sprint cycles each matched to their own pace; in the air, the jump pose; a one-off
// (a roll, landing from a jump) plays through before anything else
export function animatePerson(ch, speed, dt, mood = 'idle', air = false){
  const A = ch.actions;
  if (ch.once === 'jump_land' && (speed > 0.5 || air)) ch.once = null; // (walking or running off a landing)
  if (ch.once) { const a = A[ch.once]; if (a && a.isRunning() && a.time < a.getClip().duration - 0.05) { ch.mixer.update(dt); return; } ch.once = null; }
  let name = A[mood] ? mood : 'idle', ts = 1;
  if (air && A.jump_loop) name = 'jump_loop';
  else if (speed > 4.2 && A.sprint) { name = 'sprint'; ts = speed / 6.2; }
  else if (speed > 2.3 && A.jog) { name = 'jog'; ts = speed / 3.6; }
  else if (speed > .35) { name = ch.formal ? 'walk_formal' : 'walk'; ts = speed / (A.jog ? 1.35 : 1.5); }
  play(ch, name, 0.22);
  if (name !== mood) A[name].setEffectiveTimeScale(Math.min(2.6, Math.max(.6, ts)));
  ch.mixer.update(dt);
}
export function playOnce(ch, name){
  if (!ch.actions[name]) return;
  if (ch.cur === name) ch.actions[name].reset().play(); else play(ch, name, 0.12);
  ch.once = name;
}
