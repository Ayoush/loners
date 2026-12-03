// Lovely rounded clay animals for the India kit. Each builder returns a group
// (origin at the ground, faces +Z) plus an update for its walk/idle cycle.
// Static same-colour parts are baked into one mesh per colour (bakeInto);
// only genuinely moving parts stay separate meshes.
import * as THREE from 'three';
import { bakeInto, part } from './in-util.ts';

export interface Beast { g: THREE.Group; update(t: number, dt: number): void }

/** Leg with its origin at the top so rotation.x swings it like a pendulum. */
function leg(color: string, r: number, len: number, x: number, y: number, z: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r * 0.8, r, len, 7);
  geo.translate(0, -len / 2, 0);
  return part(geo, color, x, y, z);
}

function ball(color: string, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const geo = new THREE.SphereGeometry(r, 12, 10);
  const m = part(geo, color, x, y, z);
  m.scale.set(sx, sy, sz);
  m.updateMatrix();
  return m;
}

export function elephant(scale = 1): Beast {
  const g = new THREE.Group();
  const grey = '#8f93a3';
  const S: THREE.Mesh[] = [];
  S.push(ball(grey, 1, 0, 1.7, 0, 1, 0.95, 1.3));       // body
  S.push(ball(grey, 0.62, 0, 2.1, 1.5));                // head
  for (const sx of [-1, 1]) {                           // tusks
    const t = part(new THREE.ConeGeometry(0.07, 0.5, 6), '#f3e6cf', sx * 0.25, 1.7, 1.95);
    t.rotation.x = 2.4; t.updateMatrix(); S.push(t);
  }
  const tail = leg(grey, 0.05, 1.0, 0, 1.8, -1.35);
  tail.rotation.x = 0.25; tail.updateMatrix(); S.push(tail);
  bakeInto(g, S);
  const earG = new THREE.SphereGeometry(0.42, 10, 8);
  const earL = part(earG, '#84889a', -0.55, 2.2, 1.35);
  const earR = part(earG.clone(), '#84889a', 0.55, 2.2, 1.35);
  earL.scale.set(0.25, 1, 0.9); earR.scale.set(0.25, 1, 0.9);
  g.add(earL, earR);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.0, 2.0), new THREE.Vector3(0, 1.5, 2.3),
    new THREE.Vector3(0, 1.0, 2.15), new THREE.Vector3(0, 0.7, 2.4),
  ]);
  const trunk = part(new THREE.TubeGeometry(curve, 10, 0.15, 7), grey, 0, 0, 0);
  g.add(trunk);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.55, 0.8], [0.55, 0.8], [-0.55, -0.8], [0.55, -0.8]]) {
    const l = leg(grey, 0.24, 1.3, x, 1.3, z);
    legs.push(l); g.add(l);
  }
  g.scale.setScalar(scale);
  return {
    g,
    update(t: number) {
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 3.2 + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.5 : 0)) * 0.4; });
      trunk.rotation.x = Math.sin(t * 1.4) * 0.12;
      earL.rotation.z = 0.25 + Math.sin(t * 1.8) * 0.25;
      earR.rotation.z = -0.25 - Math.sin(t * 1.8 + 1) * 0.25;
    },
  };
}

export function elephantCalf(): Beast {
  return elephant(0.45);
}

export function tiger(scale = 1): Beast {
  const g = new THREE.Group();
  const orange = '#d9762e';
  const S: THREE.Mesh[] = [];
  S.push(ball(orange, 0.55, 0, 0.85, 0, 1, 0.95, 1.7));
  S.push(ball('#f3e6cf', 0.45, 0, 0.72, 0.1, 0.9, 0.8, 1.5));
  S.push(ball(orange, 0.34, 0, 1.15, 1.05));            // head
  S.push(ball('#f3e6cf', 0.16, 0, 1.05, 1.32));         // muzzle
  const earG = new THREE.ConeGeometry(0.1, 0.18, 5);
  S.push(part(earG, orange, -0.18, 1.45, 1.0), part(earG.clone(), orange, 0.18, 1.45, 1.0));
  for (let i = 0; i < 4; i++) {                         // back stripes, one mesh
    const s = part(new THREE.BoxGeometry(0.5, 0.06, 0.12), '#3a2a1c', 0, 1.22 - i * 0.02, 0.55 - i * 0.35);
    s.updateMatrix(); S.push(s);
  }
  bakeInto(g, S);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.3, 0.55], [0.3, 0.55], [-0.3, -0.55], [0.3, -0.55]]) {
    const l = leg(orange, 0.12, 0.75, x, 0.75, z);
    legs.push(l); g.add(l);
  }
  const tcurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.9, -0.95), new THREE.Vector3(0, 0.8, -1.4),
    new THREE.Vector3(0.1, 1.1, -1.7),
  ]);
  const tail = part(new THREE.TubeGeometry(tcurve, 8, 0.06, 6), orange, 0, 0, 0);
  g.add(tail);
  g.scale.setScalar(scale);
  return {
    g,
    update(t: number) {
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 4 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55; });
      tail.rotation.y = Math.sin(t * 2.2) * 0.4;
    },
  };
}

/** Peacock with a painted canvas tail fan: one draw call for the fan. */
export function peacock(): Beast {
  const g = new THREE.Group();
  const blue = '#1f6fd6';
  const S: THREE.Mesh[] = [];
  S.push(ball(blue, 0.3, 0, 0.45, 0, 1, 1.1, 1.2));
  const neck = part(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 8), blue, 0, 0.85, 0.15);
  neck.updateMatrix(); S.push(neck);
  S.push(ball(blue, 0.14, 0, 1.15, 0.2));
  for (let i = -1; i <= 1; i++) {
    const stalk = part(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 5), blue, i * 0.06, 1.32, 0.2);
    stalk.updateMatrix(); S.push(stalk);
  }
  const beak = part(new THREE.ConeGeometry(0.05, 0.16, 6), '#3a2a1c', 0, 1.14, 0.36);
  beak.rotation.x = Math.PI / 2; beak.updateMatrix(); S.push(beak);
  bakeInto(g, S);
  for (let i = -1; i <= 1; i++) g.add(ball('#2fa39a', 0.045, i * 0.06, 1.44, 0.2));
  // Painted fan: teal gradient with blue-gold eye spots.
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const p = c.getContext('2d')!;
  const grad = p.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, '#1e7a5a'); grad.addColorStop(1, '#7cc243');
  p.fillStyle = grad;
  p.beginPath(); p.moveTo(128, 256);
  p.arc(128, 256, 250, Math.PI * 1.22, Math.PI * 1.78); p.closePath(); p.fill();
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.24 + (i / 6) * 0.52);
    const x = 128 + Math.cos(a) * 150, y = 256 + Math.sin(a) * 150;
    p.fillStyle = '#0b3d91'; p.beginPath(); p.ellipse(x, y, 26, 36, 0, 0, 7); p.fill();
    p.fillStyle = '#2fc6d6'; p.beginPath(); p.ellipse(x, y, 15, 22, 0, 0, 7); p.fill();
    p.fillStyle = '#23395d'; p.beginPath(); p.ellipse(x, y, 6, 10, 0, 0, 7); p.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const fan = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshStandardMaterial({
      map: tex, transparent: true, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, alphaTest: 0.05,
    }));
  fan.position.set(0, 0.35, -0.5);
  fan.rotation.x = -0.12;
  g.add(fan);
  const legs: THREE.Mesh[] = [leg('#5a4632', 0.045, 0.4, -0.1, 0.4, 0), leg('#5a4632', 0.045, 0.4, 0.1, 0.4, 0)];
  legs.forEach((l) => g.add(l));
  return {
    g,
    update(t: number) {
      fan.rotation.z = Math.sin(t * 7) * 0.03;
      fan.position.y = 0.4 + Math.sin(t * 7) * 0.02;
      g.rotation.y = Math.sin(t * 0.5) * 0.35;
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 5 + i * Math.PI) * 0.3; });
    },
  };
}

export function monkey(scale = 1): Beast {
  const g = new THREE.Group();
  const brown = '#8a5a34';
  const S: THREE.Mesh[] = [];
  S.push(ball(brown, 0.32, 0, 0.55, 0, 1, 1.15, 0.95));
  S.push(ball('#d9b382', 0.2, 0, 0.42, 0.2, 1, 0.8, 0.7));
  const tcurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.5, -0.3), new THREE.Vector3(0, 0.25, -0.6),
    new THREE.Vector3(0, 0.5, -0.85), new THREE.Vector3(0, 0.8, -0.7),
  ]);
  const tail = part(new THREE.TubeGeometry(tcurve, 10, 0.045, 6), brown, 0, 0, 0);
  tail.updateMatrix(); S.push(tail);
  bakeInto(g, S);
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0.05);
  const HS: THREE.Mesh[] = [];
  HS.push(ball(brown, 0.24, 0, 0, 0));
  HS.push(ball('#d9b382', 0.13, 0, -0.05, 0.2, 1.2, 0.9, 0.6));
  const earG = new THREE.SphereGeometry(0.09, 8, 6);
  const eL = part(earG, '#d9b382', -0.23, 0.02, -0.03);
  const eR = part(earG.clone(), '#d9b382', 0.23, 0.02, -0.03);
  eL.scale.set(0.4, 1, 0.8); eR.scale.set(0.4, 1, 0.8);
  eL.updateMatrix(); eR.updateMatrix(); HS.push(eL, eR);
  bakeInto(head, HS);
  g.add(head);
  const limbs: THREE.Mesh[] = [];
  for (const [x, z, r] of [[-0.3, 0.05, 0.07], [0.3, 0.05, 0.07], [-0.18, 0, 0.08], [0.18, 0, 0.08]] as const) {
    const l = leg(brown, r, 0.5, x, z === 0 ? 0.45 : 0.6, z);
    limbs.push(l); g.add(l);
  }
  g.scale.setScalar(scale);
  return {
    g,
    update(t: number) {
      g.position.y = Math.abs(Math.sin(t * 3.4)) * 0.35;
      limbs.forEach((l, i) => { l.rotation.x = Math.sin(t * 6.8 + i * 1.7) * 0.7; });
      head.rotation.y = Math.sin(t * 1.3) * 0.5;
    },
  };
}

export function rhino(scale = 1): Beast {
  const g = new THREE.Group();
  const grey = '#7d7f88';
  const S: THREE.Mesh[] = [];
  S.push(ball(grey, 0.9, 0, 1.15, 0, 1, 0.95, 1.35));
  for (const z of [0.45, -0.45]) {
    const fold = part(new THREE.TorusGeometry(0.88, 0.07, 6, 16), '#6a6c76', 0, 1.15, z);
    fold.updateMatrix(); S.push(fold);
  }
  S.push(ball(grey, 0.5, 0, 1.25, 1.35, 0.9, 0.9, 1.1));
  const horn = part(new THREE.ConeGeometry(0.14, 0.55, 7), '#e8e0cc', 0, 1.75, 1.75);
  horn.rotation.x = -0.25; horn.updateMatrix(); S.push(horn);
  const horn2 = part(new THREE.ConeGeometry(0.09, 0.3, 7), '#e8e0cc', 0, 1.7, 1.35);
  horn2.rotation.x = -0.25; horn2.updateMatrix(); S.push(horn2);
  const earG = new THREE.ConeGeometry(0.09, 0.2, 5);
  S.push(part(earG, grey, -0.25, 1.7, 1.1), part(earG.clone(), grey, 0.25, 1.7, 1.1));
  bakeInto(g, S);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.5, 0.7], [0.5, 0.7], [-0.5, -0.7], [0.5, -0.7]]) {
    const l = leg(grey, 0.2, 0.85, x, 0.85, z);
    legs.push(l); g.add(l);
  }
  g.scale.setScalar(scale);
  return {
    g,
    update(t: number) {
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 2.4 + (i % 2 ? Math.PI : 0)) * 0.35; });
      g.rotation.z = Math.sin(t * 2.4) * 0.03;
    },
  };
}

export function camel(scale = 1): Beast {
  const g = new THREE.Group();
  const tan = '#c99a5f';
  const dark = '#b3854e';
  const S: THREE.Mesh[] = [];
  S.push(ball(tan, 0.7, 0, 1.5, 0, 1, 0.9, 1.4));
  S.push(ball(dark, 0.42, 0, 2.05, -0.1, 1, 0.9, 1));
  const ncurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.6, 0.9), new THREE.Vector3(0, 2.2, 1.2),
    new THREE.Vector3(0, 2.6, 1.05), new THREE.Vector3(0, 2.75, 1.3),
  ]);
  const neck = part(new THREE.TubeGeometry(ncurve, 10, 0.16, 7), tan, 0, 0, 0);
  neck.updateMatrix(); S.push(neck);
  S.push(ball(tan, 0.2, 0, 2.78, 1.38, 0.9, 0.9, 1.2));
  const earG = new THREE.ConeGeometry(0.06, 0.14, 5);
  S.push(part(earG, tan, -0.1, 2.92, 1.3), part(earG.clone(), tan, 0.1, 2.92, 1.3));
  const blanket = part(new THREE.BoxGeometry(0.9, 0.12, 0.8), '#c22f4a', 0, 1.95, -0.1);
  blanket.updateMatrix(); S.push(blanket);
  bakeInto(g, S);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.35, 0.6], [0.35, 0.6], [-0.35, -0.6], [0.35, -0.6]]) {
    const l = leg(dark, 0.11, 1.35, x, 1.35, z);
    legs.push(l); g.add(l);
  }
  g.scale.setScalar(scale);
  return {
    g,
    update(t: number) {
      // Pacing gait: both legs of one side together, body sways.
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 2.6 + (i < 2 ? 0 : Math.PI)) * 0.45; });
      g.rotation.z = Math.sin(t * 2.6) * 0.04;
    },
  };
}

/** Hornbill circling overhead; wings flap. */
export function hornbill(cx: number, cy: number, cz: number, r: number, speed = 0.5): Beast {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  S.push(ball('#2b2b30', 0.32, 0, 0, 0, 1, 0.9, 1.4));
  S.push(ball('#f3e6cf', 0.2, 0, 0.22, -0.25));
  const beak = part(new THREE.ConeGeometry(0.16, 0.65, 7), '#e8a13a', 0, 0.1, 0.55);
  beak.rotation.x = Math.PI / 2; beak.updateMatrix(); S.push(beak);
  bakeInto(g, S);
  // Soft clay wings: flattened spheres that read as feathers, not boards.
  const wingG = new THREE.SphereGeometry(0.7, 10, 8);
  wingG.scale(1, 0.16, 0.5);
  const wl = part(wingG, '#2b2b30', -0.75, 0.1, -0.1);
  const wr = part(wingG.clone(), '#2b2b30', 0.75, 0.1, -0.1);
  g.add(wl, wr);
  return {
    g,
    update(t: number) {
      const a = t * speed;
      g.position.set(cx + Math.cos(a) * r, cy + Math.sin(t * 0.7) * 0.6, cz + Math.sin(a) * r);
      g.rotation.y = -a;
      const f = Math.sin(t * 9) * 0.55;
      wl.rotation.z = 0.15 + f; wr.rotation.z = -0.15 - f;
    },
  };
}

/** White egret wading; dips its head now and then. */
export function egret(): Beast {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [ball('#f7f7f2', 0.2, 0, 0.55, 0, 1, 0.9, 1.3)];
  bakeInto(g, S);
  const ncurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.6, 0.2), new THREE.Vector3(0, 0.9, 0.28),
    new THREE.Vector3(0, 1.05, 0.22), new THREE.Vector3(0, 1.1, 0.38),
  ]);
  const neck = part(new THREE.TubeGeometry(ncurve, 8, 0.05, 6), '#f7f7f2', 0, 0, 0);
  g.add(neck);
  const beak = part(new THREE.ConeGeometry(0.04, 0.25, 6), '#e8a13a', 0, 1.1, 0.52);
  beak.rotation.x = Math.PI / 2;
  g.add(beak);
  const legs: THREE.Mesh[] = [leg('#3a3a3a', 0.025, 0.5, -0.07, 0.5, 0), leg('#3a3a3a', 0.025, 0.5, 0.07, 0.5, 0)];
  legs.forEach((l) => g.add(l));
  return {
    g,
    update(t: number) {
      const dip = Math.max(0, Math.sin(t * 0.6)) ** 3;
      neck.rotation.x = dip * 0.7;
      beak.position.y = 1.1 - dip * 0.35;
      g.rotation.y = Math.sin(t * 0.23) * 0.8;
    },
  };
}
