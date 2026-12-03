// Path-relative scatter props: explicit world spots (the kit scatterers
// spread around the origin, which does not fit a 1 km road). One InstancedMesh
// per builder per chunk, clay materials throughout.
import * as THREE from 'three';
import { KitScope } from '../place/scenery/kit/scope.ts';
import { water } from '../place/scenery/kit/water.ts';

export interface Spot { x: number; y: number; z: number; s: number; ry: number }

function clayMat(color: string, extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
}

/** Rounded shrubs, per-instance tint between two colours. One draw call. */
export function bushes(
  scope: KitScope, spots: Spot[], o?: { tint?: [string, string]; size?: number },
): void {
  if (spots.length === 0) return;
  const geo = new THREE.IcosahedronGeometry(0.55, 1);
  geo.scale(1, 0.72, 1);
  scope.track(geo);
  const mat = clayMat('#ffffff');
  scope.track(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c0 = new THREE.Color(o?.tint?.[0] ?? '#2f6b33');
  const c1 = new THREE.Color(o?.tint?.[1] ?? '#69a84f');
  const c = new THREE.Color();
  const size = o?.size ?? 1;
  spots.forEach((sp, i) => {
    e.set(0, sp.ry, 0);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(sp.x, sp.y + 0.28 * size * sp.s, sp.z),
      q, new THREE.Vector3(size * sp.s, size * sp.s, size * sp.s),
    );
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(c0).lerp(c1, (i * 0.618) % 1));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scope.add(mesh);
}

/** Crossed-quad grass tufts with a root-to-tip gradient baked in the shader. */
export function tufts(
  scope: KitScope, spots: Spot[], o?: { colors?: [string, string]; height?: number },
): void {
  if (spots.length === 0) return;
  const h = o?.height ?? 0.5;
  const blade = new THREE.PlaneGeometry(0.5, h);
  blade.translate(0, h / 2, 0);
  const g2 = blade.clone().rotateY(Math.PI / 2);
  const geo = mergePair(blade, g2);
  scope.track(geo);
  const mat = clayMat('#ffffff', { side: THREE.DoubleSide, roughness: 0.9 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = `varying float vH;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n vH = uv.y;`,
    );
    sh.fragmentShader = `varying float vH;\n` + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>\n diffuseColor.rgb *= mix(0.55, 1.25, vH);`,
    );
  };
  mat.customProgramCacheKey = () => 'journey-tuft';
  scope.track(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c0 = new THREE.Color(o?.colors?.[0] ?? '#3d7a3a');
  const c1 = new THREE.Color(o?.colors?.[1] ?? '#a6d95a');
  const c = new THREE.Color();
  spots.forEach((sp, i) => {
    e.set(0, sp.ry, 0);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(sp.x, sp.y - 0.02, sp.z),
      q, new THREE.Vector3(sp.s, sp.s * (0.8 + (i % 5) * 0.1), sp.s),
    );
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(c0).lerp(c1, (i * 0.382) % 1));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scope.add(mesh);
}

function mergePair(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const na = a.toNonIndexed(), nb = b.toNonIndexed();
  const pos = new Float32Array([...(na.attributes.position!.array as Float32Array), ...(nb.attributes.position!.array as Float32Array)]);
  const nor = new Float32Array([...(na.attributes.normal!.array as Float32Array), ...(nb.attributes.normal!.array as Float32Array)]);
  const uv = new Float32Array([...(na.attributes.uv!.array as Float32Array), ...(nb.attributes.uv!.array as Float32Array)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  na.dispose(); nb.dispose(); a.dispose(); b.dispose();
  return g;
}

/** Grey stones, half-buried. One draw call. */
export function stones(scope: KitScope, spots: Spot[], tint = '#8a6a55'): void {
  if (spots.length === 0) return;
  const geo = new THREE.DodecahedronGeometry(0.4, 0);
  scope.track(geo);
  const mat = clayMat(tint);
  scope.track(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  spots.forEach((sp, i) => {
    e.set(sp.ry, sp.ry * 1.3, 0);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(sp.x, sp.y + 0.05 * sp.s, sp.z),
      q, new THREE.Vector3(sp.s, sp.s * 0.7, sp.s),
    );
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  scope.add(mesh);
}

/** A winding stream ribbon following the road at a lateral offset. */
export function stream(
  scope: KitScope, pts: [number, number][], width: number, y: number,
): void {
  if (pts.length < 2) return;
  water(scope, { kind: 'ribbon', points: pts, width, y }, { deep: '#2f7d8a', sky: '#bfe4ea' });
}

/** Tiny clay hut: rounded mud walls, thick thatch roof with a rim, framed door and window. */
export function hut(
  scope: KitScope, x: number, y: number, z: number, ry: number, o?: { wall?: string; roof?: string },
): void {
  const g = new THREE.Group();
  const wallMat = clayMat(o?.wall ?? '#d9b382');
  const trimMat = clayMat('#8a6a4a');
  // Rounded walls: a soft-shouldered cylinder reads as hand-shaped clay.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 2, 12), wallMat);
  wall.position.y = 1;
  wall.castShadow = true; wall.receiveShadow = true;
  // Plinth lifts the hut off the ground; roof slab gives the thatch thickness.
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.9, 0.3, 12), trimMat);
  plinth.position.y = 0.15;
  plinth.receiveShadow = true;
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.1, 0.28, 4), clayMat('#6e4f30'));
  slab.position.y = 2.1;
  slab.rotation.y = Math.PI / 4;
  slab.castShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.5, 4), clayMat(o?.roof ?? '#8a6a3a'));
  roof.position.y = 2.95;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), trimMat);
  knob.position.y = 3.75;
  // Door with a frame, a step, and a warm dark inset; window with frame + bars.
  const doorF = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.6, 0.12), trimMat);
  doorF.position.set(0, 0.95, 1.52);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.38), clayMat('#3d2b1c'));
  door.position.set(0, 0.92, 1.59);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.18, 10), trimMat);
  step.position.set(0, 0.09, 1.95);
  const winF = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.12), clayMat('#f3ead8'));
  winF.position.set(0.95, 1.35, 1.18);
  winF.rotation.y = 0.65;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), clayMat('#5a7a8a'));
  win.position.set(0.95 + Math.sin(0.65) * 0.07, 1.35, 1.18 + Math.cos(0.65) * 0.07);
  win.rotation.y = 0.65;
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 0.03), trimMat);
  barV.position.copy(win.position);
  barV.rotation.y = 0.65;
  g.add(wall, plinth, slab, roof, knob, doorF, door, step, winF, win, barV);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  scope.add(g);
}

/** Milestones: small whitewashed posts with a marigold cap, edging the road. */
export function milestones(scope: KitScope, spots: Spot[]): void {
  if (spots.length === 0) return;
  const post = new THREE.CylinderGeometry(0.09, 0.12, 0.7, 7);
  post.translate(0, 0.35, 0);
  scope.track(post);
  const cap = new THREE.SphereGeometry(0.11, 8, 6);
  cap.translate(0, 0.74, 0);
  scope.track(cap);
  const postMat = clayMat('#f3ead8');
  const capMat = clayMat('#e08a2e');
  scope.track(postMat); scope.track(capMat);
  const pm = new THREE.InstancedMesh(post, postMat, spots.length);
  const cm = new THREE.InstancedMesh(cap, capMat, spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((sp, i) => {
    m.makeTranslation(sp.x, sp.y, sp.z);
    pm.setMatrixAt(i, m);
    cm.setMatrixAt(i, m);
  });
  pm.instanceMatrix.needsUpdate = true;
  cm.instanceMatrix.needsUpdate = true;
  pm.castShadow = true;
  scope.add(pm); scope.add(cm);
}

/** Stone footbridge over the stream where it crosses the road. */
export function bridge(scope: KitScope, x: number, y: number, z: number, yaw: number): void {
  const g = new THREE.Group();
  const stone = clayMat('#9a8f7e');
  const dark = clayMat('#6e6558');
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 7.5), stone);
  deck.position.y = 0.55;
  deck.castShadow = true; deck.receiveShadow = true;
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4.6, 12, 1, false, 0, Math.PI), dark);
  arch.rotation.set(0, 0, Math.PI / 2);
  arch.rotation.y = Math.PI / 2;
  arch.position.y = 0.4;
  arch.scale.set(1, 0.55, 1);
  g.add(deck, arch);
  for (const sx of [-2.0, 2.0]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.8, 7.5), stone);
    wall.position.set(sx, 1.1, 0);
    wall.castShadow = true;
    g.add(wall);
    for (const k of [-3, 3]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), clayMat('#c98f4f'));
      knob.position.set(sx, 1.65, k);
      g.add(knob);
    }
  }
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scope.add(g);
}

/** Village well: stone ring, posts, little roof, crossbar with rope. */
export function well(scope: KitScope, x: number, y: number, z: number): void {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 12, 1, true), clayMat('#9a8570'));
  ring.position.y = 0.45;
  ring.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.14, 8, 14), clayMat('#7a6a58'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.92;
  const dark = new THREE.Mesh(new THREE.CircleGeometry(1.05, 12), clayMat('#2c3a3a'));
  dark.rotation.x = -Math.PI / 2;
  dark.position.y = 0.35;
  g.add(ring, rim, dark);
  for (const sx of [-1.0, 1.0]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 7), clayMat('#6b4a30'));
    post.position.set(sx, 1.6, 0);
    post.castShadow = true;
    g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.0, 4), clayMat('#8a5a3a'));
  roof.position.y = 3.1;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);
  g.position.set(x, y, z);
  scope.add(g);
}

/** Temple-ruin clearing: broken sandstone columns, one fallen, one lintel. */
export function ruin(scope: KitScope, x: number, y: number, z: number, yaw: number): void {
  const g = new THREE.Group();
  const sand = clayMat('#c99a5e');
  const sandD = clayMat('#a87a48');
  const hs = [3.2, 2.2, 3.4, 1.4];
  hs.forEach((h, i) => {
    const cx = (i % 2) * 3.2 - 1.6, cz = Math.floor(i / 2) * 3.2 - 1.6;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, h, 9), i % 2 ? sandD : sand);
    col.position.set(cx, h / 2, cz);
    col.castShadow = true; col.receiveShadow = true;
    g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.2), sandD);
    cap.position.set(cx, h + 0.15, cz);
    g.add(cap);
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.55, 1.0), sand);
  lintel.position.set(0, 3.85, -1.6);
  lintel.castShadow = true;
  g.add(lintel);
  const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.6, 9), sandD);
  fallen.rotation.set(Math.PI / 2, 0, 0.4);
  fallen.position.set(2.6, 0.45, 1.8);
  fallen.castShadow = true;
  g.add(fallen);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scope.add(g);
}

/** Flowering shrubs: orange/red blossom dots on green mounds. One draw call. */
export function flowers(scope: KitScope, spots: Spot[], o?: { colors?: [string, string] }): void {
  if (spots.length === 0) return;
  const geo = new THREE.IcosahedronGeometry(0.16, 0);
  scope.track(geo);
  const mat = clayMat('#ffffff');
  scope.track(mat);
  const per = 7;
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length * per);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c0 = new THREE.Color(o?.colors?.[0] ?? '#e8642e');
  const c1 = new THREE.Color(o?.colors?.[1] ?? '#c22f4a');
  const c = new THREE.Color();
  let k = 0;
  spots.forEach((sp, i) => {
    for (let j = 0; j < per; j++) {
      const a = (j / per) * Math.PI * 2 + i;
      const rr = 0.45 * sp.s;
      e.set(0, a, 0);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3(sp.x + Math.cos(a) * rr, sp.y + (0.35 + (j % 3) * 0.22) * sp.s, sp.z + Math.sin(a) * rr),
        q, new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + ((i + j) % 4) * 0.25),
      );
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, c.copy(c0).lerp(c1, ((i * 7 + j * 3) % 5) / 4));
      k++;
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scope.add(mesh);
}

/** Hanging vines: thin green strands under near-road canopy. One draw call. */
export function vines(scope: KitScope, spots: Spot[]): void {
  if (spots.length === 0) return;
  const geo = new THREE.PlaneGeometry(0.22, 2.6, 1, 3);
  geo.translate(0, -1.3, 0);
  {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const f = 1 + (p.getY(i) + 2.6) / 2.6; // sway offset grows from the hang point
      p.setX(i, p.getX(i) + Math.sin(f * 2.2) * 0.18);
    }
    geo.computeVertexNormals();
  }
  scope.track(geo);
  const mat = clayMat('#3f7a3a', { side: THREE.DoubleSide, roughness: 0.9 });
  scope.track(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c = new THREE.Color();
  const c0 = new THREE.Color('#2f6b33'), c1 = new THREE.Color('#6cab55');
  spots.forEach((sp, i) => {
    e.set(0, sp.ry, 0);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(sp.x, sp.y, sp.z),
      q, new THREE.Vector3(sp.s, sp.s * (0.7 + (i % 5) * 0.15), sp.s),
    );
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(c0).lerp(c1, (i % 7) / 6));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scope.add(mesh);
}

/** Mossy boulders: grey-green rocks half-buried off the road. */
export function mossRocks(scope: KitScope, spots: Spot[]): void {
  if (spots.length === 0) return;
  const geo = new THREE.DodecahedronGeometry(0.7, 0);
  scope.track(geo);
  const mat = clayMat('#ffffff', { roughness: 0.95 });
  scope.track(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c = new THREE.Color();
  const c0 = new THREE.Color('#7a7f6a'), c1 = new THREE.Color('#4d7a44');
  spots.forEach((sp, i) => {
    e.set(sp.ry, sp.ry * 1.7, 0);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(sp.x, sp.y + 0.1 * sp.s, sp.z),
      q, new THREE.Vector3(sp.s, sp.s * 0.62, sp.s),
    );
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(c0).lerp(c1, (i % 5) / 4));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true; mesh.receiveShadow = true;
  scope.add(mesh);
}

/** Golden light shafts slanting with the sun through canopy gaps. */
export function lightShafts(scope: KitScope, spots: Spot[]): void {
  if (spots.length === 0) return;
  const geo = new THREE.PlaneGeometry(2.2, 9);
  geo.translate(0, -4.5, 0);
  scope.track(geo);
  const mat = new THREE.MeshBasicMaterial({
    color: '#ffdf9e', transparent: true, opacity: 0.07,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    fog: false,
  });
  scope.track(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  spots.forEach((sp, i) => {
    e.set(0.28, sp.ry, 0.12);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(sp.x, sp.y + 8, sp.z), q, new THREE.Vector3(1, 1, 1));
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  scope.add(mesh);
}

/** Painted wooden signpost: post + clay board with a canvas-painted label. */
export function signpost(
  scope: KitScope, x: number, y: number, z: number, yaw: number,
  o: { title: string; sub?: string; pict?: string; w?: number },
): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(
    scope.track(new THREE.CylinderGeometry(0.09, 0.12, 2.6, 7)),
    scope.track(clayMat('#6b4a30')),
  );
  post.position.y = 1.3;
  post.castShadow = true;
  const w = o.w ?? 2.6;
  // Solid clay board with the painted paper face toward the walker.
  const boardW = new THREE.Mesh(
    scope.track(new THREE.BoxGeometry(w, 0.85, 0.08)),
    scope.track(clayMat('#fbf4e4')),
  );
  boardW.position.set(0, 2.35, 0);
  boardW.castShadow = true;
  const face = new THREE.Mesh(
    scope.track(new THREE.PlaneGeometry(w - 0.1, 0.75)),
    scope.track(new THREE.MeshStandardMaterial({
      map: scope.track(signTexture(o.title, o.sub, o.pict)),
      roughness: 0.85,
    })),
  );
  // The paper face floats clear of the post shaft so the post never inks
  // over the middle of the painted title.
  face.position.set(0, 2.35, 0.14);
  g.add(post, boardW, face);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scope.add(g);
  return g;
}

function signTexture(title: string, sub: string | undefined, pict: string | undefined): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 136;
  const g2 = c.getContext('2d')!;
  g2.fillStyle = '#fbf4e4';
  g2.fillRect(0, 0, 512, 136);
  g2.strokeStyle = 'rgba(23,33,43,0.85)';
  g2.lineWidth = 6;
  g2.strokeRect(8, 8, 496, 120);
  let tx = 256;
  if (pict) {
    tx = 288;
    drawPict(g2, pict, 84, 68);
  }
  g2.fillStyle = '#17212b';
  g2.textAlign = 'center';
  g2.textBaseline = 'middle';
  const t = title.length > 22 ? title.slice(0, 22) : title;
  g2.font = `700 ${sub ? 44 : 52}px "Baloo 2", "Mukta", sans-serif`;
  g2.fillText(t, tx, sub ? 48 : 68);
  if (sub) {
    g2.font = '600 34px "Mukta", sans-serif';
    g2.fillStyle = '#23395d';
    g2.fillText(sub.length > 26 ? sub.slice(0, 26) : sub, tx, 100);
  }
  const t2 = new THREE.CanvasTexture(c);
  t2.colorSpace = THREE.SRGBColorSpace;
  t2.anisotropy = 4;
  return t2;
}

/** Tiny game pictograms painted on fork signs (one per place game). */
function drawPict(g: CanvasRenderingContext2D, game: string, cx: number, cy: number): void {
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = '#c8443a';
  g.fillStyle = '#c8443a';
  g.lineWidth = 7;
  g.lineCap = 'round';
  if (game === 'pittu' || game === 'lagori') {
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(0, 26 - i * 24, 34 - i * 7, 13, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (game === 'ludo') {
    g.strokeRect(-26, -26, 52, 52);
    for (const [dx, dy] of [[-12, -12], [12, -12], [0, 0], [-12, 12], [12, 12]]) {
      g.beginPath(); g.arc(dx, dy, 6, 0, Math.PI * 2); g.fill();
    }
  } else if (game === 'snakes') {
    g.beginPath();
    for (let x = -30; x <= 30; x += 4) g.lineTo(x, Math.sin(x / 9) * 22);
    g.stroke();
  } else if (game === 'pakdam') {
    g.beginPath(); g.arc(0, -8, 14, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(0, 8); g.lineTo(0, 30); g.stroke();
  } else if (game === 'vish') {
    g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(24, 8, 0, 28);
    g.quadraticCurveTo(-24, 8, 0, -30); g.fill();
  } else {
    g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

/**
 * Every staged scene sits IN the landscape: a mottled clay disc under the
 * set, a worn path stub joining the road (+Z), and a ring of grass, flowers
 * and stones around the action. No KitScope needed (scene roots are plain
 * groups); returns a dispose function. About 5 draw calls, ~1.5k tris.
 */
export function dressClearing(
  root: THREE.Group, rng: () => number, r: number,
  o: { ground: [string, string]; road: string },
): () => void {
  const g = new THREE.Group();
  const c0 = new THREE.Color(o.ground[0]), c1 = new THREE.Color(o.ground[1]);
  const cc = new THREE.Color();
  // Mottled clay disc: tonal patches so the ground is never one flat colour.
  const disc = discGeo(r + 7);
  {
    const p = disc.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const v = 0.5 + 0.5 * Math.sin(x * 0.55 + z * 0.31) * Math.sin(x * 0.17 - z * 0.43 + 1.3);
      cc.copy(c0).lerp(c1, THREE.MathUtils.clamp(v, 0, 1));
      const shade = 1.06 + 0.26 * (0.5 + 0.5 * Math.sin(x * 1.7 - z * 1.1));
      col[i * 3] = cc.r * shade; col[i * 3 + 1] = cc.g * shade; col[i * 3 + 2] = cc.b * shade;
    }
    disc.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const discMesh = new THREE.Mesh(
    disc,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1 }),
  );
  discMesh.position.y = 0.02;
  discMesh.receiveShadow = true;
  g.add(discMesh);
  // Worn path stub from the set to the road: a soft-edged ribbon, never a bar.
  const pathTex = softPathTexture(o.road);
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, r + 9),
    new THREE.MeshStandardMaterial({
      map: pathTex, transparent: true, roughness: 1, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: 2, depthWrite: false,
    }),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.045, (r + 9) / 2 - 1);
  path.receiveShadow = true;
  g.add(path);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number, tint: THREE.Color): void => {
    e.set(0, rng() * Math.PI * 2, 0);
    q.setFromEuler(e);
    m4.compose(v.set(x, y, z), q, sc.set(s, s, s));
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, tint);
  };
  // Grass ring: blades avoid the centre stage and the path.
  const grassSpots: [number, number][] = [];
  for (let i = 0; i < 90 && grassSpots.length < 64; i++) {
    const a = rng() * Math.PI * 2, rr = r * (0.55 + rng() * 0.75);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.abs(x) < 1.8 && z > -1) continue;
    grassSpots.push([x, z]);
  }
  const grass = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.09, 0.55, 5),
    new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }),
    Math.max(1, grassSpots.length),
  );
  const g0c = new THREE.Color('#3d7a3a'), g1c = new THREE.Color('#a6d95a');
  grassSpots.forEach(([x, z], i) => put(grass, i, x, 0.24, z, 0.7 + rng() * 0.9, cc.copy(g0c).lerp(g1c, rng())));
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  g.add(grass);
  // Flower dots on the outer ring.
  const flSpots: [number, number][] = [];
  for (let i = 0; i < 40 && flSpots.length < 22; i++) {
    const a = rng() * Math.PI * 2, rr = r * (0.7 + rng() * 0.7);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.abs(x) < 2 && z > -1) continue;
    flSpots.push([x, z]);
  }
  const fl = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.14, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }),
    Math.max(1, flSpots.length),
  );
  const f0 = new THREE.Color('#e8642e'), f1 = new THREE.Color('#e8b73a');
  flSpots.forEach(([x, z], i) => put(fl, i, x, 0.32 + rng() * 0.15, z, 0.7 + rng() * 0.8, cc.copy(f0).lerp(f1, rng())));
  fl.instanceMatrix.needsUpdate = true;
  if (fl.instanceColor) fl.instanceColor.needsUpdate = true;
  fl.castShadow = true;
  g.add(fl);
  // Half-buried stones.
  const st = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({ color: '#8a7a66', roughness: 0.95, metalness: 0 }),
    6,
  );
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2, rr = r * (0.8 + rng() * 0.5);
    e.set(rng() * 3, rng() * 3, 0);
    q.setFromEuler(e);
    const s = 0.5 + rng() * 0.9;
    m4.compose(v.set(Math.cos(a) * rr, 0.05, Math.sin(a) * rr), q, sc.set(s, s * 0.6, s));
    st.setMatrixAt(i, m4);
  }
  st.instanceMatrix.needsUpdate = true;
  st.castShadow = true; st.receiveShadow = true;
  g.add(st);
  root.add(g);
  return () => {
    root.remove(g);
    pathTex.dispose();
    g.traverse((oo) => {
      const m = oo as THREE.Mesh;
      if (m.isMesh) {
        (m.geometry as THREE.BufferGeometry)?.dispose?.();
        const mt = m.material as THREE.Material | THREE.Material[];
        (Array.isArray(mt) ? mt : [mt]).forEach((x) => x?.dispose?.());
      }
    });
  };
}

/**
 * Tessellated clay disc (a flat radial grid, not a fan): interior vertices so
 * vertex-colour mottling actually shows. Replaces CircleGeometry for ground.
 */
export function discGeo(r: number, rings = 10, sectors = 48): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const rr = (i / rings) * r;
    for (let j = 0; j <= sectors; j++) {
      const a = (j / sectors) * Math.PI * 2;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      pos.push(x, 0, z);
      uv.push(0.5 + x / (2 * r), 0.5 + z / (2 * r));
    }
  }
  const W = sectors + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sectors; j++) {
      const a = i * W + j, b = a + 1, c = a + W, d = a + W + 1;
      idx.push(a, b, c, b, d, c); // wound to face up
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // The hub ring is degenerate (all verts at the centre): pin its normals up.
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    if (n.getX(i) * n.getX(i) + n.getY(i) * n.getY(i) + n.getZ(i) * n.getZ(i) < 1e-6) {
      n.setXYZ(i, 0, 1, 0);
    }
  }
  return g;
}

/**
 * Tonal shade attribute for a ground disc: multiplies any clay colour with
 * soft mottling so flat discs read as hand-worked clay. Colour-agnostic, so
 * cached geometries stay shared across colours; pair with a material that has
 * vertexColors enabled (colour multiplies the shade).
 */
export function shadeDisc(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position as THREE.BufferAttribute;
  if (!p || geo.attributes.color) return;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const v = 0.5 + 0.5 * Math.sin(x * 0.5 + z * 0.27) * Math.sin(x * 0.16 - z * 0.41 + 1.3);
    // Same tonal range as the corridor ribbon: discs sit IN the ground, not on it.
    const shade = 1.0 + v * 0.26 + 0.05 * Math.sin(x * 1.9 - z * 1.3);
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/** Soft-edged path ribbon: warm core fading to transparent, with wheel ruts. */
function softPathTexture(road: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g2 = c.getContext('2d')!;
  const img = g2.createImageData(64, 256);
  // Raw sRGB bytes (a THREE.Color would hand back linear values here).
  const n = parseInt(road.replace('#', ''), 16);
  const br = (n >> 16) & 255, bg = (n >> 8) & 255, bb = n & 255;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 64; x++) {
      const u = Math.abs(x / 63 - 0.5) * 2; // 0 centre, 1 edge
      const rut = (u > 0.28 && u < 0.52) ? 0.88 : 1.0;
      const a = THREE.MathUtils.clamp(1 - u * 1.25, 0, 1);
      const i = (y * 64 + x) * 4;
      img.data[i] = br * rut;
      img.data[i + 1] = bg * rut;
      img.data[i + 2] = bb * rut;
      img.data[i + 3] = a * 255;
    }
  }
  g2.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Fence-line posts with a sagging rope: reads as a soft natural fence. */
export function fenceLine(scope: KitScope, pts: [number, number, number][]): void {
  if (pts.length < 2) return;
  const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6);
  scope.track(postGeo);
  const postMat = clayMat('#6b4a30');
  scope.track(postMat);
  const posts = new THREE.InstancedMesh(postGeo, postMat, pts.length);
  const m = new THREE.Matrix4();
  pts.forEach((p, i) => {
    m.makeTranslation(p[0], p[1] + 0.55, p[2]);
    posts.setMatrixAt(i, m);
  });
  posts.instanceMatrix.needsUpdate = true;
  scope.add(posts);
  const linePts = pts.map((p) => new THREE.Vector3(p[0], p[1] + 1.0, p[2]));
  const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  scope.track(lineGeo);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#e8d9b0' }));
  scope.add(line);
}
