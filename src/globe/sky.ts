import * as THREE from 'three';

// Sky dome with smooth milky-way dust, a Points layer of ~1500 soft round
// stars, and a soft back-side atmosphere shell. Rotation-invariant: the
// caller adds them to the scene, not to the spinning globe group.

const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash(i), n100 = hash(i + vec3(1, 0, 0));
  float n010 = hash(i + vec3(0, 1, 0));
  float n110 = hash(i + vec3(1, 1, 0));
  float n001 = hash(i + vec3(0, 0, 1));
  float n101 = hash(i + vec3(1, 0, 1));
  float n011 = hash(i + vec3(0, 1, 1));
  float n111 = hash(i + vec3(1, 1, 1));
  return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
void main() {
  vec3 d = normalize(vDir);
  // Smooth milky band along a tilted great circle, no cell edges.
  float band = exp(-pow(dot(d, normalize(vec3(0.4, 1.0, 0.25))) * 3.2, 2.0));
  float dust = vnoise(d * 7.0) * 0.6 + vnoise(d * 16.0) * 0.3 + vnoise(d * 34.0) * 0.1;
  vec3 col = vec3(0.008, 0.011, 0.03); // deep ink-indigo, not black
  col += vec3(0.5, 0.55, 0.7) * band * (0.004 + 0.010 * dust);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}`;

const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute float aTint;
uniform float uTime;
varying float vTw;
varying float vTint;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize;
  vTw = 0.82 + 0.18 * sin(uTime * (0.6 + fract(aPhase) * 1.4) + aPhase * 17.0);
  vTint = aTint;
}`;

const STAR_FRAG = /* glsl */ `
precision highp float;
varying float vTw;
varying float vTint;
void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  float a = smoothstep(0.5, 0.10, d); // soft round disc, no square edges
  vec3 warm = vec3(1.0, 0.93, 0.82);
  vec3 cool = vec3(0.82, 0.88, 1.0);
  vec3 col = mix(cool, warm, vTint) * vTw * 1.4;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const ATMO_VERT = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorld;
void main() {
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const ATMO_FRAG = /* glsl */ `
precision highp float;
varying vec3 vNormalW;
varying vec3 vWorld;
uniform vec3 camPos;
uniform vec3 sunDir;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(camPos - vWorld);
  // Front-side fresnel: 0 at the disc centre, glow at the limb only.
  float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  float day = 0.35 + 0.65 * smoothstep(-0.4, 0.4, dot(n, sunDir));
  gl_FragColor = vec4(vec3(0.30, 0.62, 1.0) * f * 2.2 * day, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface SkyFx {
  stars: THREE.Mesh;
  atmo: THREE.Mesh;
  starPts: THREE.Points;
  crosses: THREE.Points;
  atmoUniforms: { [k: string]: THREE.IUniform };
  starUniforms: { [k: string]: THREE.IUniform };
  crossUniforms: { [k: string]: THREE.IUniform };
}

/** Small canvas cross: soft dot with horizontal + vertical sparkle arms. */
function crossTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const dot = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  dot.addColorStop(0, 'rgba(255,250,230,1)');
  dot.addColorStop(0.12, 'rgba(255,225,160,0.8)');
  dot.addColorStop(0.4, 'rgba(255,200,120,0)');
  g.fillStyle = dot;
  g.fillRect(0, 0, 64, 64);
  g.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[64, 3], [3, 64]] as const) {
    const l = g.createLinearGradient(0, 0, w > h ? 64 : 0, w > h ? 0 : 64);
    l.addColorStop(0, 'rgba(255,230,170,0)');
    l.addColorStop(0.5, 'rgba(255,240,200,0.9)');
    l.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = l;
    g.fillRect(32 - w / 2, 32 - h / 2, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildSkyFx(scene: THREE.Scene, sun: THREE.Vector3): SkyFx {
  const stars = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 24),
    new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }),
  );

  const atmoUniforms: { [k: string]: THREE.IUniform } = {
    camPos: { value: new THREE.Vector3() }, sunDir: { value: sun.clone() },
  };
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(1.045, 64, 48),
    new THREE.ShaderMaterial({
      uniforms: atmoUniforms, vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG,
      side: THREE.FrontSide, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  const N = 2400;
  const p = new Float32Array(N * 3), s = new Float32Array(N), ph = new Float32Array(N), tn = new Float32Array(N);
  let seed = 1234567;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const vv = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    // Uniform on the sphere, pushed well outside the sky dome.
    let x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1;
    let l = Math.hypot(x, y, z) || 1;
    while (l > 1 || l < 0.2) {
      x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1;
      l = Math.hypot(x, y, z) || 1;
    }
    vv.set(x / l, y / l, z / l).multiplyScalar(52);
    p[i * 3] = vv.x; p[i * 3 + 1] = vv.y; p[i * 3 + 2] = vv.z;
    const bright = rnd();
    s[i] = (bright > 0.93 ? 4.6 : bright > 0.75 ? 3.2 : 2.2) * (0.8 + rnd() * 0.4);
    ph[i] = rnd() * 100;
    tn[i] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(s, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  g.setAttribute('aTint', new THREE.BufferAttribute(tn, 1));
  const starUniforms: { [k: string]: THREE.IUniform } = { uTime: { value: 0 } };
  const starPts = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: starUniforms,
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  starPts.frustumCulled = false;

  // A few bright stars get sparkle crosses, twinkling out of phase.
  const NC = 30;
  const cp = new Float32Array(NC * 3), cs = new Float32Array(NC), ch = new Float32Array(NC);
  for (let i = 0; i < NC; i++) {
    let x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1;
    let l = Math.hypot(x, y, z) || 1;
    while (l > 1 || l < 0.2) {
      x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1;
      l = Math.hypot(x, y, z) || 1;
    }
    cp[i * 3] = (x / l) * 52; cp[i * 3 + 1] = (y / l) * 52; cp[i * 3 + 2] = (z / l) * 52;
    cs[i] = 26 + rnd() * 30;
    ch[i] = rnd() * 100;
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  cg.setAttribute('aSize', new THREE.BufferAttribute(cs, 1));
  cg.setAttribute('aPhase', new THREE.BufferAttribute(ch, 1));
  const crossUniforms: { [k: string]: THREE.IUniform } = { uTime: { value: 0 }, uMap: { value: crossTexture() } };
  const crosses = new THREE.Points(
    cg,
    new THREE.ShaderMaterial({
      uniforms: crossUniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
attribute float aSize; attribute float aPhase; uniform float uTime;
varying float vTw;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize;
  vTw = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.1 + aPhase * 13.0));
}`,
      fragmentShader: `
uniform sampler2D uMap; varying float vTw;
void main() {
  vec4 t = texture2D(uMap, gl_PointCoord);
  gl_FragColor = vec4(t.rgb, t.a * vTw * 0.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  crosses.frustumCulled = false;

  scene.add(stars, atmo, starPts, crosses);
  return {
    stars, atmo, starPts, crosses, atmoUniforms, starUniforms, crossUniforms,
  };
}
