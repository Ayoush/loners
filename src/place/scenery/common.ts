import * as THREE from 'three';
import { WORLD_R, ARENA_R } from '../../shared/protocol.ts';
import { mulberry32, fbm3 } from '../../noise.ts';

export interface Blocker { x: number; z: number; r: number }
export interface StoryMarker { x: number; z: number; y: number; storyIndex: number }
export type UpdateFn = (t: number, dt: number, focus: THREE.Vector3) => void;

export const sstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Gentle rolling ground: exactly 0 inside the arena, small bumps outside. */
export function baseHeight(x: number, z: number, amp: number, seed: number): number {
  const r = Math.hypot(x, z);
  const m = sstep(ARENA_R + 1, ARENA_R + 12, r);
  return m * amp * (fbm3(x * 0.05 + seed, 0.7, z * 0.05, 3) * 2 - 1);
}

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function sandDetail(): THREE.CanvasTexture {
  return canvasTex(256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(7);
    for (let i = 0; i < 5200; i++) {
      const v = 215 + Math.floor(rnd() * 40);
      g.fillStyle = `rgb(${v},${Math.floor(v * 0.86)},${Math.floor(v * 0.66)})`;
      g.fillRect(rnd() * s, rnd() * s, 1.6, 1.6);
    }
    g.strokeStyle = 'rgba(150,105,55,0.35)'; g.lineWidth = 2;
    for (let y = 8; y < s; y += 18) {
      g.beginPath();
      for (let x = 0; x <= s; x += 8) g.lineTo(x, y + Math.sin(x * 0.11 + y) * 3.5);
      g.stroke();
    }
  });
}

export function grassDetail(): THREE.CanvasTexture {
  return canvasTex(256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(21);
    for (let i = 0; i < 2600; i++) {
      const v = 225 + Math.floor(rnd() * 30);
      g.fillStyle = `rgba(${Math.floor(v * 0.9)},${v},${Math.floor(v * 0.85)},0.7)`;
      const x = rnd() * s, y = rnd() * s;
      g.fillRect(x, y, 1.2, 2.4);
    }
  });
}

export function leafSprite(inner: string, edge: string, seed: number): THREE.CanvasTexture {
  // Near-white luminance detail: the final green comes from instance tint
  // (map and tint multiply, so a saturated map would render near-black).
  const lite = (c: string): string => {
    const n = parseInt(c.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (v: number): number => Math.round(150 + (v / 255) * 105);
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  };
  const t = canvasTex(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    const rnd = mulberry32(seed);
    for (let i = 0; i < 52; i++) {
      const x = s / 2 + (rnd() - 0.5) * s * 0.86;
      const y = s / 2 + (rnd() - 0.5) * s * 0.86;
      const r = 7 + rnd() * 13;
      g.fillStyle = rnd() < 0.45 ? lite(inner) : lite(edge);
      g.beginPath(); g.ellipse(x, y, r, r * 0.55, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(105,130,70,0.55)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function dotTex(): THREE.CanvasTexture {
  const t = canvasTex(64, (g, s) => {
    g.clearRect(0, 0, s, s);
    const gr = g.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function glowSprite(): THREE.CanvasTexture {
  const t = canvasTex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,220,150,1)');
    gr.addColorStop(0.35, 'rgba(255,180,110,0.55)');
    gr.addColorStop(1, 'rgba(255,160,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function mistSprite(): THREE.CanvasTexture {
  const t = canvasTex(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    const rnd = mulberry32(99);
    for (let i = 0; i < 26; i++) {
      const x = s / 2 + (rnd() - 0.5) * s * 0.7;
      const y = s / 2 + (rnd() - 0.5) * s * 0.4;
      const r = 14 + rnd() * 26;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.16)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function barkTex(): THREE.CanvasTexture {
  return canvasTex(128, (g, s) => {
    g.fillStyle = '#8a6a4d'; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(5);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(50,32,18,${0.25 + rnd() * 0.3})`;
      g.lineWidth = 1 + rnd() * 2.5;
      const x = rnd() * s;
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + 8, s * 0.3, x - 8, s * 0.6, x + 4, s); g.stroke();
    }
  });
}

export function thatchTex(): THREE.CanvasTexture {
  const t = canvasTex(128, (g, s) => {
    g.fillStyle = '#b98f4e'; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(11);
    for (let i = 0; i < 700; i++) {
      const y = rnd() * s;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(90,60,25,0.5)' : 'rgba(230,195,130,0.5)';
      g.lineWidth = 1;
      const x = rnd() * s;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 7 + rnd() * 6); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Khaki plaster with white mandana dots and border lines. */
export function mandanaTex(): THREE.CanvasTexture {
  const t = canvasTex(256, (g, s) => {
    g.fillStyle = '#c9a06a'; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(31);
    for (let i = 0; i < 900; i++) {
      const v = 190 + Math.floor(rnd() * 30);
      g.fillStyle = `rgb(${v},${Math.floor(v * 0.78)},${Math.floor(v * 0.55)})`;
      g.fillRect(rnd() * s, rnd() * s, 2, 2);
    }
    g.strokeStyle = 'rgba(250,244,230,0.9)'; g.lineWidth = 3;
    g.strokeRect(10, 10, s - 20, s - 20);
    g.strokeRect(22, 22, s - 44, s - 44);
    g.fillStyle = 'rgba(250,244,230,0.9)';
    for (let i = 0; i < 26; i++) {
      const x = 34 + rnd() * (s - 68), y = 34 + rnd() * (s - 68);
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        g.beginPath(); g.arc(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 2.6, 0, Math.PI * 2); g.fill();
      }
      g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }
  });
  return t;
}

export function weaveTex(): THREE.CanvasTexture {
  return canvasTex(128, (g, s) => {
    g.fillStyle = '#d9b06a'; g.fillRect(0, 0, s, s);
    g.lineWidth = 5;
    for (let i = 0; i < s; i += 16) {
      g.strokeStyle = i % 32 ? '#a4762f' : '#7a4f1d';
      g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
      g.strokeStyle = i % 32 ? '#c08c3e' : '#8f6224';
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke();
    }
  });
}

export function stripeTex(color: string): THREE.CanvasTexture {
  const t = canvasTex(64, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.fillStyle = color;
    for (let x = 4; x < s; x += 16) g.fillRect(x, 0, 5, s);
  });
  return t;
}

export class Kit {
  group = new THREE.Group();
  blockers: Blocker[] = [];
  stories: StoryMarker[] = [];
  sunOffset = new THREE.Vector3(30, 42, 18);
  key!: THREE.DirectionalLight;
  private updates: UpdateFn[] = [];
  private owned: { dispose(): void }[] = [];
  private leafMats: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  leafTexture: THREE.CanvasTexture | null = null;
  leafRough = 0.8;

  constructor(readonly scene: THREE.Scene, readonly renderer: THREE.WebGLRenderer) {
    scene.add(this.group);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
  }

  track<T extends { dispose(): void }>(d: T): T { this.owned.push(d); return d; }
  onUpdate(fn: UpdateFn): void { this.updates.push(fn); }
  block(x: number, z: number, r: number): void { this.blockers.push({ x, z, r }); }

  lights(keyColor: string, keyI: number, sunDir: THREE.Vector3, hemiSky: string, hemiGnd: string, hemiI: number): void {
    this.sunOffset.copy(sunDir);
    const key = new THREE.DirectionalLight(keyColor, keyI);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const f = 30;
    key.shadow.camera.left = -f; key.shadow.camera.right = f;
    key.shadow.camera.top = f; key.shadow.camera.bottom = -f;
    key.shadow.camera.near = 1; key.shadow.camera.far = 160;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    this.group.add(key); this.group.add(key.target);
    this.key = key;
    this.group.add(new THREE.HemisphereLight(hemiSky, hemiGnd, hemiI));
  }

  sky(top: string, horizon: string, below: string, sunDir: THREE.Vector3, sunColor: string, haze = 0.25): void {
    const mat = this.track(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(top) },
        hor: { value: new THREE.Color(horizon) },
        bel: { value: new THREE.Color(below) },
        sunDir: { value: sunDir.clone().normalize() },
        sunCol: { value: new THREE.Color(sunColor) },
        haze: { value: haze },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vDir; uniform vec3 top,hor,bel,sunCol,sunDir; uniform float haze;
        void main(){ vec3 d = normalize(vDir); float h = d.y;
          vec3 c = h >= 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor, bel, pow(-h, 0.6));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(s, 900.0) * 2.2 + pow(s, 10.0) * haze);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    const dome = new THREE.Mesh(this.track(new THREE.SphereGeometry(380, 24, 16)), mat);
    dome.frustumCulled = false;
    this.group.add(dome);
  }

  ground(
    height: (x: number, z: number) => number,
    color: (x: number, z: number, h: number) => [number, number, number],
    detail: THREE.Texture, detailScale: number, farColor: string,
  ): void {
    detail.repeat.set(detailScale, detailScale);
    const size = 124, segs = 116;
    const geo = this.track(new THREE.PlaneGeometry(size, size, segs, segs));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = height(x, z);
      pos.setY(i, h);
      const c = color(x, z, h);
      cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mat = this.track(new THREE.MeshStandardMaterial({ map: detail, vertexColors: true, roughness: 0.95, metalness: 0 }));
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    this.group.add(m);
    const far = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(380, 40)),
      this.track(new THREE.MeshBasicMaterial({ color: farColor })),
    );
    far.rotation.x = -Math.PI / 2; far.position.y = -4.5; // below the deepest carve (pits, canal, stream)
    this.group.add(far);
  }

  /** Subtle earthen boundary ring at the arena edge. */
  ring(ringColor: string, dashColor: string): void {
    const t = this.track(canvasTex(256, (g, s) => {
      g.clearRect(0, 0, s, s);
      g.fillStyle = ringColor; g.fillRect(0, 0, s, s);
      g.fillStyle = dashColor;
      for (let i = 0; i < 40; i++) g.fillRect((i * s) / 40 + 2, 6, s / 40 - 8, s - 12);
    }));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(24, 1);
    const geo = this.track(new THREE.RingGeometry(ARENA_R - 0.45, ARENA_R + 0.45, 96));
    const mat = this.track(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, transparent: true, opacity: 0.6 }));
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.03;
    m.receiveShadow = true;
    this.group.add(m);
  }

  /** Squashed-noise mound for dunes / hills / cliffs bases. */
  mound(x: number, z: number, sx: number, sy: number, sz: number, color: string, seed = 1, rough = 1): THREE.Mesh {
    const geo = this.track(new THREE.SphereGeometry(1, 20, 12));
    const p = geo.attributes.position as THREE.BufferAttribute;
    const rnd = mulberry32(seed * 7919 + 3);
    const jx = rnd() * 9, jz = rnd() * 9;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = 1 + (fbm3(vx * 1.5 + jx, vy * 1.5, vz * 1.5 + jz, 3) - 0.5) * 0.45;
      p.setXYZ(i, vx * n, vy * (vy < 0 ? 0.25 : n), vz * n);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, this.track(new THREE.MeshStandardMaterial({ color, roughness: rough })));
    m.position.set(x, -sy * 0.12, z);
    m.scale.set(sx, sy, sz);
    this.group.add(m);
    return m;
  }

  /** Curved trunk; returns top point. */
  trunk(x: number, z: number, h: number, r: number, lean: number, seed: number, mat?: THREE.Material): THREE.Vector3 {
    const rnd = mulberry32(seed);
    const a = rnd() * Math.PI * 2;
    const dx = Math.cos(a) * lean, dz = Math.sin(a) * lean;
    const cur = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, -0.2, z),
      new THREE.Vector3(x + dx * 0.4, h * 0.5, z + dz * 0.4),
      new THREE.Vector3(x + dx, h, z + dz),
    ]);
    const bark = mat ?? this.track(new THREE.MeshStandardMaterial({ map: barkTex(), roughness: 0.9 }));
    const m = new THREE.Mesh(this.track(new THREE.TubeGeometry(cur, 6, r, 7)), bark);
    m.castShadow = true; m.receiveShadow = true;
    this.group.add(m);
    return new THREE.Vector3(x + dx, h, z + dz);
  }

  /** Accumulate leaf cards; call growLeaves() once at the end (one draw call). */
  sowLeaves(center: THREE.Vector3, spread: THREE.Vector3, n: number, size: number, tint: THREE.Color, seed: number, flatTop = false): void {
    const rnd = mulberry32(seed);
    for (let i = 0; i < n; i++) {
      const px = center.x + (rnd() - 0.5) * 2 * spread.x;
      const py = center.y + (rnd() - 0.5) * 2 * spread.y * (flatTop ? 0.45 : 1);
      const pz = center.z + (rnd() - 0.5) * 2 * spread.z;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        (rnd() - 0.5) * 0.9, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9));
      const s = size * (0.75 + rnd() * 0.6);
      m.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(s, s, s));
      const c = tint.clone();
      c.offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.09);
      this.leafMats.push({ m, c });
    }
  }

  growLeaves(): void {
    if (!this.leafMats.length || !this.leafTexture) return;
    const geo = this.track(new THREE.PlaneGeometry(1, 1));
    const mat = this.track(new THREE.MeshStandardMaterial({
      map: this.leafTexture, alphaTest: 0.42, side: THREE.DoubleSide,
      roughness: this.leafRough, metalness: 0,
      emissive: '#2e3a1c', emissiveMap: this.leafTexture, emissiveIntensity: 0.5,
    }));
    const inst = new THREE.InstancedMesh(geo, mat, this.leafMats.length);
    this.leafMats.forEach((l, i) => { inst.setMatrixAt(i, l.m); inst.setColorAt(i, l.c); });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
    this.leafMats = [];
  }

  instanced(geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], colors?: THREE.Color[]): THREE.InstancedMesh {
    const inst = new THREE.InstancedMesh(this.track(geo), this.track(mat), mats.length);
    mats.forEach((m, i) => {
      inst.setMatrixAt(i, m);
      if (colors) inst.setColorAt(i, colors[i % colors.length]!);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
    return inst;
  }

  add(mesh: THREE.Object3D): void { this.group.add(mesh); }

  std(color: string, rough = 0.75, extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
    return this.track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }));
  }

  box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh {
    const m = new THREE.Mesh(this.track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  /** Carved wooden signpost + floating glowing paper lantern. stories.push with y ~ marker height. */
  signpost(x: number, z: number, storyIndex: number, groundY = 0): void {
    const wood = this.std('#6b4423', 0.7);
    const dark = this.std('#4a2d15', 0.75);
    const post = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.09, 0.12, 1.9, 8)), wood);
    post.position.set(x, groundY + 0.95, z);
    post.castShadow = true;
    this.group.add(post);
    const cap = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.2, 0.25, 8)), dark);
    cap.position.set(x, groundY + 2.0, z);
    this.group.add(cap);
    const board = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.85, 0.5, 0.07)), wood);
    board.position.set(x, groundY + 1.45, z);
    board.rotation.y = Math.atan2(-x, -z);
    board.castShadow = true;
    this.group.add(board);
    for (let i = -1; i <= 1; i++) {
      const notch = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.12, 0.2, 0.075)), dark);
      notch.position.set(x + Math.cos(board.rotation.y) * i * 0.26, groundY + 1.45, z - Math.sin(board.rotation.y) * i * 0.26);
      notch.rotation.y = board.rotation.y;
      this.group.add(notch);
    }
    const lampMat = this.track(new THREE.MeshStandardMaterial({
      color: '#ffd9a0', emissive: '#ff9c46', emissiveIntensity: 1.6, roughness: 0.6,
    }));
    const lamp = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.22, 12, 10)), lampMat);
    lamp.scale.y = 0.8;
    lamp.position.set(x + 0.55, groundY + 2.5, z + 0.2);
    this.group.add(lamp);
    const glow = new THREE.Sprite(this.track(new THREE.SpriteMaterial({
      map: glowSprite(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.85,
    })));
    glow.scale.set(1.6, 1.6, 1);
    glow.position.copy(lamp.position);
    this.group.add(glow);
    const bx = lamp.position.x, by = lamp.position.y, bz = lamp.position.z;
    this.onUpdate((t) => {
      lamp.position.set(bx + Math.sin(t * 0.9 + storyIndex) * 0.08, by + Math.sin(t * 1.3 + storyIndex * 2) * 0.12, bz + Math.cos(t * 0.7) * 0.08);
      glow.position.copy(lamp.position);
      lampMat.emissiveIntensity = 1.5 + Math.sin(t * 2.2 + storyIndex * 1.7) * 0.25;
    });
    this.stories.push({ x, z, y: groundY + 1.4, storyIndex });
  }

  tick(t: number, dt: number, focus: THREE.Vector3): void {
    for (const u of this.updates) u(t, dt, focus);
    if (this.key) {
      this.key.position.copy(focus).add(this.sunOffset);
      this.key.target.position.copy(focus);
      this.key.target.updateMatrixWorld();
    }
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      const inst = o as unknown as THREE.InstancedMesh;
      if (inst.isInstancedMesh) inst.dispose();
    });
    for (const d of this.owned) d.dispose();
    this.owned = [];
    this.updates = [];
    this.leafMats = [];
  }
}

export function shadowed<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      const m = c as THREE.Mesh;
      if (!(m.material as THREE.Material).transparent) { m.castShadow = true; m.receiveShadow = true; }
    }
  });
  return o;
}

/** Distance-safe spot outside arena with clearance from other blockers. */
export function clearOf(list: Blocker[], x: number, z: number, need: number): boolean {
  if (Math.hypot(x, z) < ARENA_R + need) return false;
  return list.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + need);
}

export { WORLD_R, ARENA_R };
