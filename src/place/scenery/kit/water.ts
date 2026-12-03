import * as THREE from 'three';
import { KitScope, KitHandle } from './scope.ts';

export type WaterShape =
  | { kind: 'poly'; points: [number, number][]; y?: number }
  | { kind: 'ribbon'; points: [number, number][]; width: number; y?: number };

/** Fresnel sky-tint water with moving ripples, soft shore alpha and flow direction. */
export function water(scope: KitScope, shape: WaterShape, o?: { sky?: string; deep?: string; flow?: [number, number]; speed?: number }): KitHandle {
  const y = shape.y ?? 0.05;
  let geo: THREE.BufferGeometry;
  let mask: THREE.CanvasTexture | null = null;
  let bbox = { x: 0, z: 0, w: 1, d: 1 };
  if (shape.kind === 'poly') {
    // rotateX(-90°) maps shape (x, y) to world (x, 0, -y): negate the input z.
    const sh = new THREE.Shape(shape.points.map(([x, z]) => new THREE.Vector2(x, -z)));
    geo = new THREE.ShapeGeometry(sh);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, y, 0);
    // Soft shore: rasterise the polygon into a blurred mask sampled in bbox space.
    const xs = shape.points.map((p) => p[0]), zs = shape.points.map((p) => p[1]);
    bbox = { x: Math.min(...xs), z: Math.min(...zs), w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs) };
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g2 = c.getContext('2d')!;
    g2.fillStyle = '#000'; g2.fillRect(0, 0, S, S);
    g2.filter = 'blur(7px)';
    g2.fillStyle = '#fff';
    g2.beginPath();
    shape.points.forEach(([px, pz], i) => {
      const u = ((px - bbox.x) / bbox.w) * S;
      const v = S - ((pz - bbox.z) / bbox.d) * S; // canvas y is down, texture v is up
      if (i === 0) g2.moveTo(u, v); else g2.lineTo(u, v);
    });
    g2.closePath(); g2.fill();
    mask = new THREE.CanvasTexture(c);
    scope.track(mask);
  } else {
    // Ribbon: strip along the point path, uv.x across for the soft shore edge.
    const pts = shape.points.map(([x, z]) => new THREE.Vector2(x, z));
    const pos: number[] = [], uvA: number[] = [], idx: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const q = pts[Math.min(i + 1, pts.length - 1)]!;
      const q0 = pts[Math.max(i - 1, 0)]!;
      const d = q.clone().sub(q0);
      const n = d.lengthSq() > 1e-6 ? new THREE.Vector2(-d.y, d.x).normalize() : new THREE.Vector2(1, 0);
      const w = shape.width / 2;
      pos.push(p.x + n.x * w, y, p.y + n.y * w, p.x - n.x * w, y, p.y - n.y * w);
      uvA.push(0, i / (pts.length - 1), 1, i / (pts.length - 1));
      if (i < pts.length - 1) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  scope.track(geo);
  if (!mask) {
    const wc = document.createElement('canvas');
    wc.width = wc.height = 1;
    mask = new THREE.CanvasTexture(wc);
    scope.track(mask);
  }
  const flow = o?.flow ?? [1, 0.3];
  const uniforms = {
    uTime: { value: 0 },
    uSky: { value: new THREE.Color(o?.sky ?? '#9fd4e8') },
    uDeep: { value: new THREE.Color(o?.deep ?? '#2e6b7a') },
    uFlow: { value: new THREE.Vector2(flow[0], flow[1]) },
    uSpeed: { value: o?.speed ?? 0.5 },
    uMask: { value: mask },
    uMin: { value: new THREE.Vector2(bbox.x, bbox.z) },
    uSize: { value: new THREE.Vector2(bbox.w, bbox.d) },
    // Linear-fog slots: the renderer refreshes these when material.fog is true.
    fogColor: { value: new THREE.Color('#ffffff') },
    fogNear: { value: 1 },
    fogFar: { value: 1000 },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv; varying vec3 vWp;
      #include <fog_pars_vertex>
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vWp;
      uniform vec3 uSky, uDeep; uniform vec2 uFlow, uMin, uSize; uniform float uTime, uSpeed;
      uniform sampler2D uMask;
      #include <fog_pars_fragment>
      void main(){
        vec2 f = uFlow * uTime * uSpeed;
        // One long swell plus faint fine chop: bands of sky reflection, not a tile grid.
        float w1 = sin((vWp.x + f.x) * 3.2 + (vWp.z + f.y) * 1.1 + uTime * 1.1);
        float w2 = sin((vWp.x - f.y) * 11.7 - (vWp.z + f.x) * 8.9 - uTime * 1.9);
        float slope = abs(w1 * 0.5 + w2 * 0.15);
        vec3 col = mix(uSky, uDeep, clamp(0.45 + slope * 0.35, 0.0, 1.0));
        col += vec3(1.0, 0.95, 0.85) * pow(max(0.0, w1 * w2), 6.0) * 0.1; // glints
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        ${shape.kind === 'poly' ? 'edge = texture2D(uMask, (vWp.xz - uMin) / uSize).r;' : ''}
        gl_FragColor = vec4(col, 0.88 * edge);
        #include <fog_fragment>
      }`,
  });
  scope.track(mat);
  const mesh = new THREE.Mesh(geo, mat);
  scope.add(mesh);
  scope.onUpdate((t) => { uniforms.uTime.value = t; });
  const tris = geo.index ? geo.index.count / 3 : geo.attributes.position!.count / 3;
  return {
    object: mesh, dispose: () => { scope.scene.remove(mesh); },
    stats: { calls: 1, tris: Math.round(tris) },
  };
}
