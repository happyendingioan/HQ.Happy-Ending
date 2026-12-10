/*
  The Happy Rooms: the people in the boardroom.
  Five low-poly PSX-style people (two men, three women), rigged for Mixamo, with Mixamo animations
  (several ways of sitting, talking, getting aggravated; standing, gesturing, walking, pointing).
  The models were converted from the FBX files to small .glb files (models/people), and the animations packed
  into models/people/anims.json (each bone's turn from the T-pose, 15 frames a second), retargeted onto each rig.
  Everyone gets their own copy with their own texture: the clothes are repainted into a 90s suit in their outfit
  colours (pinstripes, shirt and loud tie, or jacket off and braces), and their live camera face is pinned onto the
  model's face by the eyes and mouth several times a second.
*/
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/';
let THREE, SkeletonUtils;
const T = 512; // texture size per person
const REPAINT_CLOTHES = true; // true: repaint the clothes into 90s suits in each person's outfit colours

/* ---------- small maths helpers ---------- */
// least-squares fit of u = a*x + b*y + c (for mapping body positions onto the texture)
function fitAffine(pts){ // pts: [{x, y, u, v}]
  const solve = key => {
    let sxx = 0, sxy = 0, sx = 0, syy = 0, sy = 0, n = pts.length, sxu = 0, syu = 0, su = 0;
    for(const p of pts){ sxx += p.x * p.x; sxy += p.x * p.y; sx += p.x; syy += p.y * p.y; sy += p.y; sxu += p.x * p[key]; syu += p.y * p[key]; su += p[key]; }
    const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]], r = [sxu, syu, su];
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M) || 1e-9, col = (i) => M.map((row, k) => row.map((v, j) => j === i ? r[k] : v));
    return [det(col(0)) / D, det(col(1)) / D, det(col(2)) / D];
  };
  return { u: solve('u'), v: solve('v') };
}

/* ---------- analysing a model once: where the face, chest and back are on its texture ---------- */
// verts: rest positions in character space (x = their left, y = up, z = forward), with uv and triangle list
function analyse(verts, uvs, tris, j){
  const pick = (test) => { const pts = []; for(let i = 0; i < verts.length; i++){ const p = verts[i]; if(test(p)) pts.push({ x: p.x, y: p.y, u: uvs[i][0], v: uvs[i][1] }); } return pts; };
  // the face: the front of the head. Heads are often several pieces in the texture (face, hair, fringe), so find the piece
  // that faces forward the most and use only that one: the hair stays the model's own and frames the face
  const head = verts.filter(p => p.y > j.headBase);
  const hz0 = Math.min(...head.map(p => p.z)), hz1 = Math.max(...head.map(p => p.z)), hzc = (hz0 + hz1) / 2, hr = (hz1 - hz0) / 2;
  const fr = i => (verts[i].z - hzc) / hr;
  const headTris = tris.filter(t => t.every(i => verts[i].y > j.headBase - .01));
  // pieces of the texture: triangles that share a corner in the texture belong together
  const key = i => Math.round(uvs[i][0] * 4096) + ',' + Math.round(uvs[i][1] * 4096);
  const parent = new Map(), find0 = a => { while(parent.get(a) !== a){ parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; };
  const find = i => find0(key(i));
  for(const t of headTris) for(const i of t) if(!parent.has(key(i))) parent.set(key(i), key(i));
  for(const t of headTris){ parent.set(find(t[1]), find(t[0])); parent.set(find(t[2]), find(t[0])); }
  const score = new Map();
  for(const t of headTris){
    const [A, B, Cc] = t.map(i => verts[i]), ax = B.x - A.x, ay = B.y - A.y, bx = Cc.x - A.x, by = Cc.y - A.y;
    const area = Math.abs(ax * by - ay * bx) / 2, f = (fr(t[0]) + fr(t[1]) + fr(t[2])) / 3;
    if(f > .3){ const r = find(t[0]); score.set(r, (score.get(r) || 0) + area); }
  }
  let best = null, bs = -1; for(const [r, sc] of score) if(sc > bs){ bs = sc; best = r; }
  const island = headTris.filter(t => find(t[0]) === best);
  const iv = new Set(island.flat());
  const facePts = [...iv].filter(i => fr(i) > .3).map(i => ({ x: verts[i].x, y: verts[i].y, u: uvs[i][0], v: uvs[i][1] }));
  const face = fitAffine(facePts);
  const fx = facePts.map(p => p.x), fy = facePts.map(p => p.y);
  const faceBox = { x0: Math.min(...fx), x1: Math.max(...fx), y0: Math.min(...fy), y1: Math.max(...fy) };
  // triangles of that piece on the front half of the head: where the face may be painted
  const faceTris = island.filter(t => (fr(t[0]) + fr(t[1]) + fr(t[2])) / 3 > -.15).map(t => t.map(i => uvs[i]));
  // the chest: the front of the torso
  const torso = verts.filter(p => p.y > j.waist && p.y < j.neck && Math.abs(p.x) < j.chestHalf);
  const tz1 = Math.max(...torso.map(p => p.z));
  const chestTest = p => p.y > j.waist && p.y < j.neck && Math.abs(p.x) < j.chestHalf * .8 && p.z > tz1 - .07;
  const chest = fitAffine(pick(chestTest));
  const chestTris = tris.filter(t => t.every(i => chestTest(verts[i]) || (verts[i].y > j.waist - .02 && verts[i].y < j.neck + .02 && verts[i].z > tz1 - .09 && Math.abs(verts[i].x) < j.chestHalf))).map(t => t.map(i => uvs[i]));
  // the back: the rear of the torso (braces cross there)
  const tz0 = Math.min(...torso.map(p => p.z));
  const backTest = p => p.y > j.waist && p.y < j.neck && Math.abs(p.x) < j.chestHalf * .8 && p.z < tz0 + .07;
  const back = fitAffine(pick(backTest));
  const backTris = tris.filter(t => t.every(i => verts[i].y > j.waist - .02 && verts[i].y < j.neck + .02 && verts[i].z < tz0 + .09 && Math.abs(verts[i].x) < j.chestHalf)).map(t => t.map(i => uvs[i]));
  return { face, faceBox, faceTris, chest, chestTris, back, backTris, tz1 };
}

/* ---------- the models ---------- */
// all five share one texture layout (1254 px square). feat: their eyes (their right, their left) and mouth, in pixels
const MODELS = [
  { file: 'Male_02_Bowling_Shirt', gender: 'man', feat: [[190, 138], [252, 138], [222, 207]] },
  { file: 'Male_05_Tropical_Shirt', gender: 'man', feat: [[193, 143], [250, 143], [222, 203]] },
  { file: 'Female_03_Plaid_Shirt', gender: 'woman', torsoSkin: 'v', cuffTo: [152, 448], feat: [[178, 160], [262, 160], [220, 242]] },
  { file: 'Female_04_Classic_Top', gender: 'woman', torsoSkin: 'shoulders', feat: [[180, 160], [260, 160], [222, 242]] },
  { file: 'Female_05_Sportswear', gender: 'woman', feat: [[183, 157], [260, 157], [222, 232]] },
];
// where the clothes are on that layout (pixels of 1254): the shirt front and back, the arms, the trousers, the shoes
const L = 1254;
function region(x, y){
  if(y >= 318 && y < 698 && x < 628) return 'torso';
  if(y >= 698 && y < 988 && x < 628) return 'arm';
  if(x >= 636 && y >= 318 && y < 962) return 'legs';
  if(x >= 280 && x < 495 && y >= 1105) return 'legs';  // trouser hems
  if(y >= 965) return 'shoes';                          // soles and shoes
  return null;
}
const BONES = { hips: 'Hips', spine: 'Spine', chest: 'Spine2', neck: 'Neck', head: 'Head', headEnd: 'HeadTop_End',
  uaL: 'LeftArm', faL: 'LeftForeArm', handL: 'LeftHand', handEndL: 'LeftHandIndex1', uaR: 'RightArm', faR: 'RightForeArm', handR: 'RightHand', handEndR: 'RightHandIndex1',
  clL: 'LeftShoulder', clR: 'RightShoulder', thL: 'LeftUpLeg', shL: 'LeftLeg', ftL: 'LeftFoot', toeL: 'LeftToeBase', thR: 'RightUpLeg', shR: 'RightLeg', ftR: 'RightFoot', toeR: 'RightToeBase' };

/* ---------- retargeting the Mixamo animations onto a model ----------
   anims.json holds, for every frame, how much each bone has turned (in the world) from the animation's own T-pose,
   plus which way each bone points in that T-pose. The model is put into the same T-pose once (each bone pointed the
   same way), then each frame is that T-pose turned by the same amounts. This copes with rigs whose bones are set up
   differently from Mixamo's own (which is why copying the rotations straight across leaned and twisted them). */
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
    clips[n] = new THREE.AnimationClip(n, (a.frames - 1) / a.fps, Object.entries(out).map(([b, v]) => new THREE.QuaternionKeyframeTrack(byName[b].name + '.quaternion', times, v)));
  }
  return clips;
}

// pinstripes down the men's sleeves: their arms use only a thin strip of texture, too small to paint stripes into, so
// each arm vertex gets a coordinate round the arm (top of the arm = 0, the join hidden underneath) and the shader
// draws the stripes. pin = (round-the-arm distance in metres, 1 where the jacket sleeve is)
function sleeveStripes(mesh, byName){
  const geo = mesh.geometry, P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, bones = mesh.skeleton.bones;
  const M = mesh.matrixWorld, v = new THREE.Vector3(), pin = new Float32Array(P.count * 2);
  const arms = {};
  for(const s of ['Left', 'Right']){
    const a = byName[s + 'Arm'].getWorldPosition(new THREE.Vector3()), f = byName[s + 'ForeArm'].getWorldPosition(new THREE.Vector3()), h = byName[s + 'Hand'].getWorldPosition(new THREE.Vector3());
    arms[s] = { a, f, h, len: f.distanceTo(h) };
  }
  // one straight line shoulder to wrist per arm; angles measured from the outside of the arm, so the join is on the inside
  for(const s of ['Left', 'Right']){
    const A = arms[s], ax = A.h.clone().sub(A.a).normalize(), out = new THREE.Vector3(s === 'Left' ? 1 : -1, 0, 0);
    A.ax = ax; A.e1 = out.sub(ax.clone().multiplyScalar(out.dot(ax))).normalize(); A.e2 = ax.clone().cross(A.e1);
  }
  for(let i = 0; i < P.count; i++){
    let best = 0, bw = -1; for(let k = 0; k < 4; k++){ const w = SW.getComponent(i, k); if(w > bw){ bw = w; best = SI.getComponent(i, k); } }
    const name = bones[best].name.replace(/^mixamorig:?/, ''), m = name.match(/^(Left|Right)(Arm|ForeArm)$/);
    if(!m) continue;
    const A = arms[m[1]];
    v.fromBufferAttribute(P, i).applyMatrix4(M);
    const off = v.clone().sub(A.a);
    if(m[2] === 'ForeArm' && v.distanceTo(A.h) < .05) continue; // the shirt cuff
    pin[i * 2] = Math.atan2(off.dot(A.e2), off.dot(A.e1)) * .045; pin[i * 2 + 1] = 1;
  }
  geo.setAttribute('pin', new THREE.BufferAttribute(pin, 2));
}

// 80s trousers for the women: full at the hip, tapering in to the ankle (the legs are pulled in towards the shin bone)
function taperTrousers(mesh, byName){
  const geo = mesh.geometry, P = geo.attributes.position, UVA = geo.attributes.uv, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, bones = mesh.skeleton.bones;
  const M = mesh.matrixWorld, inv = M.clone().invert(), v = new THREE.Vector3(), k3 = new THREE.Vector3();
  const legs = {};
  for(const s of ['Left', 'Right']) legs[s] = { knee: byName[s + 'Leg'].getWorldPosition(new THREE.Vector3()), ankle: byName[s + 'Foot'].getWorldPosition(new THREE.Vector3()) };
  for(let i = 0; i < P.count; i++){
    let best = 0, bw = -1; for(let k = 0; k < 4; k++){ const w = SW.getComponent(i, k); if(w > bw){ bw = w; best = SI.getComponent(i, k); } }
    const name = bones[best].name.replace(/^mixamorig:?/, ''), side = name.startsWith('Left') ? 'Left' : name.startsWith('Right') ? 'Right' : null;
    if(!side || !/Leg$|Foot$/.test(name) || /UpLeg$/.test(name)) continue;
    const u = UVA.getX(i) * 1254, w = UVA.getY(i) * 1254;
    if(w >= 962 && !(u >= 280 && u < 495 && w >= 1105)) continue; // the shoe (by where it sits in the texture)
    const L = legs[side]; v.fromBufferAttribute(P, i).applyMatrix4(M);
    const t = Math.max(0, Math.min(1, (L.knee.y - v.y) / (L.knee.y - L.ankle.y))), k = 1 - .32 * t;
    k3.lerpVectors(L.knee, L.ankle, t);
    v.x = k3.x + (v.x - k3.x) * k; v.z = k3.z + (v.z - k3.z) * k;
    v.applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z);
  }
  P.needsUpdate = true; geo.computeBoundingSphere();
}

async function loadKit(loader, M, anims){
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [g, image, suit, blouse] = await Promise.all([loader.loadAsync('models/people/' + M.file + '.glb'), img('models/people/' + M.file + '.jpg'),
    img('models/people/' + M.file + '_suit.png').catch(() => null), M.gender === 'woman' ? img('models/people/' + M.file + '_blouse.png').catch(() => null) : null]);
  const tpl = g.scene; tpl.updateMatrixWorld(true);
  let mesh = null; tpl.traverse(o => { if(o.isSkinnedMesh) mesh = o; });
  const byName = {}; tpl.traverse(o => { if(o.isBone) byName[o.name.replace(/^mixamorig:?/, '')] = o; });
  const names = {}; for(const [k, n] of Object.entries(BONES)) names[k] = byName[n] ? byName[n].name : null;
  const wp = b => b.getWorldPosition(new THREE.Vector3());
  if(M.gender === 'woman') taperTrousers(mesh, byName); else sleeveStripes(mesh, byName);
  const J = { hips: wp(byName.Hips).y, waist: wp(byName.Hips).y + .07, chest: wp(byName.Spine2).y, neck: wp(byName.Neck).y, headBase: wp(byName.Head).y + .01, chestHalf: M.gender === 'man' ? .16 : .14 };
  const p = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv, ix = mesh.geometry.index;
  const verts = [], uvs = [], v = new THREE.Vector3();
  for(let i = 0; i < p.count; i++){ mesh.getVertexPosition(i, v); verts.push(v.clone().applyMatrix4(mesh.matrixWorld)); uvs.push([uv.getX(i), uv.getY(i)]); }
  const tris = []; if(ix) for(let i = 0; i < ix.count; i += 3) tris.push([ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]); else for(let i = 0; i < p.count; i += 3) tris.push([i, i + 1, i + 2]);
  const info = analyse(verts, uvs, tris, J);
  // the whole face photo (forehead to chin) is where a live face may go: all five share the layout, so it's the same patch
  const inFace = uv => uv[0] > 95 / L && uv[0] < 350 / L && uv[1] > 0 && uv[1] < 315 / L;
  info.faceTris = tris.map(t => t.map(i => uvs[i])).filter(t => t.every(inFace));
  const feat = { eR: M.feat[0].map(n => n / L), eL: M.feat[1].map(n => n / L), m: M.feat[2].map(n => n / L) };
  // if the face is mirrored on the mesh, their right eye is the other one
  if(info.face.u[0] < 0){ const t = feat.eR; feat.eR = feat.eL; feat.eL = t; }
  const clips = retarget(tpl, byName, anims);
  return { ...M, tpl, image, suit, blouse, info, J, names, feat, clips, hipRest: J.hips };
}
let kitsOnce = null; // loaded once, shared by the boardroom and the outfit preview
export function loadKits(three){ return kitsOnce ||= loadKitsNow(three); }
async function loadKitsNow(three){
  THREE = three;
  const { GLTFLoader } = await import(CDN + 'loaders/GLTFLoader.js');
  SkeletonUtils = await import(CDN + 'utils/SkeletonUtils.js');
  const loader = new GLTFLoader();
  const anims = await (await fetch('models/people/anims.json')).json();
  const all = await Promise.all(MODELS.map(M => loadKit(loader, M, anims)));
  return { man: all.filter(k => k.gender === 'man'), woman: all.filter(k => k.gender === 'woman') };
}

/* ---------- each person's texture: the clothes repainted into a suit ---------- */
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
function shadeHex(h, k){ const [r, g, b] = hexRGB(h); return `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`; }
function clipTris(x, tris){ x.beginPath(); for(const t of tris){ x.moveTo(t[0][0] * T, t[0][1] * T); x.lineTo(t[1][0] * T, t[1][1] * T); x.lineTo(t[2][0] * T, t[2][1] * T); x.closePath(); } x.clip(); }
// per texel: 0 leave, 1 torso, 2 arm, 3 cuff (end of the sleeve), 4 legs, 5 shoes
function classify(kit){
  if(kit.classes) return kit.classes;
  const c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'); x.drawImage(kit.image, 0, 0, T, T);
  const d = x.getImageData(0, 0, T, T).data, cls = new Uint8Array(T * T), lum = new Float32Array(T * T);
  const code = { torso: 1, arm: 2, legs: 4, shoes: 5 }, sum = {}, cnt = {};
  // their skin colour, from their cheeks
  const F = kit.feat, sk = [0, 0, 0]; let n = 0;
  for(const E of [F.eR, F.eL]){
    const cx = Math.round((2 * E[0] + F.m[0]) / 3 * T), cy = Math.round((E[1] + F.m[1]) / 2 * T);
    for(let yy = cy - 3; yy <= cy + 3; yy++) for(let xx = cx - 3; xx <= cx + 3; xx++){ const i = (yy * T + xx) * 4; sk[0] += d[i]; sk[1] += d[i + 1]; sk[2] += d[i + 2]; n++; }
  }
  const skin = sk.map(v => v / n), sl = skin[0] * .3 + skin[1] * .59 + skin[2] * .11, st = skin[0] + skin[1] + skin[2];
  const skinLike = i => {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], t = r + g + b + .001, q = (r * .3 + g * .59 + b * .11) / sl;
    const dc = Math.hypot(r / t - skin[0] / st, g / t - skin[1] / st, b / t - skin[2] / st);
    return Math.max(0, Math.min(1, 1 - (dc - .022) / .028)) * Math.max(0, Math.min(1, (q - .3) / .2)) * Math.max(0, Math.min(1, (1.9 - q) / .3));
  };
  for(let yy = 0; yy < T; yy++) for(let xx = 0; xx < T; xx++){
    const i = yy * T + xx, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    lum[i] = r * .3 + g * .59 + b * .11;
    if(r + g + b < 30) continue; // the black between the pieces
    const X = xx / T * L, Y = yy / T * L, k = code[region(X, Y)]; if(!k) continue;
    // the neck and top of the chest stay skin (necklines), rather than becoming a polo neck
    if(k === 1 && Y < 318 + 120 && (Math.abs(X - 162) < 75 || Math.abs(X - 470) < 75) && skinLike(i) > .5) continue;
    cls[i] = k;
  }
  // the end of each arm piece (the wrist) gets a shirt cuff
  for(let yy = 0; yy < T; yy++){
    for(const [x0, x1] of [[0, T * 318 / L], [T * 318 / L, T * 628 / L]]){
      let end = -1; for(let xx = Math.floor(x1) - 1; xx >= x0; xx--) if(cls[yy * T + xx] === 2){ end = xx; break; }
      if(end > 0) for(let xx = end; xx > end - T * .022 && xx >= x0; xx--) if(cls[yy * T + xx] === 2) cls[yy * T + xx] = 3;
    }
  }
  for(let i = 0; i < T * T; i++){ const k = cls[i]; if(k){ sum[k] = (sum[k] || 0) + lum[i]; cnt[k] = (cnt[k] || 0) + 1; } }
  const ref = {}; for(const k in sum) ref[k] = sum[k] / cnt[k];
  ref[3] = ref[2];
  const skinLoose = i => {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], t = r + g + b + .001, q = (r * .3 + g * .59 + b * .11) / sl;
    const dc = Math.hypot(r / t - skin[0] / st, g / t - skin[1] / st, b / t - skin[2] / st);
    return Math.max(0, Math.min(1, 1 - (dc - .035) / .03)) * Math.max(0, Math.min(1, (q - .2) / .15)) * Math.max(0, Math.min(1, (2.4 - q) / .3));
  };
  // their skin (face, ears, neck, hands): how skin-like each texel is, so it can take on the person's skin tone
  // all their visible skin (face, ears, neck, arms, hands, neckline), as a clean mask with soft edges:
  // skin-like texels outside the trousers and shoes, and on the shirt only round the neckline
  let m = new Uint8Array(T * T), mt = new Uint8Array(T * T);
  for(let yy = 0; yy < T; yy++) for(let xx = 0; xx < T; xx++){
    const i = yy * T + xx; if(d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] < 30) continue;
    const X = xx / T * L, Y = yy / T * L, r = region(X, Y);
    if(r === 'legs' || r === 'shoes') continue;
    if(r === 'torso'){ // on the tops, only where that top shows skin (strictly, as some fabrics are skin-coloured)
      const front = Math.abs(X - 162), back = Math.abs(X - 470), top = Y - 318, zone = kit.torsoSkin || 'neck';
      if(zone === 'shoulders'){ if(top < 170 && skinLoose(i) > .4) m[i] = 1; continue; } // a vest top: bare shoulders
      const ok = zone === 'v' ? front < 45 && top < 150 : (front < 75 || back < 75) && top < 120;
      if(ok && skinLike(i) > .6) mt[i] = 1;
      continue;
    }
    if(r === 'arm' && kit.cuffTo && X < (X < 318 ? kit.cuffTo[0] : kit.cuffTo[1])) continue; // patterned cuffs at the shoulder end
    if(skinLoose(i) > .4) m[i] = 1;                             // face, ears, neck, hands
  }
  const morph = (src, grow) => { const o = new Uint8Array(T * T); for(let yy = 1; yy < T - 1; yy++) for(let xx = 1; xx < T - 1; xx++){ const i = yy * T + xx;
    const n = src[i] + src[i - 1] + src[i + 1] + src[i - T] + src[i + T]; o[i] = grow ? (n > 0 ? 1 : 0) : (n === 5 ? 1 : 0); } return o; };
  for(let k = 0; k < 3; k++) m = morph(m, true); for(let k = 0; k < 3; k++) m = morph(m, false); // fill freckles, highlights and shadows inside the skin
  m = morph(morph(m, false), true);                                                               // then drop lone specks
  mt = morph(morph(mt, false), true);
  for(let i = 0; i < T * T; i++) if(mt[i]) m[i] = 1;
  const skinW = new Float32Array(T * T), R2 = 2;
  for(let yy = 0; yy < T; yy++) for(let xx = 0; xx < T; xx++){ // soften the edges
    let sum = 0, n = 0;
    for(let dy = -R2; dy <= R2; dy++) for(let dx = -R2; dx <= R2; dx++){ const y2 = yy + dy, x2 = xx + dx; if(y2 < 0 || x2 < 0 || y2 >= T || x2 >= T) continue; sum += m[y2 * T + x2]; n++; }
    skinW[yy * T + xx] = m[yy * T + xx] ? sum / n : 0;
  }
  return kit.classes = { cls, lum, ref, base: c, skinW, skinLum: sl, skinRGB: skin, skinMask: m };
}
/* the suit: models/people/<model>_suit.png says, for every texel, which garment it is (red: 1 jacket, 2 trousers, 3 shirt,
   4 tie, 5 shoes, 6 belt; times 40), its fabric shading (green, 200 = normal) and where pinstripes / the tie pattern go (blue).
   It was baked from each 3D model (where every texel sits on the body), so jackets have long sleeves, lapels and buttons,
   shirts show at the collar, the V and the cuffs. Each person's outfit colours are put on here. */
const rgbOf = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
// For the Christmas costumes: where each texel sits on the standing body, worked out from the model itself (every triangle
// drawn into texture space). Per texel: height up the body 0..255, on the torso (not the hands hanging by it), at the front middle.
function bodyMap(kit){
  if(kit.bodyMap) return kit.bodyMap;
  const ht = new Float32Array(T * T), flag = new Uint8Array(T * T);
  kit.tpl.updateMatrixWorld(true);
  kit.tpl.traverse(o => {
    if(!o.isMesh || !o.geometry.attributes.uv) return;
    if(o.skeleton) o.skeleton.update();
    const g = o.geometry, uv = g.attributes.uv, idx = g.index, cnt = g.attributes.position.count, w = new Float32Array(cnt * 3), t = new THREE.Vector3();
    for(let j = 0; j < cnt; j++){ o.getVertexPosition(j, t); t.applyMatrix4(o.matrixWorld); w[j * 3] = t.x; w[j * 3 + 1] = t.y; w[j * 3 + 2] = t.z; }
    const b = new THREE.Box3(); for(let j = 0; j < cnt; j++) b.expandByPoint(t.set(w[j * 3], w[j * 3 + 1], w[j * 3 + 2]));
    const h = b.max.y - b.min.y, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, n = idx ? idx.count : cnt;
    for(let i = 0; i < n; i += 3){ // fill the triangle texel by texel, blending the three corners' places on the body
      const v = [0, 1, 2].map(k => idx ? idx.getX(i + k) : i + k);
      const U = v.map(j => uv.getX(j) * T - .5), Vv = v.map(j => uv.getY(j) * T - .5);
      const den = (Vv[1] - Vv[2]) * (U[0] - U[2]) + (U[2] - U[1]) * (Vv[0] - Vv[2]); if(Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(...U)) - 1), x1 = Math.min(T - 1, Math.ceil(Math.max(...U)) + 1), y0 = Math.max(0, Math.floor(Math.min(...Vv)) - 1), y1 = Math.min(T - 1, Math.ceil(Math.max(...Vv)) + 1);
      for(let py = y0; py <= y1; py++) for(let px = x0; px <= x1; px++){
        let a0 = ((Vv[1] - Vv[2]) * (px - U[2]) + (U[2] - U[1]) * (py - Vv[2])) / den, a1 = ((Vv[2] - Vv[0]) * (px - U[2]) + (U[0] - U[2]) * (py - Vv[2])) / den, a2 = 1 - a0 - a1;
        if(a0 < -.08 || a1 < -.08 || a2 < -.08) continue; // (a little over the edge, so there are no seams)
        const k = py * T + px, yy = a0 * w[v[0] * 3 + 1] + a1 * w[v[1] * 3 + 1] + a2 * w[v[2] * 3 + 1];
        const xx = a0 * w[v[0] * 3] + a1 * w[v[1] * 3] + a2 * w[v[2] * 3], zz = a0 * w[v[0] * 3 + 2] + a1 * w[v[1] * 3 + 2] + a2 * w[v[2] * 3 + 2];
        const inside = a0 >= 0 && a1 >= 0 && a2 >= 0; if(!inside && ht[k]) continue;
        ht[k] = (yy - b.min.y) / h; flag[k] = (Math.abs(xx - cx) < h * .1 ? 1 : 0) | (Math.abs(xx - cx) < h * .022 && zz > cz ? 2 : 0);
      }
    }
  });
  return kit.bodyMap = { ht, flag };
}
// the costumes' colours (by garment: 1 jacket, 2 trousers, 3 shirt, 4 tie, 5 shoes, 6 belt)
const COSTUMES = {
  santa: { 1: [196, 22, 28], 2: [196, 22, 28], 3: [246, 244, 238], 4: [246, 244, 238], 5: [24, 22, 22], 6: [24, 22, 22] }, // red suit, white fur, black boots and belt
  elf:   { 1: [34, 128, 58], 2: [34, 128, 58], 3: [204, 30, 40], 4: [204, 30, 40], 5: [204, 30, 40], 6: [24, 22, 22] },     // green tunic, red collar and cuffs, red and white stripy legs, red shoes
};
function suitTexture(kit, look){
  const c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(kit.image, 0, 0, T, T);
  const read = im => { const m = document.createElement('canvas'); m.width = m.height = T; const mx = m.getContext('2d', { willReadFrequently: true }); mx.imageSmoothingEnabled = false; mx.drawImage(im, 0, 0, T, T); return mx.getImageData(0, 0, T, T).data; };
  if(!kit.suitData) kit.suitData = read(kit.suit);
  if(kit.blouse && !kit.blouseData) kit.blouseData = read(kit.blouse);
  const woman = kit.gender === 'woman', blouseOnly = woman && look.style === 'blouse' && kit.blouseData;
  const M = blouseOnly ? kit.blouseData : kit.suitData, img = x.getImageData(0, 0, T, T), d = img.data;
  const costume = COSTUMES[look.costume] ? look.costume : null, santa = !!costume, bm = costume ? bodyMap(kit) : null;
  const col = costume ? COSTUMES[costume]
    : { 1: rgbOf(woman ? look.jacketW : look.suit), 2: rgbOf(woman ? look.trousersW : look.suit), 3: rgbOf(woman ? look.blouse : look.shirt), 4: rgbOf(look.tie), 5: rgbOf(look.shoes), 6: rgbOf(look.belt || '#3a2416') };
  const tie2 = rgbOf(look.tie2), stripe = !santa && (woman ? look.pinstripeW : look.pinstripe);
  for(let i = 0; i < T * T; i++){
    const k = Math.round(M[i * 4] / 40); if(!k || k > 6) continue;
    let f = M[i * 4 + 1] / 200, c2 = col[k];
    if(bm){
      const h = bm.ht[i], fl = bm.flag[i];
      if(costume === 'elf' && k === 2 && h < .5) c2 = Math.floor(h * 38) % 2 ? [246, 244, 238] : [204, 30, 40]; // stripy legs
      if(costume === 'elf' && k === 1 && h > .44 && h < .5 && (fl & 1)) c2 = [204, 30, 40]; // a red band round the hem of the tunic
      if((k === 1 || k === 2 || k === 6) && (fl & 1) && h > .535 && h < .575) c2 = fl & 2 ? [226, 186, 70] : [24, 22, 22]; // the belt and its gold buckle
    }
    const p = M[i * 4 + 2] > 128;
    if(p && (k === 1 || k === 2) && stripe && (k === 2 || !woman || look.pinstripeJacket)) f *= (col[k][0] + col[k][1] + col[k][2]) > 420 ? .8 : 1.32; // light lines on dark cloth, dark on light
    if(p && k === 4 && look.tiePattern !== 'plain' && !santa) c2 = tie2;
    if(p && k === 6) c2 = [214, 178, 92]; // the buckle
    if(k === 1 || k === 2){ const dark = (c2[0] + c2[1] + c2[2]) < 150; if(dark) f = .35 + f * .85; } // dark cloth: keep its folds readable
    if(woman && look.check && (k === 1 || (k === 2 && look.checkTrousers))){ const px = i % T, py = (i / T) | 0; f *= ((px >> 1) + (py >> 1)) & 1 ? 1.16 : .84; } // a small dogtooth-ish check
    d[i * 4] = Math.min(255, c2[0] * f); d[i * 4 + 1] = Math.min(255, c2[1] * f); d[i * 4 + 2] = Math.min(255, c2[2] * f);
  }
  x.putImageData(img, 0, 0);
  return c;
}
// dressed down: the model's own clothes, as they came
function ownClothes(kit){
  const c = document.createElement('canvas'); c.width = c.height = T; c.getContext('2d').drawImage(kit.image, 0, 0, T, T); return c;
}
// Shakespeare: the model cast in bronze, like the statue on the street. Under the bronze he's in a plain doublet and
// hose (the suit, all one cloth, no tie), so no modern shirt prints show; the bronze keeps all its folds and shading.
function bronzeTexture(kit, look){
  if(!kit.bronzeCv){
    const cloth = '#6a5038', plain = { ...look, costume: null, casual: false, style: 'jacket', jacket: true, suit: cloth, jacketW: cloth, trousersW: cloth, shirt: '#c9b48e', blouse: '#c9b48e',
      tie: cloth, tie2: cloth, tiePattern: 'plain', pinstripe: false, pinstripeW: false, check: false, checkTrousers: false, shoes: '#3a2416', belt: '#3a2416' };
    const c = kit.suit && REPAINT_CLOTHES ? suitTexture(kit, plain) : ownClothes(kit), x = c.getContext('2d', { willReadFrequently: true }), img = x.getImageData(0, 0, T, T), a = img.data;
    for(let i = 0; i < a.length; i += 4){
      const L = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / 255, t = .3 + L * .8;
      a[i] = Math.min(255, 52 + t * 150); a[i + 1] = Math.min(255, 37 + t * 110); a[i + 2] = Math.min(255, 22 + t * 64);
    }
    x.putImageData(img, 0, 0); kit.bronzeCv = c;
  }
  const c = document.createElement('canvas'); c.width = c.height = T; c.getContext('2d').drawImage(kit.bronzeCv, 0, 0); return c;
}
function baseTexture(kit, look){
  if(look.costume === 'bard') return bronzeTexture(kit, look);
  if(look.casual) return ownClothes(kit);
  if(kit.suit && REPAINT_CLOTHES) return suitTexture(kit, look);
  const { cls, lum, ref, base } = classify(kit);
  const c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'); x.drawImage(base, 0, 0);
  if(!REPAINT_CLOTHES) return c; // the models' own clothes, for now
  const img = x.getImageData(0, 0, T, T), d = img.data;
  const jacket = look.jacket !== false, suit = hexRGB(look.suit), shirt = hexRGB(look.shirt), shoes = hexRGB(look.shoes || '#1c1512');
  const col = { 1: jacket ? suit : shirt, 2: jacket ? suit : shirt, 3: shirt, 4: suit.map(v => v * .92), 5: shoes };
  for(let i = 0; i < T * T; i++){
    const k = cls[i]; if(!k) continue;
    // keep the folds and shading of the original clothes, in the new colour (flattened a little, so loud prints go)
    const q = Math.min(1.8, lum[i] / (ref[k] || 100)), isShirt = k === 3 || (!jacket && k <= 2);
    let f = isShirt ? .84 + .16 * q : k === 5 ? .7 + .3 * q : .64 + .36 * q; // shirts plain (no old prints), cloth keeps its folds
    if(look.pinstripe && ((k === 4) || (jacket && k === 1)) && (i % T) % 6 === 0) f *= 1.35; // fine pinstripes, down the body and legs
    if(look.pinstripe && jacket && k === 2 && Math.floor(i / T) % 6 === 0) f *= 1.35;       // and along the sleeves
    const c2 = col[k]; d[i * 4] = Math.min(255, c2[0] * f); d[i * 4 + 1] = Math.min(255, c2[1] * f); d[i * 4 + 2] = Math.min(255, c2[2] * f);
  }
  x.putImageData(img, 0, 0);
  const I = kit.info, J = kit.J, man = kit.gender === 'man';
  const poly = (pts, fill) => { x.beginPath(); pts.forEach(([a, b], n) => n ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fillStyle = fill; x.fill(); };
  const top = J.neck - .015, mid = J.chest - .03, waist = J.waist + .01;
  // the front: shirt, lapels, tie, pocket square (or braces with the jacket off)
  const A = I.chest;
  x.save(); clipTris(x, I.chestTris);
  x.setTransform(A.u[0] * T, A.v[0] * T, A.u[1] * T, A.v[1] * T, A.u[2] * T, A.v[2] * T); // body (x, y) in metres -> texture pixels
  if(jacket){
    const vb = man ? mid - .07 : mid - .05; // how low the jacket opens
    poly([[-.075, top + .01], [.075, top + .01], [0, vb]], look.shirt);
    const lap = shadeHex(look.suit, .72);
    poly([[-.075, top + .01], [-.12, top - .005], [-.05, vb + .03], [0, vb]], lap);
    poly([[.075, top + .01], [.12, top - .005], [.05, vb + .03], [0, vb]], lap);
    // buttons
    x.fillStyle = shadeHex(look.suit, .5);
    for(const yy of look.double ? [vb - .02, vb - .07] : [vb - .03, vb - .09]) for(const xx of look.double ? [-.035, .035] : [0]){ x.beginPath(); x.arc(xx, yy, .007, 0, 7); x.fill(); }
    poly([[.07, mid + .01], [.095, mid + .035], [.105, mid + .015], [.12, mid + .035], [.125, mid + .01]], shadeHex(look.tie2, 1.2)); // pocket square, their left breast
  }else{
    // braces down the front
    x.fillStyle = look.braces;
    for(const s of [-1, 1]) poly([[s * .075, top + .01], [s * .095, top + .01], [s * .085, waist - .02], [s * .065, waist - .02]], look.braces);
  }
  if(man){ // the tie
    const tw = .022, tieBot = waist + .015;
    poly([[-tw * .7, top + .01], [tw * .7, top + .01], [tw * .5, top - .02], [-tw * .5, top - .02]], look.tie);
    poly([[-tw * .45, top - .02], [tw * .45, top - .02], [tw, tieBot + .025], [0, tieBot], [-tw, tieBot + .025]], look.tie);
    x.save(); x.clip(); x.fillStyle = look.tie2;
    for(let yy = top - .02; yy > tieBot; yy -= .022){
      if(look.tiePattern === 'stripe'){ x.save(); x.translate(0, yy); x.rotate(.6); x.fillRect(-.05, 0, .1, .006); x.restore(); }
      if(look.tiePattern === 'dots' || look.tiePattern === 'paisley'){ x.beginPath(); x.arc(-.006, yy, .004, 0, 7); x.arc(.008, yy - .011, .004, 0, 7); x.fill(); }
      if(look.tiePattern === 'geo'){ poly([[0, yy + .008], [.008, yy], [0, yy - .008], [-.008, yy]], look.tie2); }
    }
    x.restore();
  }else if(jacket){ // a string of pearls
    x.fillStyle = '#f3efe4'; for(let a = -1; a <= 1.001; a += .2){ x.beginPath(); x.arc(a * .05, top - .005 - (1 - a * a) * .035, .0055, 0, 7); x.fill(); }
  }
  x.restore();
  if(!jacket && I.back && I.backTris.length){ // braces crossing at the back
    const B = I.back;
    x.save(); clipTris(x, I.backTris);
    x.setTransform(B.u[0] * T, B.v[0] * T, B.u[1] * T, B.v[1] * T, B.u[2] * T, B.v[2] * T);
    for(const s of [-1, 1]) poly([[s * .08, top + .01], [s * .1, top + .01], [-s * .01, mid - .02], [-s * .03, mid - .02]], look.braces);
    poly([[-.012, mid - .02], [.012, mid - .02], [.012, waist - .02], [-.012, waist - .02]], look.braces);
    x.restore();
  }
  return c;
}

// the model's skin in the person's own skin tone, keeping its shading (redone only when their skin tone changes)
function skinTexture(ch, rgb){
  const { skinW, skinRGB } = classify(ch.kit);
  const c = ch.skinCv || (ch.skinCv = Object.assign(document.createElement('canvas'), { width: T, height: T })), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(ch.base, 0, 0);
  const img = x.getImageData(0, 0, T, T), d = img.data;
  // shift their skin by the ratio between the person's tone and theirs: keeps all the model's shading and detail
  const ratio = rgb.map((v, k) => Math.max(.45, Math.min(1.7, v / Math.max(1, skinRGB[k]))));
  if(ch.statue){ x.drawImage(ch.base, 0, 0); ch.skinRGB = rgb.slice(); ch.skinAt = performance.now(); return c; } // bronze all over: nothing to tint
  const S = REPAINT_CLOTHES && !ch.casual ? (ch.blouseOnly ? ch.kit.blouseData : ch.kit.suitData) || null : null;
  for(let i = 0; i < T * T; i++){
    const w = skinW[i]; if(!w || (S && S[i * 4] >= 20)) continue; // not where the suit is
    for(let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, d[i * 4 + k] * (1 + w * (ratio[k] - 1)));
  }
  x.putImageData(img, 0, 0);
  ch.skinRGB = rgb.slice(); ch.skinAt = performance.now();
  return c;
}

/* ---------- making a person ---------- */
// each person sits their own way: sit_idle2 is knee over knee, sit_pose is ankle on knee
const SIT_IDLES = { woman: [['sit_idle2', .6], ['sit_idle', .2], ['sit_idle3', .2]],
  man: [['sit_idle', .4], ['sit_idle3', .35], ['sit_pose', .2], ['sit_idle2', .05]] };
const pickWeighted = list => { let r = Math.random(); for(const [n, w] of list){ if((r -= w) < 0) return n; } return list[0][0]; };
export function makeModelCharacter(kits, person, look, psx){
  const list = person.gender === 'woman' ? kits.woman : kits.man;
  const kit = list[Math.min(list.length - 1, Math.floor((Number.isFinite(look.body) ? look.body : Math.random()) * list.length))];
  const root = new THREE.Group(), body = SkeletonUtils.clone(kit.tpl); root.add(body);
  const base = baseTexture(kit, look);
  const cv = document.createElement('canvas'); cv.width = cv.height = T; const cx = cv.getContext('2d'); cx.drawImage(base, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = psx(new THREE.MeshBasicMaterial({ map: tex }));
  // sleeve pinstripes drawn by the shader (men; see sleeveStripes)
  const pinOn = kit.gender === 'man' && REPAINT_CLOTHES && !!look.pinstripe && !look.casual && look.costume !== 'bard', sum = rgbOf(look.suit || '#22314f').reduce((a, b) => a + b, 0);
  if(kit.tpl && pinOn){
    const uPin = { value: sum > 420 ? .8 : 1.32 }, before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      before && before(sh, r);
      sh.uniforms.uPin = uPin;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 pin;\nvarying vec2 vPin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPin = pin;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPin;\nuniform float uPin;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nif(vPin.y > .5 && fract(vPin.x / .016) < .16) diffuseColor.rgb *= uPin;');
    };
    mat.customProgramCacheKey = () => 'pinstripe';
  }
  body.traverse(o => { if(o.isMesh){ o.material = mat; o.frustumCulled = false; o.userData.personId = person.id; } });
  const bones = {};
  for(const [k, n] of Object.entries(kit.names)) if(n){ let f = null; body.traverse(o => { if(o.isBone && o.name === n) f = f || o; }); bones[k] = f; }
  const hats = look.costume === 'santa' ? santaHat : look.costume === 'elf' ? elfHat : null, extra = {};
  if(hats && bones.head) hats(root, body, bones.head, psx, kit, extra);
  else if(look.costume === 'bard' && bones.head) bardKit(root, body, bones, psx);
  else if(look.hat && HAT_MAKERS[look.hat] && bones.head) foundHat(root, body, bones.head, psx, look.hat);
  const mixer = new THREE.AnimationMixer(body), actions = {};
  for(const [n, clip] of Object.entries(kit.clips)){
    const a = mixer.clipAction(clip); a.enabled = true;
    if(n !== 'walk') a.setLoop(THREE.LoopPingPong, Infinity); // forwards then backwards, so there's no jump where the loop restarts
    actions[n] = a;
  }
  const ch = { kind: 'model', kit, root, body, bones, base, cv, cx, tex, mat, hipRest: kit.hipRest, mixer, actions, cur: null, blouseOnly: kit.gender === 'woman' && look.style === 'blouse', casual: !!look.casual, statue: look.costume === 'bard',
    idleClip: pickWeighted(SIT_IDLES[kit.gender] || SIT_IDLES.man), talkClip: 'sit_talk', earMat: extra.earMat };
  play(ch, ch.idleClip, 0);
  ch.actions[ch.idleClip].time = Math.random() * kit.clips[ch.idleClip].duration;
  return ch;
}
// Santa's hat (a floppy red cone with a white fur brim and bobble) and a white beard under the chin, kept clear of the
// face (that's their camera). Placed in the model's rest pose, then fixed to the head so they move with it.
function headSize(root, body, head){
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body), hp = head.getWorldPosition(new THREE.Vector3());
  const top = box.max.y, c = new THREE.Vector3(hp.x, hp.y + .08, hp.z), r = Math.max(.08, Math.min(.14, top - c.y)); // the middle of the head, and its size
  return { top, c, r };
}
function santaHat(root, body, head, psx){
  const { top, c, r } = headSize(root, body, head);
  const red = psx(new THREE.MeshBasicMaterial({ color: '#c4161c' })), fur = psx(new THREE.MeshBasicMaterial({ color: '#f6f4ee' })), furShade = psx(new THREE.MeshBasicMaterial({ color: '#d9d6cc' }));
  const hat = new THREE.Group(); hat.position.set(c.x, top - r * .35, c.z - r * .08); hat.rotation.x = -.18; root.add(hat);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, r * .26, 6, 16), fur); brim.rotation.x = Math.PI / 2; hat.add(brim);
  // the cone, bent over to one side in two pieces
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(r * .6, r * .98, r * 1.3, 12), red); lower.position.y = r * .65; hat.add(lower);
  const bend = new THREE.Group(); bend.position.set(0, r * 1.25, 0); bend.rotation.z = -.95; hat.add(bend);
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(r * .12, r * .6, r * 1.1, 10), red); upper.position.y = r * .5; bend.add(upper);
  const bob = new THREE.Mesh(new THREE.SphereGeometry(r * .3, 8, 6), fur); bob.position.y = r * 1.1; bend.add(bob);
  // the beard: under the chin and down onto the chest
  const beard = new THREE.Group(); beard.position.set(c.x, c.y - r * 1.22, c.z + r * .5); root.add(beard);
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(r * .95, 10, 8, 0, Math.PI * 2, Math.PI * .35, Math.PI * .65), fur); b1.scale.set(1, 1.35, .62); beard.add(b1);
  const b2 = new THREE.Mesh(new THREE.ConeGeometry(r * .6, r * 1.1, 8), furShade); b2.rotation.x = Math.PI; b2.position.set(0, -r * 1.25, -r * .05); b2.scale.z = .6; beard.add(b2);
  head.attach(hat); head.attach(beard);
  for(const o of [hat, beard]) o.traverse(m => { if(m.isMesh) m.frustumCulled = false; });
}
// Shakespeare (the statue from the street): a big pleated ruff round the neck and a cloak from the shoulders to the
// knees, in bronze
function bardKit(root, body, bones, psx){
  const { c, r } = headSize(root, body, bones.head);
  const bronze = psx(new THREE.MeshBasicMaterial({ color: '#a8824a', side: THREE.DoubleSide })), deep = psx(new THREE.MeshBasicMaterial({ color: '#6e5230', side: THREE.DoubleSide }));
  const W = b => b ? b.getWorldPosition(new THREE.Vector3()) : null;
  const neck = W(bones.neck) || c.clone().add(new THREE.Vector3(0, -r * 1.1, 0));
  // the ruff: a fat ring of pleats round the neck, just under the chin
  const ruff = new THREE.Group(); ruff.position.set(neck.x, neck.y + r * .22, neck.z + r * .1); root.add(ruff);
  const R0 = r * 1.05, tube = r * .42, N = 22;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R0, tube, 6, N), bronze); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 1, .8); ruff.add(ring);
  for(let i = 0; i < N; i++){ // the pleats: darker folds standing out round the edge
    const a = (i + .5) / N * Math.PI * 2, p = new THREE.Mesh(new THREE.BoxGeometry(tube * .5, tube * 1.7, tube * 1.2), deep);
    p.position.set(Math.cos(a) * (R0 + tube * .75), 0, Math.sin(a) * (R0 + tube * .75)); p.rotation.y = -a; ruff.add(p);
  }
  (bones.neck || bones.head).attach(ruff);
  // the cloak: hangs from the shoulders round his back, flaring out down to the knees
  const l = W(bones.uaL) || W(bones.clL), rr = W(bones.uaR) || W(bones.clR), chest = W(bones.chest), knee = W(bones.shL) || W(bones.shR);
  if(l && rr && chest && knee){
    const half = l.distanceTo(rr) / 2, topY = Math.max(l.y, rr.y) + .03, botY = knee.y + .02, h = topY - botY;
    const g = new THREE.CylinderGeometry(half + .05, half + .2, h, 14, 1, true, Math.PI / 2, Math.PI); // the back half of a cone
    const cloak = new THREE.Mesh(g, bronze); cloak.position.set((l.x + rr.x) / 2, (topY + botY) / 2, chest.z - .01); cloak.scale.z = .62; root.add(cloak);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(half + .2, .012, 4, 14, Math.PI), deep); hem.rotation.x = Math.PI / 2; hem.rotation.z = Math.PI;
    hem.position.set(cloak.position.x, botY, cloak.position.z); hem.scale.y = .62; root.add(hem);
    for(const o of [cloak, hem]){ (bones.chest || bones.spine || bones.hips).attach(o); o.frustumCulled = false; }
  }
  ruff.traverse(m => { if(m.isMesh) m.frustumCulled = false; });
}
// an elf: a tall green hat with a red brim and a little gold bell on the tip, and pointy ears (their skin colour)
function kitSkin(kit){
  if(kit.skinRGB) return kit.skinRGB;
  const c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(kit.image, 0, 0, T, T);
  const d = x.getImageData(0, 0, T, T).data, F = kit.feat, sk = [0, 0, 0]; let n = 0;
  for(const E of [F.eR, F.eL]){
    const cx = Math.round((2 * E[0] + F.m[0]) / 3 * T), cy = Math.round((E[1] + F.m[1]) / 2 * T);
    for(let yy = cy - 3; yy <= cy + 3; yy++) for(let xx = cx - 3; xx <= cx + 3; xx++){ const i = (yy * T + xx) * 4; sk[0] += d[i]; sk[1] += d[i + 1]; sk[2] += d[i + 2]; n++; }
  }
  return kit.skinRGB = sk.map(v => v / n);
}
function elfHat(root, body, head, psx, kit, extra){
  const { top, c, r } = headSize(root, body, head);
  const green = psx(new THREE.MeshBasicMaterial({ color: '#22803a' })), red = psx(new THREE.MeshBasicMaterial({ color: '#cc1e28' })), gold = psx(new THREE.MeshBasicMaterial({ color: '#e2ba46' }));
  const hat = new THREE.Group(); hat.position.set(c.x, top - r * .4, c.z - r * .06); hat.rotation.x = -.22; root.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, r * .38, 14, 1, true), red); brim.material.side = THREE.DoubleSide; hat.add(brim);
  for(let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2, z = new THREE.Mesh(new THREE.ConeGeometry(r * .16, r * .22, 3), red); z.position.set(Math.sin(a) * r * 1.04, -r * .26, Math.cos(a) * r * 1.04); z.rotation.x = Math.PI; hat.add(z); } // a zigzag edge
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r, r * 1.6, 12), green); lower.position.y = r * .95; hat.add(lower);
  const bend = new THREE.Group(); bend.position.set(0, r * 1.7, 0); bend.rotation.z = .7; bend.rotation.x = -.3; hat.add(bend);
  const upper = new THREE.Mesh(new THREE.ConeGeometry(r * .5, r * 1.5, 10), green); upper.position.y = r * .7; bend.add(upper);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(r * .2, 8, 6), gold); bell.position.y = r * 1.5; bend.add(bell);
  // the ears: pointing up and back from the sides of the head
  const sk = kitSkin(kit), earMat = psx(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(sk[0] / 255, sk[1] / 255, sk[2] / 255, THREE.SRGBColorSpace) }));
  const ears = new THREE.Group(); ears.position.copy(c); root.add(ears);
  for(const s of [-1, 1]){
    const ear = new THREE.Mesh(new THREE.ConeGeometry(r * .22, r * .95, 6), earMat);
    ear.scale.z = .45; ear.position.set(s * r * .98, r * .05, -r * .12); ear.rotation.z = -s * 1.0; ear.rotation.x = -.35; ears.add(ear);
  }
  head.attach(hat); head.attach(ears);
  for(const o of [hat, ears]) o.traverse(m => { if(m.isMesh) m.frustumCulled = false; });
  extra.earMat = earMat;
}
// hats from lost property: on top of the head, clear of the face (that's their camera)
const HAT_MAKERS = {
  sombrero(h, r, m){ const straw = m('#d9a84a'), band = m('#c4161c'), band2 = m('#2a8a3a');
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 2.6, r * 2.7, r * .12, 20), straw); h.add(brim);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 2.6, r * .14, 4, 24), straw); rim.rotation.x = Math.PI / 2; rim.position.y = r * .14; h.add(rim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * .7, r * 1.02, r * 1.4, 14), straw); crown.position.y = r * .7; h.add(crown);
    const top = new THREE.Mesh(new THREE.SphereGeometry(r * .7, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), straw); top.position.y = r * 1.4; top.scale.y = .5; h.add(top);
    for(const [y, mm] of [[.25, band], [.42, band2]]){ const b = new THREE.Mesh(new THREE.CylinderGeometry(r * (1.02 - y * .2), r * (1.02 - y * .2), r * .14, 14, 1, true), mm); b.material.side = THREE.DoubleSide; b.position.y = r * y; h.add(b); } },
  viking(h, r, m){ const steel = m('#9aa2a8'), horn = m('#efe6cf'), band = m('#6a4a22');
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel); h.add(dome);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.1, r * 1.1, r * .25, 16, 1, true), band); ring.material.side = THREE.DoubleSide; ring.position.y = r * .05; h.add(ring);
    for(const s of [-1, 1]){ const g = new THREE.Group(); g.position.set(s * r * .95, r * .35, 0); g.rotation.z = -s * 1.1; h.add(g);
      const a = new THREE.Mesh(new THREE.ConeGeometry(r * .22, r * .9, 8), horn); a.position.y = r * .4; g.add(a); const b = new THREE.Mesh(new THREE.ConeGeometry(r * .12, r * .5, 6), horn); b.position.set(s * -r * .14, r * 1.0, 0); b.rotation.z = s * .9; g.add(b); } },
  crown(h, r, m){ const gold = m('#e2b33a'), red = m('#c4161c'), blue = m('#2a5ad8');
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * .85, r * .8, r * .45, 14, 1, true), gold); ring.material.side = THREE.DoubleSide; ring.position.y = r * .2; h.add(ring);
    for(let i = 0; i < 7; i++){ const a = i / 7 * Math.PI * 2, p = new THREE.Mesh(new THREE.ConeGeometry(r * .17, r * .45, 4), gold); p.position.set(Math.sin(a) * r * .82, r * .62, Math.cos(a) * r * .82); h.add(p);
      const j = new THREE.Mesh(new THREE.SphereGeometry(r * .08, 6, 4), i % 2 ? red : blue); j.position.set(Math.sin(a) * r * .87, r * .2, Math.cos(a) * r * .87); h.add(j); } },
  chef(h, r, m){ const w = m('#f6f4ee'), s = m('#dcd8cc');
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * .98, r * .98, r * .6, 16, 1, true), w); band.material.side = THREE.DoubleSide; band.position.y = r * .25; h.add(band);
    const puff = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * .95, r * 1.3, 16), w); puff.position.y = r * 1.1; h.add(puff);
    for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(r * .55, 8, 6), i % 2 ? w : s); b.position.set(Math.sin(a) * r * .7, r * 1.8, Math.cos(a) * r * .7); h.add(b); }
    const c = new THREE.Mesh(new THREE.SphereGeometry(r * .7, 8, 6), w); c.position.y = r * 1.95; h.add(c); },
  clown(h, r, m){ const cols = ['#ff3aa0', '#2ad8ff', '#ffd21a', '#3fd060', '#ff7a1a'];
    for(let i = 0; i < 22; i++){ const a = i * 2.4, up = (i % 5) / 5, b = new THREE.Mesh(new THREE.SphereGeometry(r * (.42 + (i % 3) * .08), 7, 5), m(cols[i % cols.length]));
      const side = Math.abs(Math.sin(a)); b.position.set(Math.sin(a) * r * (1.0 + side * .35), r * (.1 + up * .7) - side * r * .45, Math.cos(a) * r * 1.0 - r * .1); if(b.position.z > r * .55 && b.position.y < r * .3) b.position.y = r * .45; h.add(b); } },
  propeller(h, r, m){ const cols = ['#c4161c', '#ffd21a', '#2a5ad8', '#3fae4a'];
    for(let i = 0; i < 4; i++){ const q = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 12, 6, i * Math.PI / 2, Math.PI / 2, 0, Math.PI / 2), m(cols[i])); h.add(q); }
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(r * .9, r * .9, r * .05, 12, 1, false, -Math.PI / 2, Math.PI), m('#c4161c')); peak.position.set(0, r * .02, r * .55); peak.scale.z = .8; h.add(peak);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * .05, r * .05, r * .35, 6), m('#888')); stem.position.y = r * 1.15; h.add(stem);
    const prop = new THREE.Group(); prop.position.y = r * 1.33; prop.userData.spin = 9; h.add(prop);
    for(const s of [-1, 1]){ const b = new THREE.Mesh(new THREE.BoxGeometry(r * 1.0, r * .04, r * .22), m(s > 0 ? '#ffd21a' : '#c4161c')); b.position.x = s * r * .5; b.rotation.x = s * .3; prop.add(b); } },
  party(h, r, m){ const cone = new THREE.Mesh(new THREE.ConeGeometry(r * .62, r * 1.9, 14), m('#ff3aa0')); cone.position.y = r * 1.0; h.add(cone);
    for(const [y, c] of [[.5, '#ffd21a'], [1.0, '#2ad8ff'], [1.45, '#ffd21a']]){ const s = new THREE.Mesh(new THREE.CylinderGeometry(r * .62 * (1 - y / 1.95) + .002, r * .62 * (1 - (y - .1) / 1.95) + .002, r * .12, 14, 1, true), m(c)); s.position.y = r * y; s.material.side = THREE.DoubleSide; h.add(s); }
    const pom = new THREE.Mesh(new THREE.SphereGeometry(r * .2, 8, 6), m('#ffd21a')); pom.position.y = r * 2.0; h.add(pom); },
};
function foundHat(root, body, head, psx, kind){
  const { top, c, r } = headSize(root, body, head);
  const hat = new THREE.Group(); hat.position.set(c.x, top - r * (kind === 'clown' ? .55 : kind === 'sombrero' ? .05 : .3), c.z - r * (kind === 'sombrero' ? .25 : .06)); hat.rotation.x = kind === 'sombrero' ? -.38 : -.12; // (the sombrero pushed back, so the face shows) root.add(hat);
  HAT_MAKERS[kind](hat, r, col => psx(new THREE.MeshBasicMaterial({ color: col })));
  head.attach(hat); hat.traverse(m => { if(m.isMesh) m.frustumCulled = false; });
}
function play(ch, name, fade = .35){
  if(ch.cur === name || !ch.actions[name]) return;
  const next = ch.actions[name]; next.reset(); next.setEffectiveWeight(1); next.setEffectiveTimeScale(1);
  if(name === 'sit_talk' || name.startsWith('sit_idle')) next.time = Math.random() * next.getClip().duration; // not everyone in step
  next.play();
  if(ch.cur && fade > 0) ch.actions[ch.cur].crossFadeTo(next, fade, false); else if(ch.cur) ch.actions[ch.cur].stop();
  ch.cur = name;
}
// what they're doing -> which animation, then their head turns towards whoever they're looking at
const qa = () => new THREE.Quaternion();
let _q1, _q2, _q3, _q4;
/* ---------- hand gestures while talking, layered on the animation ----------
   Retro and a bit puppet-like: snappy with a little overshoot, and stepped at 12 frames a second like an old game.
   Each is a few rotations of arm bones about the character's own axes (x = their left, y = up, z = forward). */
const LAYERED = ['head', 'neck', 'chest', 'clL', 'clR', 'uaL', 'uaR', 'faL', 'faR', 'handL', 'handR'];
const STEP = 1 / 12;
const snap = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); // ease out with overshoot
const env = (t, dur, a = .18, r = .3) => t < a ? snap(t / a) : t > dur - r ? Math.max(0, snap((dur - t) / r)) : 1;
const GESTURES = {
  // one hand chops out the rhythm, three or four beats
  beat: { dur: 1.9, run(t, P, s){ const e = env(t, 1.9), ph = (t * 2.6) % 1, chop = ph < .3 ? snap(ph / .3) : 1 - snap((ph - .3) / .35);
    P.push([s + 'ua', 'x', -.25 * e], [s + 'ua', 'z', (s === 'L' ? 1 : -1) * .15 * e], [s + 'fa', 'x', (-.25 - .4 * chop) * e], [s + 'hand', 'x', .4 * chop * e]); } },
  // both arms spread, palms up: "what can you do?"
  palms: { dur: 1.5, run(t, P){ const e = env(t, 1.5, .2, .35), bob = Math.sin(t * 9) * .06;
    for(const s of ['L', 'R']){ const o = s === 'L' ? 1 : -1;
      P.push([s + 'ua', 'z', o * .4 * e], [s + 'ua', 'x', -.15 * e], [s + 'fa', 'x', (-.3 + bob) * e], [s + 'fa', 'roll', o * 1.2 * e], [s + 'hand', 'x', -.2 * e]); } } },
  // a jab at whoever they're talking to
  jab: { dur: 1.3, run(t, P, s){ const e = env(t, 1.3, .12, .35), poke = (t > .3 && t < .9) ? Math.max(0, Math.sin((t - .3) * 16)) * .25 : 0;
    P.push([s + 'ua', 'x', (-.75 - poke) * e], [s + 'ua', 'z', (s === 'L' ? -1 : 1) * .15 * e], [s + 'fa', 'x', (.15 + poke) * e], ['chest', 'x', .08 * e]); } },
  // shoulders up, palms out, head on one side
  shrug: { dur: 1.2, run(t, P){ const e = env(t, 1.2, .15, .4);
    for(const s of ['L', 'R']){ const o = s === 'L' ? 1 : -1;
      P.push([s + 'cl', 'z', o * .3 * e], [s + 'ua', 'z', o * .3 * e], [s + 'fa', 'x', -.25 * e], [s + 'fa', 'roll', o * 1.3 * e]); }
    P.push(['head', 'z', .22 * e]); } },
  // both fists up, then down on the table: for when they're loud
  thump: { dur: 1.5, run(t, P){ const e = env(t, 1.5, .15, .3), hit = t < .45 ? snap(t / .45) : t < .6 ? 1 - snap((t - .45) / .15) * 1.2 : -.2 + snap((t - .6) / .4) * .2;
    for(const s of ['L', 'R']) P.push([s + 'ua', 'x', -.3 * e * Math.max(0, hit)], [s + 'fa', 'x', (-.1 - .55 * hit) * e]);
    P.push(['chest', 'x', (.12 - .1 * hit) * e]); } },
  // a quick double nod (for listening, or agreeing with themselves)
  nod: { dur: .9, run(t, P){ P.push(['head', 'x', Math.sin(t * 14) * .18 * env(t, .9, .05, .2)]); } },
};
let AX, _gq, _gw, _gp, _gr, _ga, _gb; // made on first use (three.js is loaded later)
function turnBone(ch, bone, axis, angle){
  if(!bone || !angle) return;
  if(!AX){ AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }; _gq = new THREE.Quaternion(); _gw = new THREE.Quaternion(); _gp = new THREE.Quaternion(); _gr = new THREE.Quaternion(); _ga = new THREE.Vector3(); _gb = new THREE.Vector3(); }
  if(axis === 'roll'){ // about the bone's own length (forearm: turns the palm over)
    const kid = bone === ch.bones.faL ? ch.bones.handL : bone === ch.bones.faR ? ch.bones.handR : null; if(!kid) return;
    bone.getWorldPosition(_ga); kid.getWorldPosition(_gb); _ga.subVectors(_gb, _ga).normalize();
  }else _ga.copy(AX[axis]).applyQuaternion(ch.root.getWorldQuaternion(_gr));
  _gq.setFromAxisAngle(_ga, angle);
  bone.getWorldQuaternion(_gw); bone.parent.getWorldQuaternion(_gp);
  bone.quaternion.copy(_gp.invert().multiply(_gq.multiply(_gw)));
  bone.updateMatrixWorld(true);
}
function gestures(ch, o, dt){
  const g = ch.gest || (ch.gest = { cur: null, t: 0, wait: 1 + Math.random() * 2, side: 'R', clock: 0, shown: 0 });
  g.clock += dt;
  const canGesture = !o.walking && !o.pointing;
  if(g.cur){ g.t += dt; if(g.t > GESTURES[g.cur].dur) g.cur = null; }
  else if(canGesture){
    g.wait -= dt;
    if(g.wait <= 0){
      if(o.talking){
        const loud = (o.level || 0) > .55, r = Math.random();
        g.cur = loud && r < .3 ? 'thump' : r < .4 ? 'beat' : r < .6 ? 'palms' : r < .78 ? 'jab' : r < .92 ? 'shrug' : 'nod';
        g.wait = .4 + Math.random() * 1.6;
      }else{ g.cur = Math.random() < .5 ? 'nod' : null; g.wait = 3 + Math.random() * 6; }
      g.t = 0; g.side = Math.random() < .6 ? 'R' : 'L';
    }
  }
  // stepped time: the pose only changes 12 times a second
  if(g.clock - g.shown >= STEP || !g.pose){ g.shown = g.clock; const P = []; if(g.cur) GESTURES[g.cur].run(g.t, P, g.side); g.pose = P; }
  ch.root.updateMatrixWorld(true);
  const order = ['chest', 'head', 'Lcl', 'Rcl', 'Lua', 'Rua', 'Lfa', 'Rfa', 'Lhand', 'Rhand'];
  const P = [...g.pose].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  for(const [k, axis, angle] of P){
    const key = /^[LR](ua|fa|hand)$/.test(k) ? k.slice(1) + k[0] : k === 'Lcl' || k === 'Rcl' ? 'cl' + k[0] : k;
    turnBone(ch, ch.bones[key], axis, angle);
  }
}

export function animate(ch, o, dt){
  let want;
  if(o.sitting) want = o.talking ? ch.talkClip : ch.idleClip;
  else if(o.walking) want = 'walk';
  else if(o.pointing) want = 'point';
  else want = o.talking ? 'stand_talk' : 'idle';
  if(want === ch.talkClip && ch.cur !== want && Math.random() < .3) ch.talkClip = want = Math.random() < .7 ? 'sit_talk' : 'sit_aggravated';
  play(ch, want);
  if(ch.actions.walk) ch.actions.walk.setEffectiveTimeScale(o.walkSpeed ? o.walkSpeed / 1.6 : 1);
  // extra moves (the head's look-turn, hand gestures) go on top of the animation each frame. Put the animated bones back
  // first: the mixer only rewrites a bone when its animated value changes, so on still poses they'd pile up and spin
  const h = ch.bones.head, layered = ch.layered || (ch.layered = LAYERED.map(k => ch.bones[k]).filter(Boolean));
  if(ch.anim) layered.forEach((b, i) => b.quaternion.copy(ch.anim[i]));
  ch.mixer.update(dt);
  ch.anim = layered.map((b, i) => (ch.anim && ch.anim[i] || new THREE.Quaternion()).copy(b.quaternion));
  gestures(ch, o, dt);
  if(o.yaw && !o.steered && /talk|aggravated|point/.test(ch.cur)) o = { ...o, yaw: o.yaw * .35 }; // (a real person steering keeps the full turn)
  if(h && (o.yaw || o.nod)){
    _q1 = _q1 || qa(); _q2 = _q2 || qa(); _q3 = _q3 || qa(); _q4 = _q4 || qa();
    ch.root.updateMatrixWorld(true);
    const up = new THREE.Vector3(0, 1, 0), rq = ch.root.getWorldQuaternion(_q4);
    const wq = h.getWorldQuaternion(_q1), pq = h.parent.getWorldQuaternion(_q2);
    const turn = _q3.setFromAxisAngle(up, o.yaw || 0), side = new THREE.Vector3(1, 0, 0).applyQuaternion(rq).applyQuaternion(turn);
    const nod = new THREE.Quaternion().setFromAxisAngle(side, o.nod || 0);
    h.quaternion.copy(pq.invert().multiply(nod.multiply(turn).multiply(wq)));
  }
}

// paint the live face into the face patch of their texture
// the face goes on by its features: the person's eyes and mouth (from the face tracker) are pinned to the character's
// eyes and mouth, then cut out as a soft oval from brow to chin over their own skin tone, so it sits on the head like
// the character's own face. Without tracker points, they're guessed from the face box.
// Face space: eyes at (-.5, 0) and (.5, 0), mouth at (0, 1); x across the face, y down it.
const FX0 = -1.25, FY0 = -1.3, FW = 2.5, FH = 3.15, FM_W = 128, FM_H = 160;
let faceCv = null, faceX = null, sampCv = null, sampX = null;
function affine3(src, dst){ // the affine map taking three points to three points: [a, b, c, d, e, f] for canvas setTransform
  const [[x1, y1], [x2, y2], [x3, y3]] = src, det = x1 * (y2 - y3) - x2 * (y1 - y3) + x3 * (y1 - y2);
  if(Math.abs(det) < 1e-9) return null;
  const solve = (q1, q2, q3) => [(q1 * (y2 - y3) - q2 * (y1 - y3) + q3 * (y1 - y2)) / det, (x1 * (q2 - q3) - x2 * (q1 - q3) + x3 * (q1 - q2)) / det,
    (x1 * (y2 * q3 - y3 * q2) - x2 * (y1 * q3 - y3 * q1) + x3 * (y1 * q2 - y2 * q1)) / det];
  const [a, c, e] = solve(dst[0][0], dst[1][0], dst[2][0]), [b, d, f] = solve(dst[0][1], dst[1][1], dst[2][1]);
  return [a, b, c, d, e, f];
}
const CANON = [[-.5, 0], [.5, 0], [0, 1]];
function skinOf(video, pts){
  sampCv = sampCv || Object.assign(document.createElement('canvas'), { width: 8, height: 4 }); sampX = sampX || sampCv.getContext('2d', { willReadFrequently: true });
  try{
    const [R, Le, M] = pts, d = Math.hypot(Le[0] - R[0], Le[1] - R[1]) * .22, mid = [(R[0] + Le[0]) / 2, (R[1] + Le[1]) / 2];
    // three patches: the forehead and both cheeks; the middle value of each colour, so a beard or a shadow doesn't skew it
    const spots = [[mid[0] + (mid[0] - M[0]) * .5, mid[1] + (mid[1] - M[1]) * .5], ...[R, Le].map(E => [(E[0] * 2 + M[0]) / 3, (E[1] + M[1]) / 2])];
    sampCv.width = 12; sampCv.height = 4;
    spots.forEach(([cx, cy], k) => sampX.drawImage(video, cx - d / 2, cy - d / 2, d, d, k * 4, 0, 4, 4));
    const px = sampX.getImageData(0, 0, 12, 4).data, avg = [0, 1, 2].map(k => { const c = [0, 0, 0]; for(let yy = 0; yy < 4; yy++) for(let xx = 0; xx < 4; xx++){ const i = (yy * 12 + k * 4 + xx) * 4; c[0] += px[i]; c[1] += px[i + 1]; c[2] += px[i + 2]; } return c.map(v => v / 16); });
    return [0, 1, 2].map(ch => avg.map(a => a[ch]).sort((a, b) => a - b)[1] | 0);
  }catch(e){ return null; }
}
export function paintFace(ch, video, box, kp){
  const I = ch.kit.info, feat = ch.kit.feat, x = ch.cx;
  if(!(video && video.readyState >= 2 && video.videoWidth)){ x.drawImage(ch.skinCv || ch.base, 0, 0); ch.tex.needsUpdate = true; return; }
  {
    const vw = video.videoWidth, vh = video.videoHeight;
    // the person's eyes and mouth in camera pixels: their right eye first (it's on the left of the camera picture)
    let pts;
    if(kp && kp.length >= 3) pts = kp.slice(0, 3).map(k => [k[0] * vw, k[1] * vh]);
    else { const [bx, by, bw, bh] = box || [.3, .2, .4, .5]; pts = [[(bx + bw * .32) * vw, (by + bh * .4) * vh], [(bx + bw * .68) * vw, (by + bh * .4) * vh], [(bx + bw * .5) * vw, (by + bh * .78) * vh]]; }
    if(pts[0][0] > pts[1][0]) pts = [pts[1], pts[0], pts[2]];
    const toFace = affine3(pts, CANON), toTex = affine3(CANON, [feat.eR, feat.eL, feat.m].map(q => [q[0] * T, q[1] * T]));
    if(toFace && toTex){
      // their skin tone, settling slowly (so lighting flicker doesn't keep repainting the body)
      const now = skinOf(video, pts);
      if(now){ ch.skin = ch.skin ? ch.skin.map((v, k) => v + (now[k] - v) * .15) : now; }
      const skin = (ch.skin || [205, 160, 130]).map(v => Math.round(v));
      if(ch.earMat) ch.earMat.color.setRGB(skin[0] / 255, skin[1] / 255, skin[2] / 255, THREE.SRGBColorSpace); // an elf's ears: the same colour as their face
      if(!ch.skinCv || (performance.now() - ch.skinAt > 1500 && skin.some((v, k) => Math.abs(v - ch.skinRGB[k]) > 8))) skinTexture(ch, skin);
      x.drawImage(ch.skinCv, 0, 0);
      faceCv = faceCv || Object.assign(document.createElement('canvas'), { width: FM_W, height: FM_H }); faceX = faceX || faceCv.getContext('2d');
      const f = faceX, sx = FM_W / FW, sy = FM_H / FH;
      f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, FM_W, FM_H);
      // camera -> face space -> this little canvas
      const [a, b, c, d, e, g] = toFace;
      f.setTransform(a * sx, b * sy, c * sx, d * sy, (e - FX0) * sx, (g - FY0) * sy);
      try{ f.drawImage(video, 0, 0); }catch(err){}
      // the soft oval: brow to chin, cheek to cheek
      f.setTransform(sx, 0, 0, sy, -FX0 * sx, -FY0 * sy);
      f.globalCompositeOperation = 'destination-in';
      f.save(); f.translate(0, .28); f.scale(1, 1.2); // brow to just under the chin
      const gr = f.createRadialGradient(0, 0, .55, 0, 0, 1.12);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.5, 'rgba(0,0,0,.97)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      f.fillStyle = gr; f.fillRect(-2, -2, 4, 4); f.restore();
      f.globalCompositeOperation = 'source-over';
      // onto the character: face space -> texture, kept inside the front of the face
      x.save(); clipTris(x, I.faceTris);
      x.setTransform(...toTex);
      x.save(); x.translate(0, .28); x.scale(1, 1.2);
      const sg = x.createRadialGradient(0, 0, .5, 0, 0, 1.15);
      const halo = ch.statue ? '176,132,76' : skin; // (Shakespeare: your face in bronze too)
      sg.addColorStop(0, `rgba(${halo},.9)`); sg.addColorStop(.6, `rgba(${halo},.5)`); sg.addColorStop(1, `rgba(${halo},0)`);
      x.fillStyle = sg; x.fillRect(-2, -2, 4, 4); x.restore();
      if(ch.statue) x.filter = 'sepia(1) saturate(1.7) brightness(.92)';
      x.drawImage(faceCv, FX0, FY0, FW, FH);
      if(ch.statue) x.filter = 'none';
      x.restore();
    }
  }
  ch.tex.needsUpdate = true;
}

export const _skinTexture = skinTexture, _classes = classify, _gestures = GESTURES; // for testing

/* ---------- the outfit preview on the name card: you, turning slowly, in the outfit you'll wear in the meeting ---------- */
// A head-and-shoulders photo of someone's character (for the Employee of the Month frame): drawn with a renderer
// that's already running (no second WebGL context), against a school-photo backdrop. Returns a JPEG data URL.
export async function portrait(three, renderer, gender, look, w = 120, h = 150){
  THREE = three;
  const kits = await loadKits(three);
  const ch = makeModelCharacter(kits, { id: 'portrait', gender: gender === 'woman' ? 'woman' : 'man' }, look, m => m);
  const scene = new THREE.Scene(); scene.add(ch.root);
  scene.add(new THREE.HemisphereLight('#fff6e8', '#6a5a48', 2.2));
  for(let i = 0; i < 4; i++) animate(ch, { sitting: false, talking: false, walking: false, pointing: false, yaw: 0, nod: 0 }, .05);
  ch.root.updateMatrixWorld(true);
  const head = ch.bones && ch.bones.head ? ch.bones.head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.6, 0);
  const cam = new THREE.PerspectiveCamera(22, w / h, .05, 10); cam.position.set(head.x + .05, head.y + .03, head.z + 1.05); cam.lookAt(head.x, head.y - .02, head.z);
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true });
  const before = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor('#000000', 0); renderer.clear(); renderer.render(scene, cam);
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  renderer.setRenderTarget(before); renderer.setClearColor(clear, alpha); rt.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const g = x.createRadialGradient(w * .5, h * .4, 4, w * .5, h * .45, h * .8); g.addColorStop(0, '#9fc3e6'); g.addColorStop(1, '#3d5f8a'); x.fillStyle = g; x.fillRect(0, 0, w, h); // the backdrop
  for(let i = 0; i < 260; i++){ x.fillStyle = `rgba(255,255,255,${Math.random() * .08})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  const img = x.createImageData(w, h);
  for(let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); // (pixels come out upside down)
  const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(img, 0, 0);
  x.drawImage(t, 0, 0);
  return c.toDataURL('image/jpeg', .82);
}

export async function makeLookPreview(three, canvas){
  THREE = three;
  const kits = await loadKits(three);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, canvas.width / canvas.height, .1, 20);
  cam.position.set(0, .98, 3.7); cam.lookAt(0, .9, 0);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(.55, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .35 }));
  scene.add(floor);
  let ch = null, spin = .4, last = performance.now(), drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: ch ? ch.root.rotation.y : 0 }; canvas.setPointerCapture(e.pointerId); e.stopPropagation(); });
  canvas.addEventListener('pointermove', e => { if(drag && ch) ch.root.rotation.y = drag.r + (e.clientX - drag.x) * .02; });
  canvas.addEventListener('pointerup', e => { drag = null; e.stopPropagation(); });
  function set(gender, look){
    if(ch) scene.remove(ch.root);
    ch = makeModelCharacter(kits, { id: 'preview', gender: gender === 'woman' ? 'woman' : 'man' }, look, m => m);
    ch.root.rotation.y = spin; scene.add(ch.root);
  }
  function frame(now){
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if(!ch || !canvas.offsetParent) return; // only while the card is showing
    if(!drag) ch.root.rotation.y += dt * .5;
    animate(ch, { sitting: false, talking: false, walking: false, pointing: false, yaw: 0, nod: 0 }, dt);
    renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
  return { set };
}
