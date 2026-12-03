// UAE country kit: desert dunes to an oasis and the creek; arrival scenes
// for every chapter of the country-ae film, plus the border checkpoint.
import * as THREE from 'three';
import type { CountryKit, SceneCtx, StagedScene } from '../kit-types.ts';
import { Batch, M4, cast, groundDisc, mkScene, shot, still, track, type Baggage } from './ae-helpers.ts';
import { scenes1 } from './ae-scenes1.ts';
import { scenes2 } from './ae-scenes2.ts';

function scatter(rng: () => number, n: number, x0: number, x1: number, z0: number, z1: number) {
  const out: { x: number; z: number; s: number; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    out.push({
      x: x0 + rng() * (x1 - x0),
      z: side * (z0 + rng() * (z1 - z0)),
      s: 0.7 + rng() * 0.8,
      r: rng() * Math.PI * 2,
    });
  }
  return out;
}

/** Dress a 200 m road stretch: dunes, ghaf trees, an oasis palm cluster. */
function flora(
  root: THREE.Group, x0: number, x1: number,
  rng: () => number, heightAt: (x: number, z: number) => number,
): void {
  const y = (x: number, z: number) => heightAt(x, z);
  // Rolling dune mounds swelling away from the road.
  const dunes = new Batch();
  for (const s of scatter(rng, 26, x0, x1, 8, 58)) {
    const g = new THREE.SphereGeometry(4 + s.s * 5, 10, 7);
    g.scale(1.6, 0.16 + s.s * 0.1, 1);
    dunes.add(g, s.s > 1 ? '#e8c98a' : '#dfb96f', M4(s.x, y(s.x, s.z) - 0.4, s.z, s.r));
  }
  root.add(dunes.build(undefined, false));
  // Ghaf trees: grey trunks with wide flat-topped clay canopies.
  const trees = scatter(rng, 18, x0, x1, 5, 40);
  const trunks = new Batch();
  for (const t of trees) {
    trunks.add(new THREE.CylinderGeometry(0.16, 0.26, 2.6, 7), '#7a6550', M4(t.x, y(t.x, t.z) + 1.3 * t.s, t.z, t.r, t.s));
  }
  root.add(trunks.build());
  const crowns = new Batch();
  for (const t of trees) {
    const g = new THREE.SphereGeometry(2.2, 9, 6);
    g.scale(1.3, 0.42, 1.1);
    crowns.add(g, t.s > 1 ? '#5a8a44' : '#7aa853', M4(t.x, y(t.x, t.z) + (2.6 * t.s + 0.4), t.z, t.r, t.s));
  }
  root.add(crowns.build());
  // Oasis palm cluster near the stretch middle: taller palms, greener floor.
  const mid = (x0 + x1) / 2;
  const palms: { x: number; z: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    palms.push({ x: mid + Math.cos(a) * (10 + (i % 3) * 4), z: (i % 2 ? 14 : -15) + Math.sin(a) * 5 });
  }
  const ptrunks = new Batch();
  for (const p of palms) {
    ptrunks.add(new THREE.CylinderGeometry(0.14, 0.2, 6.5, 7), '#8a7358', M4(p.x, y(p.x, p.z) + 3.25, p.z));
  }
  root.add(ptrunks.build());
  const fronds = new Batch();
  for (const p of palms) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const g = new THREE.SphereGeometry(1.5, 7, 5);
      g.scale(1.25, 0.22, 0.5);
      fronds.add(g, i % 2 ? '#3f7a3a' : '#5a9440',
        M4(p.x + Math.cos(a) * 1.6, y(p.x, p.z) + 6.6, p.z + Math.sin(a) * 1.6, -a));
    }
    fronds.add(new THREE.SphereGeometry(0.5, 7, 6), '#8a5a20', M4(p.x, y(p.x, p.z) + 6.1, p.z));
  }
  root.add(fronds.build());
  // Dry grass tufts and half-buried stones everywhere else.
  // Crossed grass blades: two non-indexed planes merged with all attributes.
  const tuftGeo = (() => {
    const a = new THREE.PlaneGeometry(0.5, 0.55).toNonIndexed();
    a.translate(0, 0.27, 0);
    const b2 = new THREE.PlaneGeometry(0.5, 0.55).toNonIndexed();
    b2.rotateY(Math.PI / 2);
    b2.translate(0, 0.27, 0);
    const cat = (name: string): Float32Array => {
      const x = a.getAttribute(name).array as Float32Array;
      const y = b2.getAttribute(name).array as Float32Array;
      const out = new Float32Array(x.length + y.length);
      out.set(x, 0); out.set(y, x.length);
      return out;
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(cat('position'), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(cat('normal'), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(cat('uv'), 2));
    a.dispose(); b2.dispose();
    return g;
  })();
  const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide,
  }), 200);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    const c0 = new THREE.Color('#8a7a3a'), c1 = new THREE.Color('#d4b45a');
    scatter(rng, 200, x0, x1, 4, 55).forEach((s, i) => {
      e.set(0, s.r, 0); q.setFromEuler(e);
      m.compose(new THREE.Vector3(s.x, y(s.x, s.z), s.z), q, new THREE.Vector3(s.s, s.s, s.s));
      tufts.setMatrixAt(i, m);
      tufts.setColorAt(i, c.copy(c0).lerp(c1, (i * 0.618) % 1));
    });
    tufts.instanceMatrix.needsUpdate = true;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  }
  root.add(tufts);
  const stones = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.4, 0),
    new THREE.MeshStandardMaterial({ color: '#b59a78', roughness: 0.95, flatShading: true }), 24);
  {
    const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
    scatter(rng, 24, x0, x1, 6, 50).forEach((s, i) => {
      e.set(s.r, s.r * 1.3, 0); q.setFromEuler(e);
      m.compose(new THREE.Vector3(s.x, y(s.x, s.z) + 0.05, s.z), q, new THREE.Vector3(s.s, s.s * 0.7, s.s));
      stones.setMatrixAt(i, m);
    });
    stones.instanceMatrix.needsUpdate = true;
  }
  root.add(stones);
}

/** Far silhouettes: dune ridge, a needle tower, wind-catcher sails, dhows. */
function horizon(root: THREE.Group): void {
  const b = new Batch();
  for (let i = 0; i < 5; i++) {
    const g = new THREE.SphereGeometry(40, 10, 6);
    g.scale(1.8, 0.12, 0.6);
    b.add(g, i % 2 ? '#e0b96f' : '#d4a95e', M4(-140 + i * 70, -2, -190 - (i % 3) * 20));
  }
  // The needle on the skyline.
  b.add(new THREE.CylinderGeometry(0.8, 2.2, 60, 6), '#a89878', M4(60, 22, -210));
  b.add(new THREE.ConeGeometry(2.2, 12, 6), '#a89878', M4(60, 56, -210));
  for (const dx of [-90, 120]) {
    b.add(new THREE.BoxGeometry(14, 18, 10), '#c8a878', M4(dx, 4, -200));
    b.add(new THREE.BoxGeometry(16, 2, 12), '#b89868', M4(dx, 14, -200));
  }
  // Dhow sails out on the water side: small warm flecks with visible hulls.
  for (const [dx, s] of [[-40, 0.55], [30, 0.7]] as const) {
    b.add(new THREE.CylinderGeometry(0.5, 0.5, 10, 5), '#8a7a68', M4(dx, 4, -170));
    const sail = new THREE.ShapeGeometry(new THREE.Shape([
      new THREE.Vector2(0, 0), new THREE.Vector2(9 * s, 7 * s), new THREE.Vector2(0, 14 * s),
    ]));
    b.add(sail, '#e8c795', M4(dx, 1, -170, Math.PI / 2));
  }
  const mesh = b.build(undefined, false);
  mesh.castShadow = false;
  root.add(mesh);
}

// ---------- the border checkpoint ----------

function border(ctx: SceneCtx): StagedScene {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#dfc084');
  // Booth in flag colours: green roof, white walls, red band, black door.
  const booth = new Batch();
  booth.add(new THREE.BoxGeometry(3, 2.4, 2.4), '#f3e6cf', M4(-3, 1.2, -4));
  booth.add(new THREE.BoxGeometry(3.8, 0.35, 3), '#00732f', M4(-3, 2.75, -4));
  booth.add(new THREE.BoxGeometry(3.05, 0.45, 2.45), '#c8443a', M4(-3, 2.2, -4));
  booth.add(new THREE.PlaneGeometry(0.9, 1.6), '#1a1a1a', M4(-3, 0.8, -2.78));
  booth.add(new THREE.BoxGeometry(1.6, 0.15, 1.6), '#00732f', M4(-3, 0.08, -2));
  ctx.root.add(booth.build(bag));
  // Flag pole with the UAE flag: red band + green/white/black stripes.
  const flag = new Batch();
  flag.add(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 7), '#8a8f96', M4(-5.5, 2.3, -3));
  flag.add(new THREE.BoxGeometry(0.18, 1.2, 0.02), '#c8443a', M4(-5.4, 4.0, -3));
  flag.add(new THREE.BoxGeometry(1.0, 0.4, 0.02), '#00732f', M4(-4.82, 4.4, -3));
  flag.add(new THREE.BoxGeometry(1.0, 0.4, 0.02), '#fbf4e4', M4(-4.82, 4.0, -3));
  flag.add(new THREE.BoxGeometry(1.0, 0.4, 0.02), '#1a1a1a', M4(-4.82, 3.6, -3));
  ctx.root.add(flag.build(bag));
  const desk = new Batch();
  desk.add(new THREE.BoxGeometry(1.6, 0.8, 0.9), '#7a4a28', M4(2.5, 0.4, -0.5));
  ctx.root.add(desk.build(bag));
  // Barrier arm, lifting after the stamp.
  const arm = new THREE.Mesh(
    track(bag, new THREE.BoxGeometry(4.2, 0.12, 0.12)),
    track(bag, new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.8 })),
  );
  arm.position.set(0.5, 1.15, 3.5);
  ctx.root.add(arm);
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(
      track(bag, new THREE.BoxGeometry(0.4, 0.13, 0.13)),
      track(bag, new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.8 })),
    );
    stripe.position.set(-1.2 + i * 0.8, 1.15, 3.5);
    arm.add(stripe);
  }
  // Passport + stamp + ink burst.
  const passport = new THREE.Mesh(
    track(bag, new THREE.BoxGeometry(0.44, 0.06, 0.6)),
    track(bag, new THREE.MeshStandardMaterial({ color: '#23395d', roughness: 0.7 })),
  );
  passport.position.set(2.5, 3.2, 2.5);
  ctx.root.add(passport);
  const stamp = new THREE.Group();
  const stampHead = new THREE.Mesh(
    track(bag, new THREE.CylinderGeometry(0.2, 0.24, 0.3, 12)),
    track(bag, new THREE.MeshStandardMaterial({ color: '#8a2a20', roughness: 0.8 })),
  );
  const stampGrip = new THREE.Mesh(
    track(bag, new THREE.SphereGeometry(0.14, 10, 8)),
    track(bag, new THREE.MeshStandardMaterial({ color: '#c8a05e', roughness: 0.7 })),
  );
  stampGrip.position.y = 0.25;
  stamp.add(stampHead, stampGrip);
  stamp.position.set(2.5, 2.6, -0.5);
  ctx.root.add(stamp);
  const burst = new THREE.Mesh(
    track(bag, new THREE.TorusGeometry(0.3, 0.09, 8, 20)),
    track(bag, new THREE.MeshStandardMaterial({ color: '#c8443a', transparent: true, opacity: 0, roughness: 0.8 })),
  );
  burst.position.set(2.5, 0.95, -0.5);
  burst.rotation.x = -Math.PI / 2;
  ctx.root.add(burst);
  const rigs = cast(ctx, [
    { look: { base: 'sailor', coat: '#00732f', hat: '#fbf4e4', skin: '#d9a878' }, x: 2.5, z: -2, face: 0, emote: 'wave' },
    { look: { base: 'kid', coat: '#e8a83a', hat: 'none', skin: '#a06a42' }, x: 0.5, z: 3, face: -0.4 },
  ]);
  const officer = rigs[0]!;
  const traveller = rigs[1]!;
  const dur = 22;
  let stamped = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-7, 3, 10], [0, 1.5, -2], [-4, 2.2, 7], [1, 1.5, -2]),
      shot(7, 13, [4.6, 2.0, 2.2], [2.5, 0.9, -0.5], [3.4, 1.5, 0.8], [2.5, 0.9, -0.5], 40),
      shot(13, 22, [0, 4, 10], [0, 1.2, -2], [-6, 3, 8], [0, 1.2, -2]),
    ],
    begin() {
      try { ctx.sound('join'); } catch { /* decorative */ }
      ctx.say(officer!, ctx.phrase.local);
    },
    tick(t) {
      // The passport flies up, the stamp lands with an ink burst, the arm lifts.
      const fly = THREE.MathUtils.clamp((t - 2) / 3, 0, 1);
      passport.position.set(2.5, 3.2 - fly * 2.25, 2.5 - fly * 3);
      passport.rotation.y = fly * 2;
      const hit = THREE.MathUtils.clamp((t - 7) / 0.7, 0, 1);
      stamp.position.y = 2.6 - hit * 1.55 + (hit >= 1 ? Math.max(0, 1 - (t - 7.7) / 0.6) * 1.55 : 0);
      if (t > 7.7 && !stamped) {
        stamped = true;
        try { ctx.sound('stamp'); } catch { /* decorative */ }
        officer!.playEmote('namaste');
        traveller!.playEmote('cheer');
      }
      const bm = burst.material as THREE.MeshStandardMaterial;
      if (stamped) {
        const k = Math.min(1, (t - 7.7) / 1.2);
        burst.scale.setScalar(1 + k * 3);
        bm.opacity = 0.9 * (1 - k);
      }
      if (t > 12) arm.rotation.z = Math.min(1.1, (t - 12) * 0.5);
      else arm.rotation.z = 0;
    },
  });
}

export const kit: CountryKit = {
  iso: 'AE',
  land: {
    sky: { top: '#2f86d4', horizon: '#ffdfae', sun: '#ffd9a0', hour: 'golden' },
    ground: ['#e3b96f', '#c9985a'],
    road: '#b98a52',
    flora,
    horizon,
  },
  scenes: { ...scenes1, ...scenes2 },
  border,
};
