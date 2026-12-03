import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import { mergeGeos } from '../kit/scope.ts';
import type { MegaCtx } from '../meghalaya.ts';

// Living root bridge over the south stream at x = 0: braided aerial roots
// grown between two rubber figs, arched deck, two handrails, hanging rootlets.
export const BRIDGE_X = 0;
export const DECK_A = -25; // near (north) end
export const DECK_B = -35; // far (south) end

export function buildBridge(ctx: MegaCtx): void {
  const { scope, height, block } = ctx;
  const rnd = mulberry32(77);
  const bx = BRIDGE_X;
  const yA = height(bx, DECK_A + 1);
  const yB = height(bx, DECK_B - 1);
  const midY = Math.max(yA, yB) + 1.6;
  const deckY = (f: number): number => (yA + yB) / 2 + 0.15 + Math.sin(f * Math.PI) * (midY - (yA + yB) / 2);

  // Braided aerial roots: deck strands, handrails, anchors. Merged to 1 draw.
  const tubes: THREE.BufferGeometry[] = [];
  const moss = new THREE.Color('#4a7030');
  const bark = new THREE.Color('#5e4126');
  const tmp = new THREE.Color();
  const paint = (g: THREE.BufferGeometry, mossiness: number, seed: number): void => {
    const r = mulberry32(seed);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const n = 0.5 + 0.5 * Math.sin(p.getX(i) * 2.1 + seed + p.getY(i) * 3.2) * Math.sin(p.getZ(i) * 1.7);
      tmp.copy(bark).lerp(moss, Math.min(1, mossiness * (0.4 + n) + r() * 0.12));
      const v = 0.85 + r() * 0.3;
      col[i * 3] = tmp.r * v; col[i * 3 + 1] = tmp.g * v; col[i * 3 + 2] = tmp.b * v;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tubes.push(g);
  };
  const strand = (
    pts: THREE.Vector3[], radius: number, mossiness: number, seed: number, segs = 14,
  ): void => {
    paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, radius, 6), mossiness, seed);
  };
  // Deck: 22 twisting strands braided across the 10 m gap, 1.6 m wide.
  for (let i = 0; i < 22; i++) {
    const f = i / 21;
    const lat = (f - 0.5) * 1.6;
    const ph = rnd() * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      pts.push(new THREE.Vector3(
        bx + lat * (1 - 0.25 * Math.sin(t * Math.PI)) + Math.sin(t * 5 + ph) * 0.22,
        deckY(t) - 0.1 + Math.cos(t * 4 + ph) * 0.09,
        DECK_A + t * (DECK_B - DECK_A),
      ));
    }
    strand(pts, 0.06 + rnd() * 0.06, 0.35, 100 + i, 18);
  }
  // Handrails: 9 strands per side, rising from the deck toward the fig limbs.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const h = 1.0 + (i / 8) * 0.9;
      const ph = rnd() * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        pts.push(new THREE.Vector3(
          bx + s * (0.85 + (i % 3) * 0.08) + Math.sin(t * 6 + ph) * 0.12,
          deckY(t) + 0.06 + h * Math.sin(t * Math.PI),
          DECK_A + t * (DECK_B - DECK_A),
        ));
      }
      strand(pts, 0.04 + rnd() * 0.04, 0.3, 300 + s * 50 + i, 16);
    }
  }
  // Anchor roots: cables from each fig base fanning into its own bank, away from the deck.
  const figs = [new THREE.Vector3(-3.6, height(-3.6, -24.2), -24.2), new THREE.Vector3(3.6, height(3.6, -35.8), -35.8)];
  figs.forEach((fig, fi) => {
    const away = fi === 0 ? 2.12 : -1.02; // away from the deck, into the bank
    for (let i = 0; i < 8; i++) {
      const a = away + ((i / 7) - 0.5) * Math.PI * 1.3;
      const gx = fig.x + Math.cos(a) * (2 + rnd() * 2.5);
      const gz = fig.z + Math.sin(a) * (2 + rnd() * 2.5);
      strand([
        new THREE.Vector3(fig.x, fig.y + 1.6 + rnd(), fig.z),
        new THREE.Vector3((fig.x + gx) / 2 + (rnd() - 0.5), fig.y + 0.7, (fig.z + gz) / 2),
        new THREE.Vector3(gx, height(gx, gz) + 0.05, gz),
      ], 0.07 + rnd() * 0.07, 0.35, 500 + fi * 20 + i, 10);
    }
  });
  const roots = new THREE.Mesh(scope.track(mergeGeos(tubes)), scope.track(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, metalness: 0,
  })));
  roots.castShadow = true; roots.receiveShadow = true;
  scope.add(roots);

  // Stone slabs set into the root deck.
  const slabs: THREE.Matrix4[] = [];
  const slabCols: THREE.Color[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    slabs.push(new THREE.Matrix4().compose(
      new THREE.Vector3(bx + (rnd() - 0.5) * 0.3, deckY(t) + 0.02, DECK_A + t * (DECK_B - DECK_A)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (rnd() - 0.5) * 0.3, 0)),
      new THREE.Vector3(0.95 + rnd() * 0.25, 1, 0.62 + rnd() * 0.15),
    ));
    const v = 0.62 + rnd() * 0.2;
    slabCols.push(new THREE.Color(v * 0.95, v * 0.93, v * 0.85));
  }
  const slabInst = new THREE.InstancedMesh(scope.track(new THREE.BoxGeometry(1.15, 0.14, 0.85)),
    scope.track(new THREE.MeshStandardMaterial({ color: '#8a877c', roughness: 0.95 })), slabs.length);
  slabs.forEach((m, i) => { slabInst.setMatrixAt(i, m); slabInst.setColorAt(i, slabCols[i]!); });
  slabInst.instanceMatrix.needsUpdate = true;
  if (slabInst.instanceColor) slabInst.instanceColor.needsUpdate = true;
  slabInst.receiveShadow = true;
  scope.add(slabInst);
  scope.track(slabInst);

  // Hanging rootlets under the deck and rails.
  const lets: THREE.Matrix4[] = [];
  for (let i = 0; i < 80; i++) {
    const t = rnd();
    const side = rnd() < 0.72 ? 0 : (rnd() < 0.5 ? -1 : 1);
    const len = 0.5 + rnd() * 1.3;
    lets.push(new THREE.Matrix4().compose(
      new THREE.Vector3(bx + side * 0.9 + (rnd() - 0.5) * 0.5, deckY(t) - 0.1 - len / 2, DECK_A + t * (DECK_B - DECK_A)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.15, 0, (rnd() - 0.5) * 0.15)),
      new THREE.Vector3(1, len, 1),
    ));
  }
  const letGeo = scope.track(new THREE.CylinderGeometry(0.015, 0.035, 1, 5));
  const letInst = new THREE.InstancedMesh(letGeo,
    scope.track(new THREE.MeshStandardMaterial({ color: '#6a4c2c', roughness: 0.95 })), lets.length);
  lets.forEach((m, i) => letInst.setMatrixAt(i, m));
  letInst.instanceMatrix.needsUpdate = true;
  scope.add(letInst);
  scope.track(letInst);

  // Moss cushions on the deck edges.
  const mossy: THREE.Matrix4[] = [];
  for (let i = 0; i < 44; i++) {
    const t = rnd();
    mossy.push(new THREE.Matrix4().compose(
      new THREE.Vector3(bx + (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 0.4), deckY(t) + 0.02, DECK_A + t * (DECK_B - DECK_A)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 3, 0)),
      new THREE.Vector3(0.5 + rnd() * 0.8, 0.35 + rnd() * 0.3, 0.5 + rnd() * 0.8),
    ));
  }
  const mossInst = new THREE.InstancedMesh(scope.track(new THREE.IcosahedronGeometry(0.16, 1)),
    scope.track(new THREE.MeshStandardMaterial({ color: '#3f7030', roughness: 1 })), mossy.length);
  mossy.forEach((m, i) => mossInst.setMatrixAt(i, m));
  mossInst.instanceMatrix.needsUpdate = true;
  scope.add(mossInst);
  scope.track(mossInst);

  // Feet stay off the living deck; the bank figs are solid.
  block(bx, DECK_A + 0.6, 1.4);
  block(bx, DECK_B - 0.6, 1.4);
  block(bx, (DECK_A + DECK_B) / 2, 1.3);
}
