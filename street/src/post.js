// The look: the meeting room's 32-bit console pass (low-res picture, vertices snapped to the pixel grid, 15-bit colour
// with a 4x4 ordered dither), plus a San Andreas-style grade on top: a colour cast for the time of day and weather,
// a soft PS2 glow and blur, and a vignette.
import * as THREE from 'three';

export const LINES = 270;
// the PlayStation wobble: vertices snap to the low-res pixel grid (as hall.js does). Only on small things here
// (characters, street furniture): the street's ground and walls are triangles hundreds of metres long, and snapping
// their far corners tilts the whole surface
let GRID = '';
export function psxSnap(lines = LINES) { GRID = 'vec2(' + (lines / 2.4 * 1.6).toFixed(1) + ', ' + (lines / 2.4).toFixed(1) + ')'; }
export function snapMaterial(mat) {
  if (!GRID || mat.userData.snapped) return mat; mat.userData.snapped = true;
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    before && before.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n if(gl_Position.w > 0.0){ vec2 snapGrid = ' + GRID + '; gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapGrid + .5) / snapGrid * gl_Position.w; }');
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|snap';
  return mat;
}

export function makePost(renderer, scene, camera, { touch }) {
  const lowRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const U = {
    tDiffuse: { value: lowRT.texture }, uTexel: { value: new THREE.Vector2(1, 1) }, uRetro: { value: 1 },
    uTint: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uContrast: { value: 1 }, uLift: { value: new THREE.Vector3(0, 0, 0) },
    uGlow: { value: 0.35 }, uSoft: { value: 0.18 }, uVig: { value: 0.35 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uRetro, uSat, uContrast, uGlow, uSoft, uVig; uniform vec3 uTint, uLift; varying vec2 vUv;
      float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
        int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return float(m[i]) / 16.0 - .47; }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        // PS2 softness and glow: a small blur mixed in, and the bright parts bleeding outwards
        vec3 blur = vec3(0.0), bright = vec3(0.0);
        for(int i = 0; i < 8; i++){
          float a = float(i) * 0.785398;
          vec2 o = vec2(cos(a), sin(a)) * uTexel * (i < 4 ? 1.5 : 3.5);
          vec3 s = texture2D(tDiffuse, vUv + o).rgb; blur += s; bright += max(s - 0.85, 0.0);
        }
        blur /= 8.0; bright /= 8.0;
        c = mix(c, blur, uSoft) + bright * uGlow;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // the grade: colour cast, saturation, contrast, a lift in the shadows
        vec3 g = gl_FragColor.rgb * uTint;
        float l = dot(g, vec3(0.299, 0.587, 0.114));
        g = mix(vec3(l), g, uSat);
        g = (g - 0.5) * uContrast + 0.5 + uLift * (1.0 - l);
        vec2 d = vUv - 0.5; g *= 1.0 - uVig * dot(d, d) * 1.6;
        g = clamp(g, 0.0, 1.0);
        gl_FragColor.rgb = mix(g, floor(g * 31.0 + .5 + bayer(gl_FragCoord.xy) * .9) / 31.0, uRetro);
        gl_FragColor.a = 1.0;
      }`,
  });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  let on = true; try { on = localStorage.getItem('shoreditch.retro') !== '0'; } catch {}
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: '100vw', height: '100vh', imageRendering: 'pixelated' });
  function resize() {
    const w = innerWidth, h = innerHeight;
    const lines = touch ? 230 : LINES, k = on ? Math.max(1, Math.min(w, h) / lines) : 1 / Math.min(devicePixelRatio, touch ? 1.25 : 1.5);
    const lw = Math.round(w / k), lh = Math.round(h / k);
    renderer.setPixelRatio(1); renderer.setSize(lw, lh, false); lowRT.setSize(lw, lh); U.uTexel.value.set(1 / lw, 1 / lh);
    U.uRetro.value = on ? 1 : 0; canvas.style.imageRendering = on ? 'pixelated' : 'auto';
  }
  resize();
  return {
    resize, get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('shoreditch.retro', on ? '1' : '0'); } catch {} resize(); return on; },
    grade(gr) { U.uTint.value.copy(gr.tint); U.uSat.value = gr.sat; U.uContrast.value = gr.contrast; U.uLift.value.copy(gr.lift); U.uGlow.value = gr.glow; U.uVig.value = gr.vig; U.uSoft.value = on ? 0.18 : 0.06; },
    render() { renderer.setRenderTarget(lowRT); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); },
  };
}
