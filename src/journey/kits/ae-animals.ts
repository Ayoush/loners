// UAE clay animals: oryx, falcons, camels (with robot rider), dhow, abra,
// fish school, turtle and the Hope-probe rocket. Rounded clay shapes with
// real silhouettes; legs come in L/R pairs that swing for the walk cycle.
// Geometry is cached module-wide; each animal owns only its meshes.
import * as THREE from 'three';
import { Batch, M4, clayMat, track, trackMesh, type Baggage } from './ae-helpers.ts';

/** One merged clay mesh from coloured parts. */
function clayMesh(parts: Batch): THREE.Mesh {
  return parts.build();
}

export interface Animal { group: THREE.Group; update(t: number, dt: number): void }

// ---------- oryx: pale body, dark legs, two long straight horns ----------

export function makeOryx(bag: Baggage): Animal {
  // Body: merged barrel + rump + chest + tail.
  const bodyB = new Batch();
  const barrel = new THREE.CapsuleGeometry(0.42, 0.85, 6, 14);
  barrel.rotateX(Math.PI / 2);
  bodyB.add(barrel, '#e9dfc9', M4(0, 1.05, -0.1));
  bodyB.add(new THREE.SphereGeometry(0.4, 14, 10), '#ded2b8', M4(0, 1.08, -0.62));
  bodyB.add(new THREE.SphereGeometry(0.38, 14, 10), '#efe6d2', M4(0, 1.02, 0.5));
  bodyB.add(new THREE.CylinderGeometry(0.035, 0.025, 0.55, 6), '#b09a72', M4(0, 1.15, -1.0, 0, 1, 0.35, 0));
  bodyB.add(new THREE.SphereGeometry(0.09, 8, 6), '#4a3a28', M4(0, 0.82, -1.12));
  const bodyMesh = trackMesh(bag, clayMesh(bodyB));

  // Head + neck + horns + ears, pivoted at the neck base for grazing bobs.
  const headB = new Batch();
  const neck = new THREE.CylinderGeometry(0.13, 0.2, 0.62, 10);
  headB.add(neck, '#e9dfc9', M4(0, 0.28, 0.05, 0, 1, -0.45, 0));
  const skull = new THREE.SphereGeometry(0.17, 12, 10);
  headB.add(skull, '#efe6d2', M4(0, 0.62, 0.2));
  const muzzle = new THREE.CylinderGeometry(0.09, 0.12, 0.3, 10);
  headB.add(muzzle, '#d9cbae', M4(0, 0.56, 0.42, 0, 1, 1.25, 0));
  // Dark cheek stripes: two small patches each side.
  for (const sx of [-1, 1]) {
    headB.add(new THREE.SphereGeometry(0.055, 8, 6), '#4a3a28', M4(sx * 0.13, 0.63, 0.28));
    headB.add(new THREE.ConeGeometry(0.05, 0.12, 8), '#e9dfc9', M4(sx * 0.16, 0.76, 0.14));
    // The famous straight horns, gently back-swept.
    headB.add(new THREE.CylinderGeometry(0.016, 0.028, 1.05, 6), '#3a3230', M4(sx * 0.07, 1.2, 0.02, 0, 1, -0.18, sx * -0.06));
  }
  const headMesh = trackMesh(bag, clayMesh(headB));
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.15, 0.55);
  neckPivot.add(headMesh);

  // Legs: rounded columns with dark socks; L/R pairs swing opposite.
  const legB = (side: number): THREE.Mesh => {
    const b = new Batch();
    for (const fz of [0.42, -0.5]) {
      b.add(new THREE.CylinderGeometry(0.085, 0.06, 0.75, 8), '#ddd0b6', M4(side * 0.2, -0.38, fz));
      b.add(new THREE.CylinderGeometry(0.055, 0.05, 0.3, 8), '#4a3a28', M4(side * 0.2, -0.85, fz));
      b.add(new THREE.SphereGeometry(0.075, 8, 6), '#3a3230', M4(side * 0.2, -1.0, fz + 0.02));
      b.add(new THREE.SphereGeometry(0.11, 8, 6), '#e9dfc9', M4(side * 0.2, -0.02, fz));
    }
    return trackMesh(bag, clayMesh(b));
  };
  const legL = legB(-1), legR = legB(1);
  legL.position.set(0, 1.0, 0); legR.position.set(0, 1.0, 0);

  const group = new THREE.Group();
  group.add(bodyMesh, neckPivot, legL, legR);
  let phase = Math.random() * 6;
  return {
    group,
    update(_t: number, dt: number) {
      phase += dt * 5.2;
      legL.rotation.x = Math.sin(phase) * 0.5;
      legR.rotation.x = Math.sin(phase + Math.PI) * 0.5;
      group.position.y = Math.abs(Math.sin(phase)) * 0.04;
      neckPivot.rotation.x = Math.sin(phase * 0.5) * 0.06;
    },
  };
}

// ---------- falcon: perched (folded wings) or soaring (flapping) ----------

export function makeFalcon(bag: Baggage, soaring: boolean): Animal & { settle?: () => void } {
  const group = new THREE.Group();
  const slate = '#5a6672', cream = '#f2e8d8', dark = '#2e3438';
  if (!soaring) {
    const b = new Batch();
    const torso = new THREE.SphereGeometry(0.22, 14, 12);
    torso.scale(1, 1.35, 1);
    b.add(torso, slate, M4(0, 0.42, 0));
    b.add(new THREE.SphereGeometry(0.2, 12, 10), cream, M4(0, 0.36, 0.1));
    b.add(new THREE.SphereGeometry(0.13, 12, 10), slate, M4(0, 0.72, 0.04));
    b.add(new THREE.SphereGeometry(0.125, 12, 10), dark, M4(0, 0.75, 0.0));
    b.add(new THREE.ConeGeometry(0.045, 0.12, 8), '#e8a83a', M4(0, 0.7, 0.17, 0, 1, 1.5708, 0));
    for (const sx of [-1, 1]) {
      const wing = new THREE.SphereGeometry(0.16, 10, 8);
      wing.scale(0.45, 1.15, 0.8);
      b.add(wing, dark, M4(sx * 0.16, 0.42, -0.06, 0, 1, 0, sx * -0.15));
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), '#e8a83a', M4(sx * 0.07, 0.06, 0.03));
    }
    const tail = new THREE.BoxGeometry(0.12, 0.04, 0.3);
    b.add(tail, dark, M4(0, 0.3, -0.28, 0, 1, 0.25, 0));
    const mesh = trackMesh(bag, clayMesh(b));
    group.add(mesh);
    return { group, update() { /* perched: still, proud */ } };
  }
  const b = new Batch();
  const torso = new THREE.SphereGeometry(0.16, 12, 10);
  torso.scale(1, 0.85, 1.7);
  b.add(torso, slate, M4(0, 0, 0));
  b.add(new THREE.SphereGeometry(0.1, 10, 8), cream, M4(0, -0.05, 0.12));
  b.add(new THREE.SphereGeometry(0.09, 10, 8), slate, M4(0, 0.06, 0.24));
  b.add(new THREE.ConeGeometry(0.035, 0.09, 8), '#e8a83a', M4(0, 0.05, 0.34, 0, 1, 1.5708, 0));
  const tail = new THREE.BoxGeometry(0.16, 0.03, 0.3);
  b.add(tail, dark, M4(0, 0, -0.32));
  const bodyMesh = trackMesh(bag, clayMesh(b));
  const wingGeo = new THREE.ShapeGeometry(new THREE.Shape([
    new THREE.Vector2(0, 0.12), new THREE.Vector2(0.55, 0.3),
    new THREE.Vector2(1.05, 0.18), new THREE.Vector2(1.05, -0.02),
    new THREE.Vector2(0.5, -0.08), new THREE.Vector2(0, -0.1),
  ]));
  const wingMat = clayMat(slate);
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.material.side = THREE.DoubleSide;
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.rotation.y = Math.PI;
  const wl = new THREE.Group(), wr = new THREE.Group();
  wl.add(wingL); wr.add(wingR);
  wl.position.set(0.08, 0.05, 0); wr.position.set(-0.08, 0.05, 0);
  group.add(bodyMesh, wl, wr);
  let ph = Math.random() * 6;
  let glide = 0;
  let settled = false;
  return {
    group,
    settle() { settled = true; },
    update(_t: number, dt: number) {
      ph += dt * 6;
      glide += dt;
      // Flap in bursts, glide between; wings fold once the bird has settled.
      const amp = settled ? 0.06 : 1;
      const base = settled ? 1.05 : 0.15;
      const flap = (Math.sin(glide * 0.5) > -0.2 ? 1 : 0.12) * Math.sin(ph) * amp;
      wl.rotation.z = base + flap * 0.55;
      wr.rotation.z = -base - flap * 0.55;
    },
  };
}

// ---------- camel with a tiny robot rider ----------

export function makeCamel(bag: Baggage, withRobot: boolean): Animal {
  const group = new THREE.Group();
  const coat = '#c98d54', deep = '#a86f3e', creamC = '#e8c795';
  const bodyB = new Batch();
  const barrel = new THREE.CapsuleGeometry(0.55, 1.1, 6, 14);
  barrel.rotateX(Math.PI / 2);
  bodyB.add(barrel, coat, M4(0, 1.55, -0.15));
  bodyB.add(new THREE.SphereGeometry(0.42, 14, 12), deep, M4(0, 2.05, -0.2));
  bodyB.add(new THREE.SphereGeometry(0.5, 14, 12), coat, M4(0, 1.5, 0.75));
  const tail = new THREE.CylinderGeometry(0.04, 0.03, 0.7, 6);
  bodyB.add(tail, deep, M4(0, 1.6, -1.35, 0, 1, 0.3, 0));
  bodyB.add(new THREE.SphereGeometry(0.09, 8, 6), '#5e3d22', M4(0, 1.22, -1.45));
  // Saddle blanket with UAE colours.
  bodyB.add(new THREE.BoxGeometry(0.85, 0.12, 0.8), '#c8443a', M4(0, 1.95, -0.2));
  bodyB.add(new THREE.BoxGeometry(0.87, 0.05, 0.2), '#fbf4e4', M4(0, 1.93, -0.2));
  if (withRobot) {
    // The race robot: small box jockey with a helmet ball and antenna.
    bodyB.add(new THREE.BoxGeometry(0.3, 0.42, 0.24), '#2f6b7a', M4(0, 2.35, -0.2));
    bodyB.add(new THREE.SphereGeometry(0.13, 10, 8), '#dfe9ee', M4(0, 2.65, -0.2));
    bodyB.add(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 6), '#888888', M4(0, 2.85, -0.2));
    bodyB.add(new THREE.SphereGeometry(0.035, 8, 6), '#c8443a', M4(0, 2.98, -0.2));
  }
  const bodyMesh = trackMesh(bag, clayMesh(bodyB));

  // Long curved neck + head, pivoted at the chest.
  const neckB = new Batch();
  const n1 = new THREE.CylinderGeometry(0.17, 0.24, 0.9, 10);
  neckB.add(n1, coat, M4(0, 0.42, 0.02, 0, 1, -0.35, 0));
  const n2 = new THREE.CylinderGeometry(0.13, 0.17, 0.8, 10);
  neckB.add(n2, coat, M4(0, 1.05, 0.3, 0, 1, -0.9, 0));
  const head = new THREE.BoxGeometry(0.24, 0.26, 0.55);
  neckB.add(head, coat, M4(0, 1.3, 0.72));
  neckB.add(new THREE.SphereGeometry(0.09, 8, 6), creamC, M4(0, 1.22, 0.98));
  for (const sx of [-1, 1]) {
    neckB.add(new THREE.ConeGeometry(0.05, 0.12, 6), deep, M4(sx * 0.12, 1.46, 0.62));
    neckB.add(new THREE.SphereGeometry(0.035, 6, 6), '#2e2620', M4(sx * 0.1, 1.34, 0.9));
  }
  const neckMesh = trackMesh(bag, clayMesh(neckB));
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.55, 0.85);
  neckPivot.add(neckMesh);

  const legB = (side: number): THREE.Mesh => {
    const b = new Batch();
    for (const fz of [0.62, -0.75]) {
      b.add(new THREE.CylinderGeometry(0.11, 0.08, 1.0, 8), coat, M4(side * 0.26, -0.5, fz));
      b.add(new THREE.CylinderGeometry(0.075, 0.07, 0.5, 8), deep, M4(side * 0.26, -1.2, fz));
      const foot = new THREE.SphereGeometry(0.11, 8, 6);
      foot.scale(1, 0.6, 1.3);
      b.add(foot, '#5e3d22', M4(side * 0.26, -1.45, fz + 0.03));
      b.add(new THREE.SphereGeometry(0.14, 8, 6), coat, M4(side * 0.26, -0.02, fz));
    }
    return trackMesh(bag, clayMesh(b));
  };
  const legL = legB(-1), legR = legB(1);
  legL.position.set(0, 1.5, 0); legR.position.set(0, 1.5, 0);
  group.add(bodyMesh, neckPivot, legL, legR);
  let phase = Math.random() * 6;
  return {
    group,
    update(_t: number, dt: number) {
      // Pacing gait: both legs of a side together, rocking the body.
      phase += dt * 3.4;
      legL.rotation.x = Math.sin(phase) * 0.42;
      legR.rotation.x = Math.sin(phase + Math.PI) * 0.42;
      group.rotation.z = Math.sin(phase) * 0.03;
      group.position.y = Math.abs(Math.sin(phase)) * 0.05;
      neckPivot.rotation.x = Math.sin(phase + 1) * 0.05 - 0.05;
    },
  };
}

// ---------- dhow and abra: lateen sail, creek taxi ----------

export function makeDhow(bag: Baggage): { group: THREE.Group; sail: THREE.Group; update(t: number): void } {
  const group = new THREE.Group();
  const b = new Batch();
  // Hull: tapered capsule, dark teak with a white waterline stripe.
  const hull = new THREE.CapsuleGeometry(0.55, 2.6, 6, 12);
  hull.rotateX(Math.PI / 2);
  hull.scale(1, 0.8, 1);
  b.add(hull, '#6b4a30', M4(0, 0.35, 0));
  const stripe = new THREE.CapsuleGeometry(0.56, 2.0, 4, 12);
  stripe.rotateX(Math.PI / 2);
  stripe.scale(1, 0.5, 1);
  b.add(stripe, '#fbf4e4', M4(0, 0.42, -0.1));
  // High curved prow.
  const prow = new THREE.CylinderGeometry(0.09, 0.14, 1.6, 8);
  b.add(prow, '#6b4a30', M4(0, 1.1, 1.7, 0, 1, -0.5, 0));
  b.add(new THREE.BoxGeometry(1.0, 0.1, 2.6), '#8a6a45', M4(0, 0.62, -0.2));
  // Lateen yard: the long angled spar; mast.
  b.add(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 8), '#4a3421', M4(0, 1.4, 0.1));
  const mesh = trackMesh(bag, clayMesh(b));
  const sail = new THREE.Group();
  // Lateen yard along the sail's long edge: axis (0.866, 0.5), angle -1.047.
  const yard = new THREE.Mesh(track(bag, new THREE.CylinderGeometry(0.05, 0.05, 4.6, 8)), clayMat('#4a3421'));
  yard.rotation.z = -1.047;
  yard.position.set(0, 1.7, 0.1);
  sail.add(yard);
  // Triangular sail with a baked belly, hypotenuse laced to the yard.
  const shape = new THREE.Shape([new THREE.Vector2(-1.9, 0.6), new THREE.Vector2(1.9, 2.8), new THREE.Vector2(-1.9, 2.8)]);
  const sg = new THREE.ShapeGeometry(shape, 4);
  const pp = sg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin((pp.getX(i) + 1.9) / 3.8 * Math.PI) * 0.35);
  sg.computeVertexNormals();
  const sailMesh = new THREE.Mesh(track(bag, sg), track(bag, new THREE.MeshStandardMaterial({
    color: '#f3e6cf', roughness: 0.9, side: THREE.DoubleSide,
  })));
  sailMesh.castShadow = true;
  sail.add(sailMesh);
  group.add(mesh, sail);
  return {
    group, sail,
    update(t: number) {
      group.position.y = Math.sin(t * 1.1) * 0.12;
      group.rotation.z = Math.sin(t * 0.9) * 0.03;
      group.rotation.x = Math.sin(t * 0.7 + 1) * 0.02;
      sail.rotation.y = Math.sin(t * 0.6) * 0.06;
    },
  };
}

export function makeAbra(bag: Baggage): { group: THREE.Group; update(t: number): void } {
  const group = new THREE.Group();
  const b = new Batch();
  const hull = new THREE.CapsuleGeometry(0.4, 1.4, 4, 10);
  hull.rotateX(Math.PI / 2);
  hull.scale(1, 0.7, 1);
  b.add(hull, '#7a5a3a', M4(0, 0.25, 0));
  b.add(new THREE.BoxGeometry(0.7, 0.08, 1.4), '#8a6a45', M4(0, 0.42, 0));
  for (const [sx, sz] of [[-0.3, -0.5], [0.3, -0.5], [-0.3, 0.5], [0.3, 0.5]] as const) {
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), '#4a3421', M4(sx, 0.85, sz));
  }
  b.add(new THREE.BoxGeometry(0.85, 0.08, 1.3), '#c8443a', M4(0, 1.32, 0));
  b.add(new THREE.BoxGeometry(0.87, 0.06, 0.3), '#fbf4e4', M4(0, 1.3, 0));
  const mesh = trackMesh(bag, clayMesh(b));
  group.add(mesh);
  return {
    group,
    update(t: number) {
      group.position.y = Math.sin(t * 1.4 + 2) * 0.1;
      group.rotation.z = Math.sin(t * 1.1) * 0.04;
    },
  };
}

// ---------- sea life: fish school, gliding turtle ----------

export function makeFishSchool(bag: Baggage, n = 7): { group: THREE.Group; update(t: number): void } {
  const b = new Batch();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1.6 + (i % 3) * 0.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const yaw = -a;
    const cols = ['#e8a83a', '#d86a8a', '#5ab4c4'];
    const c = cols[i % cols.length]!;
    const bd = new THREE.SphereGeometry(0.16, 8, 6);
    bd.scale(1, 0.8, 1.6);
    b.add(bd, c, M4(x, 0, z, yaw));
    b.add(new THREE.ConeGeometry(0.1, 0.22, 6), c, M4(x - Math.sin(yaw) * 0.3, 0, z - Math.cos(yaw) * 0.3, yaw, 1, 0, -Math.PI / 2));
  }
  const mesh = trackMesh(bag, clayMesh(b));
  const group = new THREE.Group();
  group.add(mesh);
  return {
    group,
    update(t: number) {
      group.rotation.y = t * 0.35;
      group.position.y = Math.sin(t * 1.7) * 0.08;
    },
  };
}

export function makeTurtle(bag: Baggage): { group: THREE.Group; update(t: number): void } {
  const b = new Batch();
  const shell = new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  shell.scale(1, 0.75, 1.2);
  b.add(shell, '#4a7a5a', M4(0, 0.1, 0));
  b.add(new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#7aa853', M4(0, 0.12, 0));
  b.add(new THREE.SphereGeometry(0.13, 10, 8), '#6a9a5a', M4(0, 0.12, 0.5));
  for (const [sx, sz, w] of [[-0.42, 0.15, 0.5], [0.42, 0.15, 0.5], [-0.3, -0.4, 0.35], [0.3, -0.4, 0.35]] as const) {
    const f = new THREE.SphereGeometry(0.14, 8, 6);
    f.scale(1, 0.3, 1.4);
    b.add(f, '#5a8a4a', M4(sx, 0.02, sz, sx, 1, 0, w * (sx > 0 ? -1 : 1)));
  }
  const mesh = trackMesh(bag, clayMesh(b));
  const group = new THREE.Group();
  group.add(mesh);
  return {
    group,
    update(t: number) {
      group.position.y = Math.sin(t * 1.2) * 0.1;
      group.rotation.z = Math.sin(t * 0.8) * 0.08;
    },
  };
}

// ---------- Hope-probe rocket on its pad ----------

export function makeRocket(bag: Baggage): { group: THREE.Group; flame: THREE.Mesh; update(t: number, dt: number, flying: boolean): void } {
  const group = new THREE.Group();
  const b = new Batch();
  b.add(new THREE.CylinderGeometry(0.35, 0.35, 2.2, 14), '#f2f4f6', M4(0, 1.4, 0));
  b.add(new THREE.ConeGeometry(0.35, 0.7, 14), '#c8443a', M4(0, 2.85, 0));
  b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 14), '#23395d', M4(0, 0.45, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    b.add(new THREE.BoxGeometry(0.08, 0.6, 0.4), '#c8443a',
      M4(Math.cos(a) * 0.42, 0.45, Math.sin(a) * 0.42, -a));
  }
  // Tiny flag band: green, white, red.
  b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 14), '#00732f', M4(0, 2.1, 0));
  b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 14), '#fbf4e4', M4(0, 1.98, 0));
  const mesh = trackMesh(bag, clayMesh(b));
  const flame = new THREE.Mesh(
    track(bag, new THREE.ConeGeometry(0.3, 1.4, 10)),
    track(bag, new THREE.MeshBasicMaterial({ color: '#ffb13a', transparent: true, opacity: 0.9 })),
  );
  flame.position.set(0, -0.4, 0);
  flame.rotation.x = Math.PI;
  flame.visible = false;
  group.add(mesh, flame);
  return {
    group, flame,
    update(t: number, _dt: number, flying: boolean) {
      flame.visible = flying;
      if (flying) {
        const s = 0.85 + Math.sin(t * 31) * 0.18 + Math.sin(t * 57) * 0.08;
        flame.scale.set(s, 1 + Math.sin(t * 43) * 0.25, s);
      }
    },
  };
}


