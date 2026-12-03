// Lovely rounded clay animals for the Israel kit. Each critter is a handful
// of merged meshes (1 body + 1 head + 1-2 leg pairs / wings) with a walk
// cycle, so a family of three costs ~10 draw calls.
import * as THREE from 'three';
import { M4, bake, type Part } from './il-clay.ts';

export interface Critter {
  g: THREE.Group;
  tick(t: number, dt: number): void;
  dispose(): void;
}

const DARK = '#2b2620';

function legGeo(len: number, r: number, spread: number): THREE.BufferGeometry {
  // One merged front-or-back pair, pivoting at the top (origin).
  const parts: Part[] = [];
  for (const sx of [-1, 1]) {
    const c = new THREE.CylinderGeometry(r * 0.8, r, len, 7);
    c.translate(sx * spread, -len / 2, 0);
    parts.push({ g: c, c: '#6e5a44', m: M4(0, 0, 0) });
  }
  return bake(parts);
}

function eyes(g: Part[], x: number, y: number, z: number, r: number): void {
  for (const sx of [-1, 1]) {
    g.push({ g: new THREE.SphereGeometry(r, 8, 6), c: DARK, m: M4(sx * x, y, z) });
  }
}

// ---------- ibex: scimitar horns, beard, climbing legs ----------

export function makeIbex(o: { kid?: boolean; coat?: string } = {}): Critter {
  const kid = o.kid ?? false;
  const coat = o.coat ?? '#93805e';
  const geos: THREE.BufferGeometry[] = [];
  const g = new THREE.Group();

  const bodyGeo = bake([
    { g: new THREE.SphereGeometry(0.5, 14, 10), c: coat, m: M4(0, 0.78, 0, { s: 1, sy: 0.82, sz: 1.25 }) },
    { g: new THREE.SphereGeometry(0.34, 10, 8), c: '#d8c8a8', m: M4(0, 0.6, 0.08, { s: 1, sy: 0.7, sz: 1.1 }) },
    { g: new THREE.ConeGeometry(0.09, 0.3, 7), c: '#4a3a2a', m: M4(0, 0.72, -0.62, { rx: -1.9 }) },
    { g: new THREE.ConeGeometry(0.1, 0.22, 7), c: '#4a3a2a', m: M4(0, 0.62, 0.5, { rx: 2.6 }) },
  ]);
  geos.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  bodyMesh.castShadow = true;
  g.add(bodyMesh);

  // Head with long back-swept horns (torus arcs) — kid gets nubs.
  const headParts: Part[] = [
    { g: new THREE.SphereGeometry(0.24, 12, 10), c: coat, m: M4(0, 0, 0) },
    { g: new THREE.BoxGeometry(0.2, 0.18, 0.3), c: '#d8c8a8', m: M4(0, -0.08, 0.28) },
    { g: new THREE.SphereGeometry(0.045, 6, 5), c: '#3a2c20', m: M4(0, -0.1, 0.44) },
    { g: new THREE.ConeGeometry(0.07, 0.24, 7), c: '#6e5a44', m: M4(0, -0.28, 0.3, { rx: 2.8 }) },
  ];
  eyes(headParts, 0.1, 0.08, 0.17, 0.035);
  if (kid) {
    for (const sx of [-1, 1]) {
      headParts.push({ g: new THREE.ConeGeometry(0.05, 0.14, 6), c: '#4a3a2a', m: M4(sx * 0.1, 0.26, -0.05) });
    }
  } else {
    for (const sx of [-1, 1]) {
      headParts.push({
        g: new THREE.TorusGeometry(0.3, 0.055, 8, 14, 4.0),
        c: '#4a3a2a',
        m: M4(sx * 0.12, 0.22, -0.08, { ry: sx * 0.5, rz: sx * -0.4, rx: -0.5 }),
      });
    }
  }
  const headGeo = bake(headParts);
  geos.push(headGeo);
  const head = new THREE.Mesh(headGeo, bodyMesh.material as THREE.Material);
  head.castShadow = true;
  const headG = new THREE.Group();
  headG.position.set(0, kid ? 0.95 : 1.15, 0.55);
  headG.add(head);
  g.add(headG);

  const mkPair = (z: number): THREE.Group => {
    const geo = legGeo(kid ? 0.5 : 0.72, kid ? 0.07 : 0.09, 0.16);
    geos.push(geo);
    const mesh = new THREE.Mesh(geo, bodyMesh.material as THREE.Material);
    mesh.castShadow = true;
    const pivot = new THREE.Group();
    pivot.position.set(0, kid ? 0.5 : 0.72, z);
    pivot.add(mesh);
    g.add(pivot);
    return pivot;
  };
  const legF = mkPair(0.32);
  const legB = mkPair(-0.32);
  if (kid) g.scale.setScalar(0.62);

  return {
    g,
    tick(t: number, _dt: number) {
      const w = t * 5.2;
      legF.rotation.x = Math.sin(w) * 0.55;
      legB.rotation.x = Math.sin(w + Math.PI) * 0.55;
      // Graze, look up, graze: slow head dips.
      const cyc = (t % 9) / 9;
      headG.rotation.x = cyc < 0.4 ? 0.75 : cyc < 0.55 ? -0.15 : cyc < 0.8 ? 0.6 : 0;
      headG.rotation.y = Math.sin(t * 0.7) * 0.25;
      g.position.y = Math.abs(Math.sin(w)) * 0.03;
    },
    dispose() {
      geos.forEach((x) => x.dispose());
      (bodyMesh.material as THREE.Material).dispose();
    },
  };
}

// ---------- stork / dove / falcon ----------

export function makeStork(o: {
  flying?: boolean; scale?: number; coat?: string; beak?: 'long' | 'short'; darkWings?: boolean; perched?: boolean;
} = {}): Critter {
  const flying = o.flying ?? false;
  const perched = o.perched ?? false;
  const coat = o.coat ?? '#f3ead8';
  const geos: THREE.BufferGeometry[] = [];
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const wingC = o.darkWings ?? true ? '#3a3430' : coat;
  const dy = perched ? -0.5 : 0; // perched doves sit low, legs tucked away

  const bodyParts: Part[] = [
    { g: new THREE.SphereGeometry(0.32, 12, 10), c: coat, m: M4(0, 0.85 + dy, 0, { s: 1, sy: 0.9, sz: 1.3 }) },
    { g: new THREE.ConeGeometry(0.16, 0.5, 8), c: '#3a3430', m: M4(0, 0.9 + dy, -0.5, { rx: -1.75 }) },
  ];
  if (perched) {
    for (const sx of [-1, 1]) {
      bodyParts.push({ g: new THREE.SphereGeometry(0.18, 8, 6), c: coat, m: M4(sx * 0.22, 0.42, -0.05, { s: 1, sy: 0.9, sz: 1.4 }) });
    }
  } else if (!flying) {
    for (const sx of [-1, 1]) {
      bodyParts.push({ g: new THREE.SphereGeometry(0.2, 8, 6), c: coat, m: M4(sx * 0.24, 0.9, -0.05, { s: 1, sy: 1.1, sz: 1.6 }) });
    }
  } else {
    bodyParts.push({ g: new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), c: '#d63e2f', m: M4(0, 0.72, -0.35, { rx: 1.35 }) });
  }
  const bodyGeo = bake(bodyParts);
  geos.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, mat);
  bodyMesh.castShadow = true;
  g.add(bodyMesh);

  // S-curved neck + head, merged into one head mesh on a pivot.
  const long = (o.beak ?? 'long') === 'long';
  const curve = new THREE.CatmullRomCurve3(flying
    ? [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, 0.3), new THREE.Vector3(0, 0.15, 0.55)]
    : perched
      ? [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.15, 0.02), new THREE.Vector3(0, 0.28, 0.08)]
      : [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.3, -0.06), new THREE.Vector3(0, 0.55, 0.02), new THREE.Vector3(0, 0.72, 0.1)]);
  const headParts: Part[] = [
    { g: new THREE.TubeGeometry(curve, 8, 0.05, 6), c: coat },
    { g: new THREE.SphereGeometry(0.11, 10, 8), c: coat, m: flying ? M4(0, 0.16, 0.58) : perched ? M4(0, 0.3, 0.1) : M4(0, 0.74, 0.12) },
    {
      g: new THREE.ConeGeometry(long ? 0.045 : 0.05, long ? 0.34 : 0.16, 7),
      c: long ? '#d63e2f' : '#3a3430',
      m: flying ? M4(0, 0.15, 0.78, { rx: 1.65 }) : perched ? M4(0, 0.28, 0.26, { rx: 1.65 }) : M4(0, 0.72, 0.32, { rx: 1.65 }),
    },
  ];
  for (const sx of [-1, 1]) {
    headParts.push({
      g: new THREE.SphereGeometry(0.022, 6, 5), c: DARK,
      m: flying ? M4(sx * 0.05, 0.18, 0.62) : perched ? M4(sx * 0.05, 0.32, 0.14) : M4(sx * 0.05, 0.76, 0.18),
    });
  }
  const headGeo = bake(headParts);
  geos.push(headGeo);
  const head = new THREE.Mesh(headGeo, mat);
  head.castShadow = true;
  const headG = new THREE.Group();
  headG.position.set(0, flying ? 0.9 : perched ? 0.55 : 1.0, flying ? 0.3 : 0.25);
  headG.add(head);
  g.add(headG);

  let wingL: THREE.Group | null = null;
  let wingR: THREE.Group | null = null;
  let legL: THREE.Mesh | null = null;
  let legR: THREE.Mesh | null = null;
  if (flying) {
    const mkWing = (sx: number): THREE.Group => {
      const geo = bake([
        { g: new THREE.SphereGeometry(0.3, 10, 8), c: coat, m: M4(0.35 * sx, 0, 0, { s: 1, sy: 0.25, sz: 1.1 }) },
        { g: new THREE.SphereGeometry(0.2, 8, 6), c: wingC, m: M4(0.62 * sx, 0, -0.1, { s: 1, sy: 0.25, sz: 1 }) },
      ]);
      geos.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      const pivot = new THREE.Group();
      pivot.position.set(0.1 * sx, 0.95, 0);
      pivot.add(mesh);
      g.add(pivot);
      return pivot;
    };
    wingL = mkWing(-1);
    wingR = mkWing(1);
  } else if (!perched) {
    const mkLeg = (sx: number): THREE.Mesh => {
      const geo = bake([{ g: new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), c: '#d63e2f' }]);
      geos.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sx * 0.1, 0.425, 0);
      g.add(mesh);
      return mesh;
    };
    legL = mkLeg(-1);
    legR = mkLeg(1);
  }
  if (o.scale) g.scale.setScalar(o.scale);

  let perchY: number | null = null;
  return {
    g,
    tick(t: number, _dt: number) {
      if (o.perched) {
        if (perchY === null) perchY = g.position.y;
        headG.rotation.y = Math.sin(t * 0.9) * 0.5;
        headG.rotation.x = Math.max(0, Math.sin(t * 0.6 + 1)) * 0.5 - 0.1;
        g.position.y = perchY + Math.abs(Math.sin(t * 2.2)) * 0.03;
      } else if (wingL && wingR) {
        // Flap bursts, then glide.
        const burst = Math.sin(t * 0.5) > 0.1 ? 1 : 0.12;
        const f = Math.sin(t * 9) * 0.55 * burst;
        wingL.rotation.z = 0.15 + f;
        wingR.rotation.z = -0.15 - f;
        g.rotation.z = Math.sin(t * 0.8) * 0.06;
      } else if (legL && legR) {
        const w = t * 4.4;
        legL.position.z = Math.sin(w) * 0.18;
        legR.position.z = Math.sin(w + Math.PI) * 0.18;
        g.position.y = Math.abs(Math.sin(w)) * 0.04;
        headG.rotation.x = Math.max(0, Math.sin(w * 0.5)) * 0.35 - 0.1;
      }
    },
    dispose() {
      geos.forEach((x) => x.dispose());
      mat.dispose();
    },
  };
}

// ---------- goat (with a kid that hops) ----------

export function makeGoat(o: { kid?: boolean; coat?: string; patch?: string } = {}): Critter {
  const kid = o.kid ?? false;
  const coat = o.coat ?? '#efe6d4';
  const patch = o.patch ?? '#8a6a45';
  const geos: THREE.BufferGeometry[] = [];
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

  const bodyGeo = bake([
    { g: new THREE.SphereGeometry(0.4, 12, 10), c: coat, m: M4(0, 0.62, 0, { s: 1, sy: 0.85, sz: 1.2 }) },
    { g: new THREE.SphereGeometry(0.22, 8, 6), c: patch, m: M4(0.15, 0.72, -0.15, { s: 1, sy: 0.9, sz: 0.9 }) },
    { g: new THREE.ConeGeometry(0.08, 0.22, 6), c: coat, m: M4(0, 0.62, -0.5, { rx: -2.0 }) },
    { g: new THREE.ConeGeometry(0.07, 0.18, 6), c: patch, m: M4(0, 0.5, 0.42, { rx: 2.7 }) },
  ]);
  geos.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, mat);
  bodyMesh.castShadow = true;
  g.add(bodyMesh);

  const headParts: Part[] = [
    { g: new THREE.SphereGeometry(0.18, 10, 8), c: coat, m: M4(0, 0, 0) },
    { g: new THREE.BoxGeometry(0.15, 0.14, 0.22), c: patch, m: M4(0, -0.05, 0.2) },
    { g: new THREE.ConeGeometry(0.05, 0.16, 6), c: '#e8e0d0', m: M4(0, -0.2, 0.22, { rx: 2.9 }) },
  ];
  for (const sx of [-1, 1]) {
    headParts.push({ g: new THREE.ConeGeometry(0.045, kid ? 0.1 : 0.24, 6), c: '#5e4637', m: M4(sx * 0.08, 0.2, -0.04, { rz: sx * -0.25 }) });
    headParts.push({ g: new THREE.SphereGeometry(0.028, 6, 5), c: DARK, m: M4(sx * 0.08, 0.04, 0.13) });
    headParts.push({ g: new THREE.ConeGeometry(0.04, 0.12, 5), c: coat, m: M4(sx * 0.18, 0.1, -0.02, { rz: sx * -1.2 }) });
  }
  const headGeo = bake(headParts);
  geos.push(headGeo);
  const head = new THREE.Mesh(headGeo, mat);
  head.castShadow = true;
  const headG = new THREE.Group();
  headG.position.set(0, kid ? 0.78 : 0.95, 0.42);
  headG.add(head);
  g.add(headG);

  const mkPair = (z: number): THREE.Group => {
    const geo = legGeo(kid ? 0.42 : 0.6, 0.065, 0.12);
    geos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    const pivot = new THREE.Group();
    pivot.position.set(0, kid ? 0.42 : 0.6, z);
    pivot.add(mesh);
    g.add(pivot);
    return pivot;
  };
  const legF = mkPair(0.24);
  const legB = mkPair(-0.24);
  if (kid) g.scale.setScalar(0.6);

  return {
    g,
    tick(t: number, _dt: number) {
      if (kid) {
        // The kid hops with joy every few seconds.
        const cyc = t % 5;
        const hop = cyc < 0.6 ? Math.sin((cyc / 0.6) * Math.PI) * 0.45 : 0;
        g.position.y = hop;
        legF.rotation.x = hop > 0 ? -0.5 : Math.sin(t * 5) * 0.4;
        legB.rotation.x = hop > 0 ? 0.4 : Math.sin(t * 5 + Math.PI) * 0.4;
        headG.rotation.x = hop > 0 ? -0.3 : 0.3 + Math.sin(t * 0.9) * 0.2;
      } else {
        const w = t * 4.6;
        legF.rotation.x = Math.sin(w) * 0.45;
        legB.rotation.x = Math.sin(w + Math.PI) * 0.45;
        // Graze, then a quick playful head-butt nod every ~8 s.
        const cyc = t % 8;
        headG.rotation.x = cyc < 3.5 ? 0.7 : cyc < 3.9 ? -0.35 : 0.1 + Math.sin(t * 0.8) * 0.12;
      }
    },
    dispose() {
      geos.forEach((x) => x.dispose());
      mat.dispose();
    },
  };
}

// ---------- chicken: body rock + head peck, 2 calls ----------

export function makeChicken(o: { coat?: string } = {}): Critter {
  const coat = o.coat ?? '#b0723e';
  const geos: THREE.BufferGeometry[] = [];
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const bodyGeo = bake([
    { g: new THREE.SphereGeometry(0.16, 10, 8), c: coat, m: M4(0, 0.24, 0) },
    { g: new THREE.ConeGeometry(0.07, 0.18, 6), c: coat, m: M4(0, 0.32, -0.15, { rx: -0.9 }) },
    { g: new THREE.CylinderGeometry(0.02, 0.02, 0.16, 5), c: '#d63e2f', m: M4(-0.05, 0.08, 0.02) },
    { g: new THREE.CylinderGeometry(0.02, 0.02, 0.16, 5), c: '#d63e2f', m: M4(0.05, 0.08, 0.02) },
  ]);
  geos.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, mat);
  bodyMesh.castShadow = true;
  g.add(bodyMesh);
  const headGeo = bake([
    { g: new THREE.SphereGeometry(0.08, 8, 6), c: coat, m: M4(0, 0, 0) },
    { g: new THREE.ConeGeometry(0.035, 0.1, 6), c: '#e8862e', m: M4(0, -0.01, 0.11, { rx: 1.65 }) },
    { g: new THREE.SphereGeometry(0.045, 6, 5), c: '#d63e2f', m: M4(0, 0.09, 0.02, { s: 1, sy: 1.4 }) },
  ]);
  geos.push(headGeo);
  const head = new THREE.Mesh(headGeo, mat);
  const headG = new THREE.Group();
  headG.position.set(0, 0.42, 0.1);
  headG.add(head);
  g.add(headG);
  const ph = Math.random() * 6;
  return {
    g,
    tick(t: number, _dt: number) {
      const cyc = (t + ph) % 4;
      // Peck-peck-pause: head dips twice, body rocks along.
      const peck = cyc < 0.5 ? Math.sin((cyc / 0.5) * Math.PI * 2) * 0.5 + 0.5 : 0;
      headG.rotation.x = peck * 0.9;
      headG.position.y = 0.42 - peck * 0.18;
      bodyMesh.rotation.x = peck * 0.18;
      g.rotation.y = Math.sin((t + ph) * 0.3) * 0.8;
    },
    dispose() {
      geos.forEach((x) => x.dispose());
      mat.dispose();
    },
  };
}

// ---------- camel: slow sway, curious head ----------

export function makeCamel(o: { coat?: string } = {}): Critter {
  const coat = o.coat ?? '#d8a75a';
  const geos: THREE.BufferGeometry[] = [];
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

  const bodyGeo = bake([
    { g: new THREE.SphereGeometry(0.62, 14, 10), c: coat, m: M4(0, 1.5, 0, { s: 1, sy: 0.9, sz: 1.25 }) },
    { g: new THREE.SphereGeometry(0.4, 10, 8), c: coat, m: M4(0, 2.05, -0.1) },
    { g: new THREE.SphereGeometry(0.3, 8, 6), c: '#e8c98a', m: M4(0, 1.28, 0.35, { s: 1, sy: 0.7, sz: 1 }) },
    { g: new THREE.CylinderGeometry(0.04, 0.02, 0.7, 6), c: coat, m: M4(0, 1.3, -0.85, { rx: 0.5 }) },
  ]);
  geos.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, mat);
  bodyMesh.castShadow = true;
  g.add(bodyMesh);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.5, 0.25),
    new THREE.Vector3(0, 0.9, 0.35), new THREE.Vector3(0, 1.15, 0.3),
  ]);
  const headParts: Part[] = [
    { g: new THREE.TubeGeometry(curve, 8, 0.14, 7), c: coat },
    { g: new THREE.BoxGeometry(0.22, 0.24, 0.42), c: coat, m: M4(0, 1.2, 0.45) },
    { g: new THREE.BoxGeometry(0.16, 0.1, 0.1), c: '#e8c98a', m: M4(0, 1.14, 0.66) },
  ];
  for (const sx of [-1, 1]) {
    headParts.push({ g: new THREE.ConeGeometry(0.06, 0.14, 5), c: coat, m: M4(sx * 0.12, 1.36, 0.32) });
    headParts.push({ g: new THREE.SphereGeometry(0.035, 6, 5), c: DARK, m: M4(sx * 0.1, 1.24, 0.6) });
  }
  const headGeo = bake(headParts);
  geos.push(headGeo);
  const head = new THREE.Mesh(headGeo, mat);
  head.castShadow = true;
  const headG = new THREE.Group();
  headG.position.set(0, 1.75, 0.62);
  headG.add(head);
  g.add(headG);

  const mkPair = (z: number): THREE.Group => {
    const geo = legGeo(1.35, 0.1, 0.22);
    geos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.35, z);
    pivot.add(mesh);
    g.add(pivot);
    return pivot;
  };
  const legF = mkPair(0.45);
  const legB = mkPair(-0.45);

  return {
    g,
    tick(t: number, _dt: number) {
      // Pace: both legs on one side together, body swaying.
      const w = t * 2.2;
      legF.rotation.x = Math.sin(w) * 0.35;
      legB.rotation.x = Math.sin(w) * 0.35;
      g.rotation.z = Math.sin(w) * 0.03;
      headG.rotation.y = Math.sin(t * 0.45) * 0.5;
      headG.rotation.x = 0.05 + Math.sin(t * 0.9) * 0.08;
    },
    dispose() {
      geos.forEach((x) => x.dispose());
      mat.dispose();
    },
  };
}
