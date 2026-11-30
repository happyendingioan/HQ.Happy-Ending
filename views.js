/*
  The view out of the windows: one picture, picked at random for each visit (and kept for the visit, so the office,
  the kitchen and the boardroom all look out on the same place). The pictures: windows/, listed in windows/views.json.

  It isn't stuck on the glass: each pane looks out onto the picture as if it were a long way off behind it (depth
  metres), so as you walk past, the view slides the other way a little, like a real window. Panes on the same wall
  share one picture, so two windows side by side show two parts of one view.
*/
let pick = null;
export function windowView(){
  if(pick) return pick;
  pick = fetch('windows/views.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).then(list => {
    list = (Array.isArray(list) ? list : []).filter(x => typeof x === 'string' && x);
    if(!list.length) return null;
    let i = -1;
    try{ const s = sessionStorage.getItem('upbyere-view'); if(s && list.includes(s)) i = list.indexOf(s); }catch(e){}
    if(i < 0){ i = Math.floor(Math.random() * list.length); try{ sessionStorage.setItem('upbyere-view', list[i]); }catch(e){} }
    return new Promise(res => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = 'windows/' + list[i]; });
  }).catch(() => null);
  return pick;
}

// pane: a flat mesh (a plane facing out into the room along its +z). depth: how far behind the glass the view is;
// size: how wide the view is there (metres). Panes facing the same way in the same wall share a middle (the anchor).
const walls = [];
export function viewPane(THREE, pane, { depth = 9, size = 20, lift = 0 } = {}){
  windowView().then(img => {
    if(!img) return;
    pane.updateWorldMatrix(true, false);
    const n = new THREE.Vector3(0, 0, 1).transformDirection(pane.matrixWorld).normalize(), c = pane.getWorldPosition(new THREE.Vector3());
    let top = pane; while(top.parent) top = top.parent; // (which scene: the office's or the boardroom's)
    let wall = walls.find(w => w.top === top && w.n.dot(n) > .999 && Math.abs(w.n.dot(c) - w.d) < .05 && Math.abs(w.y - c.y) < 1.5 && w.anchor.distanceTo(c) < 8);
    if(!wall){ wall = { n, d: n.dot(c), y: c.y, panes: [], sum: new THREE.Vector3(), top, anchor: c.clone() }; walls.push(wall); }
    wall.panes.push(pane); wall.sum.add(c); wall.anchor.copy(wall.sum).divideScalar(wall.panes.length); // (the middle of all its windows)
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.needsUpdate = true;
    const right = new THREE.Vector3().crossVectors(n.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
    const U = { uN: { value: n }, uR: { value: right }, uA: { value: wall.anchor }, uD: { value: depth }, uSize: { value: size }, uAsp: { value: img.width / img.height }, uLift: { value: lift } };
    const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vViewW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvViewW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vViewW; uniform vec3 uN, uR, uA; uniform float uD, uSize, uAsp, uLift;')
        .replace('#include <map_fragment>', `
          vec3 dir = vViewW - cameraPosition; vec3 b0 = uA - uN * uD;
          float t = dot(b0 - cameraPosition, uN) / min(dot(dir, uN), -1e-4);
          vec3 q = cameraPosition + dir * t - b0;
          vec2 vuv = vec2(dot(q, uR) / uSize + .5, (q.y + uLift) / (uSize / uAsp) + .5);
          diffuseColor *= texture2D(map, vuv);`);
    };
    m.customProgramCacheKey = () => 'windowview';
    pane.material = m;
  });
}
