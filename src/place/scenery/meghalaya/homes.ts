import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import { mergeGeos } from '../kit/scope.ts';
import { barkTex, thatchTex, weaveTex } from '../common.ts';
import type { MegaCtx } from '../meghalaya.ts';

// Stone path, monoliths, stilt houses, rain shrine, churning stones, lanterns.
export function buildHomes(
  ctx: MegaCtx,
  pathSegs: [number, number, number, number][],
  stories: { x: number; z: number; y: number; storyIndex: number }[],
): void {
  const { scope, height, block } = ctx;
  const rnd = mulberry32(3005);
  // ---- Stone-paved path from the arena to bridge, monoliths, houses, shrine.
  {
    const stones: THREE.Matrix4[] = [];
    for (const s of pathSegs) {
      const len = Math.hypot(s[2] - s[0], s[3] - s[1]);
      const n = Math.floor(len / 0.95);
      for (let i = 0; i <= n; i++) {
        const t = i / Math.max(1, n);
        const x = s[0] + (s[2] - s[0]) * t + (rnd() - 0.5) * 0.5;
        const z = s[1] + (s[3] - s[1]) * t + (rnd() - 0.5) * 0.5;
        if (Math.hypot(x, z) < 19.4) continue;
        const sc = 0.55 + rnd() * 0.4;
        stones.push(new THREE.Matrix4().compose(
          new THREE.Vector3(x, height(x, z) + 0.04, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 3, 0)),
          new THREE.Vector3(sc, 1, sc * (0.7 + rnd() * 0.4)),
        ));
      }
    }
    const im = new THREE.InstancedMesh(scope.track(new THREE.CylinderGeometry(0.5, 0.55, 0.1, 7)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#8d8a7e', roughness: 0.95 })), Math.max(1, stones.length));
    im.count = stones.length;
    stones.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = true;
    scope.add(im);
    scope.track(im);
  }

  // ---- Khasi monoliths: rough standing stones with a flat table stone.
  {
    const geos: THREE.BufferGeometry[] = [];
    const cx = -24, cz = -16, gy = height(cx, cz);
    const sizes: [number, number, number][] = [[0, 0, 3.2], [-1.7, 0.3, 2.3], [1.7, 0.4, 2.1], [-3.1, 0.9, 1.6], [3.2, 1.0, 1.5]];
    const rc = new THREE.Color(), mossC = new THREE.Color('#4a6a34');
    const rough = (w: number, h: number, d: number, ox: number, oz: number, ry: number): void => {
      const g = new THREE.BoxGeometry(w, h, d, 2, 4, 2);
      const p = g.attributes.position as THREE.BufferAttribute;
      const rr = mulberry32(Math.floor(ox * 91 + oz * 57 + h * 13));
      for (let v = 0; v < p.count; v++) {
        p.setXYZ(v,
          p.getX(v) + (rr() - 0.5) * 0.14,
          p.getY(v) + (rr() - 0.5) * 0.1,
          p.getZ(v) + (rr() - 0.5) * 0.14);
      }
      g.computeVertexNormals();
      const col = new Float32Array(p.count * 3);
      for (let v = 0; v < p.count; v++) {
        const m = Math.max(0, p.getY(v) / h + 0.4) * 0.5 + rr() * 0.2;
        rc.set('#8f8b80').lerp(mossC, Math.min(1, m));
        col[v * 3] = rc.r; col[v * 3 + 1] = rc.g; col[v * 3 + 2] = rc.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.rotateY(ry);
      g.translate(cx + ox, gy + h / 2 - 0.12, cz + oz);
      geos.push(g);
    };
    sizes.forEach(([ox, oz, h], i) => rough(0.95, h, 0.65, ox, oz, 0.25 + i * 0.14));
    rough(2.4, 0.32, 1.0, 0, 2.1, 0.1); // table stone
    const m = new THREE.Mesh(scope.track(mergeGeos(geos)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
    m.castShadow = true; m.receiveShadow = true;
    scope.add(m);
    block(cx, cz, 2.6);
  }

  // ---- Three bamboo stilt houses: woven walls, closed thatch gables, verandah.
  {
    const wood: THREE.BufferGeometry[] = [];
    const weave: THREE.BufferGeometry[] = [];
    const thatch: THREE.BufferGeometry[] = [];
    const dark: THREE.BufferGeometry[] = [];
    const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, ry: number): void => {
      g.rotateY(ry); g.translate(x, y, z); list.push(g);
    };
    const house = (x: number, z: number, ry: number, s: number): void => {
      const gy = height(x, z);
      const cos = Math.cos(ry), sin = Math.sin(ry);
      const L = (lx: number, lz: number): [number, number] => [x + lx * cos - lz * sin, z + lx * sin + lz * cos];
      for (const [ox, oz] of [[-1.8, -1.2], [0, -1.2], [1.8, -1.2], [-1.8, 1.2], [0, 1.2], [1.8, 1.2]] as const) {
        const [wx, wz] = L(ox * s, oz * s);
        put(wood, new THREE.BoxGeometry(0.22 * s, 1.7 * s, 0.22 * s), wx, gy + 0.85 * s, wz, ry);
      }
      const [fx, fz] = L(0, 0);
      put(wood, new THREE.BoxGeometry(4.4 * s, 0.18 * s, 3.2 * s), fx, gy + 1.75 * s, fz, ry);
      put(weave, new THREE.BoxGeometry(4.0 * s, 2.0 * s, 2.8 * s), fx, gy + 2.85 * s, fz, ry);
      const [dx, dz] = L(0, 1.45 * s); // door on the front face
      const door = new THREE.BoxGeometry(0.8 * s, 1.5 * s, 0.06);
      door.rotateY(ry); door.translate(dx, gy + 2.6 * s, dz); dark.push(door);
      const [wx2, wz2] = L(1.2 * s, 1.45 * s);
      const win = new THREE.BoxGeometry(0.7 * s, 0.6 * s, 0.06);
      win.rotateY(ry); win.translate(wx2, gy + 3.2 * s, wz2); dark.push(win);
      // Thatch: wide slabs meeting at the ridge with a cap, eaves overhanging both sides.
      for (const q of [-1, 1]) {
        const [rx, rz] = L(0, q * 0.95 * s);
        const roof = new THREE.BoxGeometry(5.2 * s, 0.14 * s, 2.5 * s);
        roof.rotateX(q * 0.62); roof.rotateY(ry); roof.translate(rx, gy + 4.45 * s, rz);
        thatch.push(roof);
      }
      const [capx, capz] = L(0, 0);
      const cap = new THREE.BoxGeometry(5.3 * s, 0.16 * s, 0.5 * s);
      cap.rotateY(ry); cap.translate(capx, gy + 5.2 * s, capz);
      thatch.push(cap);
      // Gable infill: woven triangles closing both ends under the ridge.
      for (const q of [-1, 1]) {
        const [gx, gz] = L(0, q * 1.38 * s);
        const shape = new THREE.Shape();
        shape.moveTo(-2.0 * s, 0); shape.lineTo(2.0 * s, 0); shape.lineTo(0, 1.35 * s);
        shape.closePath();
        const tri = new THREE.ShapeGeometry(shape);
        tri.rotateY(ry + (q < 0 ? Math.PI : 0));
        tri.translate(gx, gy + 3.85 * s, gz);
        weave.push(tri);
      }
      // Verandah: front platform, rail and ladder.
      const [vx, vz] = L(0, 2.5 * s);
      put(wood, new THREE.BoxGeometry(3.6 * s, 0.12 * s, 1.2 * s), vx, gy + 1.7 * s, vz, ry);
      const [ex, ez] = L(0, 3.05 * s);
      put(wood, new THREE.BoxGeometry(3.6 * s, 0.08 * s, 0.08 * s), ex, gy + 2.5 * s, ez, ry);
      for (const q of [-1.7, 1.7]) {
        const [px, pz] = L(q * s, 3.05 * s);
        put(wood, new THREE.BoxGeometry(0.1 * s, 0.9 * s, 0.1 * s), px, gy + 2.1 * s, pz, ry);
      }
      const [lx, lz] = L(1.2 * s, 3.7 * s);
      const lad = new THREE.BoxGeometry(0.7 * s, 2.2 * s, 0.1 * s);
      lad.rotateX(0.28); lad.rotateY(ry); lad.translate(lx, gy + 0.9 * s, lz);
      wood.push(lad);
      block(x, z, 3.2 * s);
    };
    house(-28, 6, 1.1, 1.15);
    house(14, -33, -0.2, 1.0);
    house(30, -10, -0.8, 1.0);
    const woodMesh = new THREE.Mesh(scope.track(mergeGeos(wood)), scope.track(new THREE.MeshStandardMaterial({ map: scope.track(barkTex()), roughness: 0.9 })));
    woodMesh.castShadow = true; woodMesh.receiveShadow = true;
    scope.add(woodMesh);
    const weaveMesh = new THREE.Mesh(scope.track(mergeGeos(weave)), scope.track(new THREE.MeshStandardMaterial({ map: scope.track(weaveTex()), roughness: 0.95, side: THREE.DoubleSide })));
    weaveMesh.castShadow = true; weaveMesh.receiveShadow = true;
    scope.add(weaveMesh);
    const thatchMesh = new THREE.Mesh(scope.track(mergeGeos(thatch)), scope.track(new THREE.MeshStandardMaterial({ map: scope.track(thatchTex()), roughness: 1 })));
    thatchMesh.castShadow = true;
    scope.add(thatchMesh);
    const darkMesh = new THREE.Mesh(scope.track(mergeGeos(dark)), scope.track(new THREE.MeshStandardMaterial({ color: '#1c130c', roughness: 1 })));
    scope.add(darkMesh);
  }

  // ---- Rain shrine (story 1): basin stone that catches drips, knup shield.
  {
    const bx = -6, bz = 30, gy = height(bx, bz);
    const basin = new THREE.Mesh(scope.track(new THREE.CylinderGeometry(0.7, 0.55, 0.5, 10)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#7a766a', roughness: 0.95 })));
    basin.position.set(bx, gy + 0.25, bz);
    basin.castShadow = true; basin.receiveShadow = true;
    scope.add(basin);
    const wat = new THREE.Mesh(scope.track(new THREE.CircleGeometry(0.55, 14)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#3f6a72', roughness: 0.1 })));
    wat.rotation.x = -Math.PI / 2;
    wat.position.set(bx, gy + 0.52, bz);
    scope.add(wat);
    const post = new THREE.Mesh(scope.track(new THREE.CylinderGeometry(0.07, 0.09, 1.6, 7)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.85 })));
    post.position.set(bx + 1.1, gy + 0.8, bz + 0.3);
    post.castShadow = true;
    scope.add(post);
    const knup = new THREE.Mesh(scope.track(new THREE.SphereGeometry(0.55, 12, 6, 0, Math.PI * 2, 0, 1.1)),
      scope.track(new THREE.MeshStandardMaterial({ map: scope.track(weaveTex()), roughness: 0.95, side: THREE.DoubleSide })));
    knup.scale.set(1, 0.45, 1);
    knup.position.set(bx + 1.1, gy + 1.75, bz + 0.3);
    knup.rotation.z = 0.25;
    knup.castShadow = true;
    scope.add(knup);
    block(bx, bz, 1.4);
  }

  // ---- Churning stones (story 3): a pittu tower beside a carved ocean disc.
  {
    const gx = -13, gz = -19.5, gy = height(gx, gz);
    const tower: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const r = 0.42 - i * 0.035;
      const g = new THREE.CylinderGeometry(r, r * 1.04, 0.16, 10);
      g.translate(gx + (rnd() - 0.5) * 0.06, gy + 0.08 + i * 0.165, gz + (rnd() - 0.5) * 0.06);
      tower.push(g);
    }
    const tm = new THREE.Mesh(scope.track(mergeGeos(tower)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#8d8a7e', roughness: 0.95 })));
    tm.castShadow = true; tm.receiveShadow = true;
    scope.add(tm);
    const disc = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!;
      g.fillStyle = '#9a9484'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#4a3a28'; g.lineWidth = 4;
      g.beginPath();
      for (let a = 0; a < Math.PI * 6; a += 0.1) {
        const r = 4 + a * 3;
        const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r * 0.7;
        if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    scope.track(disc);
    const dm = new THREE.Mesh(scope.track(new THREE.CylinderGeometry(0.8, 0.85, 0.14, 16)),
      scope.track(new THREE.MeshStandardMaterial({ map: disc, roughness: 0.95 })));
    dm.position.set(gx + 1.5, gy + 0.07, gz + 0.6);
    dm.receiveShadow = true;
    scope.add(dm);
    block(gx, gz, 1.2);
  }

  // ---- Story lanterns: carved post, engraved plaque, paper lantern mesh.
  // Story 0 stands at the near end of the root bridge.
  {
    const plaqueTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 80;
      const g = c.getContext('2d')!;
      g.fillStyle = '#7a5228'; g.fillRect(0, 0, 128, 80);
      g.strokeStyle = '#e8d0a0'; g.lineWidth = 3;
      g.strokeRect(8, 8, 112, 64);
      g.beginPath();
      for (let x = 16; x <= 112; x += 12) { g.moveTo(x, 14); g.lineTo(128 - x, 66); }
      g.stroke();
      g.fillStyle = '#f2e2b8';
      for (let i = 0; i < 3; i++) g.fillRect(28, 28 + i * 12, 72 - i * 14, 4);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    scope.track(plaqueTex);
    const ribTex = (() => {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const g = c.getContext('2d')!;
      g.fillStyle = '#ffdba8'; g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(150,90,40,0.55)';
      for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 2, 64);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(0, 0, 64, 8);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    scope.track(ribTex);
    const posts: THREE.BufferGeometry[] = [];
    const plaques: THREE.BufferGeometry[] = [];
    const lamps: THREE.BufferGeometry[] = [];
    const marks: [number, number, number][] = [
      [9.5, -21.5, 0], [-4, 28, 1], [-24.5, 8.5, 2], [-11, -18, 3],
    ];
    for (const [mx, mz, si] of marks) {
      const gy = height(mx, mz);
      const yaw = Math.atan2(-mx, -mz);
      const post = new THREE.CylinderGeometry(0.09, 0.13, 2.0, 8);
      post.translate(mx, gy + 1.0, mz);
      posts.push(post);
      for (let i = 0; i < 3; i++) {
        const ringM = new THREE.TorusGeometry(0.115, 0.02, 6, 12);
        ringM.rotateX(Math.PI / 2);
        ringM.translate(mx, gy + 0.6 + i * 0.35, mz);
        posts.push(ringM);
      }
      const arm = new THREE.BoxGeometry(0.08, 0.08, 0.7);
      arm.rotateY(yaw);
      arm.translate(mx, gy + 1.95, mz);
      arm.translate(Math.cos(yaw) * 0.3, 0, -Math.sin(yaw) * 0.3);
      posts.push(arm);
      const board = new THREE.BoxGeometry(0.85, 0.52, 0.07);
      board.rotateY(yaw);
      board.translate(mx, gy + 1.42, mz);
      plaques.push(board);
      const lamp = new THREE.SphereGeometry(0.24, 12, 10);
      lamp.scale(1, 1.3, 1);
      lamp.translate(mx + Math.cos(yaw) * 0.55, gy + 1.72, mz - Math.sin(yaw) * 0.55);
      lamps.push(lamp);
      stories.push({ x: mx, z: mz, y: gy + 1.4, storyIndex: si });
    }
    const postMesh = new THREE.Mesh(scope.track(mergeGeos(posts)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#5e3a1e', roughness: 0.75 })));
    postMesh.castShadow = true;
    scope.add(postMesh);
    const plaqueMesh = new THREE.Mesh(scope.track(mergeGeos(plaques)),
      scope.track(new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.8 })));
    scope.add(plaqueMesh);
    const lampMat = scope.track(new THREE.MeshStandardMaterial({
      map: ribTex, emissive: '#ff9c46', emissiveMap: ribTex, emissiveIntensity: 1.15,
      roughness: 0.6, side: THREE.DoubleSide,
    }));
    const lampMesh = new THREE.Mesh(scope.track(mergeGeos(lamps)), lampMat);
    scope.add(lampMesh);
    scope.onUpdate((t) => { lampMat.emissiveIntensity = 1.1 + Math.sin(t * 2.1) * 0.18; });
  }
}
