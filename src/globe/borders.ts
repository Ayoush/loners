import * as THREE from 'three';
import {
  countryContains, indexCountries, latLonToVec3, nearLabel,
  type CountryGeo, type CountryIndex,
} from './geo.ts';
import { COUNTRIES } from '../shared/world.ts';

const OPEN = new Set(COUNTRIES.map((c) => c.iso));

// All country borders as ONE LineSegments geometry plus India's outline as a
// permanent warm-marigold ribbon. Both ride the displaced surface (subdivided
// so no segment spans more than 0.5 deg) and fade out toward the limb.

const LINE_VERT = /* glsl */ `
attribute vec3 aNormal;
varying float vFace;
uniform vec3 camPos;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 wn = normalize(mat3(modelMatrix) * aNormal);
  vFace = dot(wn, normalize(camPos - w.xyz));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const LINE_FRAG = /* glsl */ `
precision highp float;
varying float vFace;
uniform vec3 uColor;
uniform float uOpacity;
void main() {
  // Discard back-facing and limb fragments instead of floating past the edge.
  if (vFace < 0.02) discard;
  float a = uOpacity * smoothstep(0.02, 0.18, vFace);
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const RIBBON_VERT = /* glsl */ `
attribute vec3 aNormal;
varying float vFace;
varying vec3 vWorld;
uniform vec3 camPos;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vec3 wn = normalize(mat3(modelMatrix) * aNormal);
  vFace = dot(wn, normalize(camPos - w.xyz));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const RIBBON_FRAG = /* glsl */ `
precision highp float;
varying float vFace;
varying vec3 vWorld;
uniform vec3 uColor;
uniform vec3 camPos;
void main() {
  if (vFace < 0.02) discard;
  vec3 n = normalize(vWorld);
  vec3 v = normalize(camPos - vWorld);
  float a = smoothstep(0.02, 0.18, vFace);
  // Slight lift toward the camera side so the ribbon reads over bright snow.
  vec3 col = uColor * (0.85 + 0.3 * max(dot(n, v), 0.0));
  gl_FragColor = vec4(col, a * 0.98);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function sstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Insert intermediate lat/lon points so no segment spans more than maxDeg. */
function subdivide(lonLat: [number, number][], maxDeg = 0.5): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < lonLat.length; i++) {
    const p = lonLat[i]!;
    out.push(p);
    const q = lonLat[(i + 1) % lonLat.length]!;
    const dLon = Math.abs(q[0] - p[0]), dLat = Math.abs(q[1] - p[1]);
    const span = Math.max(dLon, dLat);
    if (span > maxDeg) {
      const n = Math.ceil(span / maxDeg);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        // Lerp longitude the short way around the antimeridian.
        let dl = q[0] - p[0];
        if (dl > 180) dl -= 360;
        else if (dl < -180) dl += 360;
        let lo = p[0] + dl * t;
        if (lo > 180) lo -= 360;
        else if (lo < -180) lo += 360;
        out.push([lo, p[1] + (q[1] - p[1]) * t]);
      }
    }
  }
  return out;
}

function lineMaterial(color: number, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      camPos: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: LINE_VERT, fragmentShader: LINE_FRAG,
    transparent: true, depthWrite: false, depthTest: false, // shader already hides the far side
  });
}

export class Borders {
  readonly group = new THREE.Group();
  readonly list: CountryIndex[];
  private lineMat: THREE.ShaderMaterial;
  private indiaMat: THREE.ShaderMaterial;
  private indiaRibbon: THREE.Mesh | null = null;
  private hoverLine: THREE.LineSegments;
  private hoverMat: THREE.LineBasicMaterial;
  private hoverIso: string | null = null;
  private focusLine: THREE.LineSegments;
  private focusMat: THREE.LineBasicMaterial;
  private focusIso: string | null = null;
  private radiusAt: (lat: number, lon: number) => number;
  private zoomT = 0;
  label: HTMLDivElement;

  constructor(countries: CountryGeo[], radiusAt: (lat: number, lon: number) => number, parent: HTMLElement) {
    this.radiusAt = radiusAt;
    this.list = indexCountries(countries);
    const pos: number[] = [];
    const nrm: number[] = [];
    const a = new THREE.Vector3();
    for (const c of this.list) {
      for (const poly of c.polys) for (const ring of poly) {
        const sub = subdivide(ring as [number, number][]);
        const pts: THREE.Vector3[] = [];
        for (const p of sub) {
          latLonToVec3(p[1], p[0], radiusAt(p[1], p[0]) + 0.0015, a);
          pts.push(a.clone());
        }
        for (let i = 0; i < pts.length; i++) {
          const p0 = pts[i]!, p1 = pts[(i + 1) % pts.length]!;
          if (p0.distanceToSquared(p1) < 1e-12) continue;
          pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
          const n0 = p0.clone().normalize(), n1 = p1.clone().normalize();
          nrm.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aNormal', new THREE.Float32BufferAttribute(nrm, 3));
    this.lineMat = lineMaterial(0xfbf4e4, 0.0);
    const lines = new THREE.LineSegments(g, this.lineMat);
    lines.frustumCulled = false;
    lines.renderOrder = 5;
    lines.visible = false; // no border lines: only hover and focus glows
    this.group.add(lines);

    // India's outline: every ring of every polygon (mainland, Kashmir,
    // Ladakh, Arunachal, Andaman + Lakshadweep islands), drawn as a ribbon.
    const india = this.list.find((c) => c.iso === 'IN');
    this.indiaMat = new THREE.ShaderMaterial({
      uniforms: {
        camPos: { value: new THREE.Vector3() },
        uColor: { value: new THREE.Color(0xf2a33a) },
      },
      vertexShader: RIBBON_VERT, fragmentShader: RIBBON_FRAG,
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    });
    if (india) {
      const rp: number[] = [];
      const rn: number[] = [];
      const idx: number[] = [];
      const W = 0.0011; // half-width of the ribbon in globe units
      const P = new THREE.Vector3(), Q = new THREE.Vector3(), S = new THREE.Vector3(), Nv = new THREE.Vector3();
      let base = 0;
      for (const poly of india.polys) for (const ring of poly) {
        const sub = subdivide(ring as [number, number][]);
        const n = sub.length;
        if (n < 2) continue;
        for (let i = 0; i < n; i++) {
          const p = sub[i]!;
          latLonToVec3(p[1], p[0], radiusAt(p[1], p[0]) + 0.0016, P);
          const q = sub[(i + 1) % n]!;
          latLonToVec3(q[1], q[0], radiusAt(q[1], q[0]) + 0.0016, Q);
          S.copy(Q).sub(P);
          Nv.copy(P).normalize();
          // Side vector lies on the surface, perpendicular to the segment.
          const side = new THREE.Vector3().crossVectors(S, Nv);
          if (side.lengthSq() < 1e-14) side.set(1, 0, 0);
          side.normalize().multiplyScalar(W);
          rp.push(P.x - side.x, P.y - side.y, P.z - side.z, P.x + side.x, P.y + side.y, P.z + side.z);
          const nn = P.clone().normalize();
          rn.push(nn.x, nn.y, nn.z, nn.x, nn.y, nn.z);
          const b0 = base + i * 2, b1 = base + ((i + 1) % n) * 2;
          idx.push(b0, b0 + 1, b1, b0 + 1, b1 + 1, b1);
        }
        base += n * 2;
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
      rg.setAttribute('aNormal', new THREE.Float32BufferAttribute(rn, 3));
      rg.setIndex(idx);
      const ribbon = new THREE.Mesh(rg, this.indiaMat);
      ribbon.frustumCulled = false;
      ribbon.renderOrder = 6;
      ribbon.visible = false; // only while India is focused
      this.group.add(ribbon);
      this.indiaRibbon = ribbon;
    }

    // Soft warm outline for the focused open country (hover uses hoverLine).
    this.focusMat = new THREE.LineBasicMaterial({
      color: 0xffd27a, transparent: true, opacity: 0.55, depthWrite: false,
    });
    this.focusLine = new THREE.LineSegments(new THREE.BufferGeometry(), this.focusMat);
    this.focusLine.visible = false;
    this.focusLine.frustumCulled = false;
    this.group.add(this.focusLine);

    this.hoverMat = new THREE.LineBasicMaterial({
      color: 0xffd27a, transparent: true, opacity: 0.95, depthWrite: false,
    });
    this.hoverLine = new THREE.LineSegments(new THREE.BufferGeometry(), this.hoverMat);
    this.hoverLine.visible = false;
    this.hoverLine.frustumCulled = false;
    this.group.add(this.hoverLine);

    this.label = document.createElement('div');
    this.label.className = 'globe-country-label';
    this.label.hidden = true;
    parent.appendChild(this.label);
  }

  /** Per-frame: feed the camera position for limb fading. */
  setCam(cam: THREE.Vector3): void {
    (this.lineMat.uniforms.camPos as THREE.IUniform).value.copy(cam);
    (this.indiaMat.uniforms.camPos as THREE.IUniform).value.copy(cam);
  }

  /** More visible as you zoom in (t = 0 far .. 1 close). */
  setZoom(t: number): void {
    this.zoomT = t;
    (this.lineMat.uniforms.uOpacity as THREE.IUniform).value = 0.22 + 0.6 * t;
    // A warm hover outline only for open countries, and only zoomed in.
    const iso = this.hoverIso;
    this.hoverLine.visible = !!iso && OPEN.has(iso) && t > 0.22;
  }

  pick(lat: number, lon: number): CountryIndex | null {
    // Microstates first at data-slop range, so St Peter's beats Italy's coarse ring;
    // exact rings decide Rome itself, and the 0.8 deg rule still catches mid-ocean taps.
    for (const c of this.list) {
      if (nearLabel(c, lat, lon, 0.05)) return c;
    }
    for (const c of this.list) {
      if (countryContains(c, lat, lon)) return c;
    }
    return null;
  }

  byIso(iso: string): CountryIndex | undefined {
    return this.list.find((c) => c.iso === iso);
  }

  /** Line segments for one country's outline (islands stay separate). */
  private outlineFor(c: CountryIndex, lift: number): number[] {
    const pos: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const poly of c.polys) for (const ring of poly) {
      const sub = subdivide(ring as [number, number][], 1.0);
      for (let i = 0; i < sub.length; i++) {
        const p0 = sub[i]!, p1 = sub[(i + 1) % sub.length]!;
        latLonToVec3(p0[1]!, p0[0]!, this.radiusAt(p0[1]!, p0[0]!) + lift, a);
        latLonToVec3(p1[1]!, p1[0]!, this.radiusAt(p1[1]!, p1[0]!) + lift, b);
        if (a.distanceToSquared(b) < 1e-12) continue;
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    return pos;
  }

  /** Soft glow on the focused open country; India's ribbon only for IN. */
  setFocusIso(iso: string | null): void {
    if (iso === this.focusIso) {
      if (this.indiaRibbon) this.indiaRibbon.visible = iso === 'IN';
      return;
    }
    this.focusIso = iso;
    if (this.indiaRibbon) this.indiaRibbon.visible = iso === 'IN';
    const c = iso && iso !== 'IN' && OPEN.has(iso) ? this.byIso(iso) : undefined;
    if (!c) {
      this.focusLine.visible = false;
    } else {
      this.focusLine.geometry.dispose();
      this.focusLine.geometry = new THREE.BufferGeometry();
      this.focusLine.geometry.setAttribute(
        'position', new THREE.Float32BufferAttribute(this.outlineFor(c, 0.004), 3));
      this.focusLine.visible = true;
    }
  }

  setHover(c: CountryIndex | null, stamped: boolean): void {
    const iso = c ? c.iso : null;
    if (iso !== this.hoverIso) {
      this.hoverIso = iso;
      if (!c) {
        this.hoverLine.visible = false;
      } else {
        // LineSegments per ring: islands never join the mainland, and no
        // segment spans more than ~1 deg (brief allows 3).
        const pos = this.outlineFor(c, 0.004);
        this.hoverLine.geometry.dispose();
        this.hoverLine.geometry = new THREE.BufferGeometry();
        this.hoverLine.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      }
      this.setZoom(this.zoomT);
    }
    if (!c) {
      this.label.hidden = true;
    } else {
      const check = stamped ? ' <span class="globe-check" aria-hidden="true">✓</span>' : '';
      this.label.innerHTML = `<span>${c.name}</span>${check}`;
      this.label.hidden = false;
    }
  }

  /** Place the hover label near a screen point. */
  moveLabel(x: number, y: number): void {
    this.label.style.transform = `translate3d(${Math.round(x + 14)}px, ${Math.round(y - 18)}px, 0)`;
  }

  dispose(parent: HTMLElement): void {
    for (const child of [...this.group.children]) {
      const m = child as THREE.Line | THREE.LineSegments | THREE.Mesh;
      m.geometry.dispose();
    }
    this.lineMat.dispose(); this.indiaMat.dispose(); this.hoverMat.dispose(); this.focusMat.dispose();
    this.hoverLine.geometry.dispose();
    this.focusLine.geometry.dispose();
    this.label.remove();
    this.group.clear();
    void parent;
  }
}

export async function loadCountries(): Promise<CountryGeo[]> {
  const r = await fetch('/data/countries.json');
  if (!r.ok) throw new Error('countries.json failed');
  return (await r.json()) as CountryGeo[];
}
