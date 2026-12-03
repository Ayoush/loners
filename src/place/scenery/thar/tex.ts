import * as THREE from 'three';

// Small canvas textures owned by the thar habitat. All maps are sRGB;
// bump maps stay linear (no colorSpace set).

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function toTex(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Marigold pennant / saddle-cloth stripes: warm bands on cream. */
export function stripeTex(): THREE.CanvasTexture {
  const [c, g] = canvas(128);
  g.fillStyle = '#f3e3c2'; g.fillRect(0, 0, 128, 128);
  const bands: [string, number][] = [
    ['#c8443a', 0], ['#f2a33a', 18], ['#e07b1f', 40],
    ['#f5d76e', 62], ['#3d7a57', 78], ['#c8443a', 100], ['#f2a33a', 114],
  ];
  for (const [col, x] of bands) { g.fillStyle = col; g.fillRect(x, 0, 12, 128); }
  g.fillStyle = 'rgba(120,70,20,0.25)';
  for (let y = 0; y < 128; y += 4) g.fillRect(0, y, 128, 1);
  return toTex(c);
}

/** Carved-wood plaque face: border lines + dot mandala on dark wood. */
export function plaqueTex(): THREE.CanvasTexture {
  const [c, g] = canvas(128);
  g.fillStyle = '#4a2d15'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(232,200,140,0.95)'; g.lineWidth = 4;
  g.strokeRect(8, 8, 112, 112);
  g.lineWidth = 2; g.strokeRect(18, 18, 92, 92);
  g.fillStyle = 'rgba(232,200,140,0.9)';
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    g.beginPath(); g.arc(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26, 5, 0, Math.PI * 2); g.fill();
  }
  g.beginPath(); g.arc(64, 64, 7, 0, Math.PI * 2); g.fill();
  // fake script lines under the medallion
  g.fillStyle = 'rgba(232,200,140,0.55)';
  for (let r = 0; r < 3; r++) g.fillRect(34, 96 + r * 8, 60 - r * 12, 3);
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Fine speckle bump for camel hide / mud plaster (linear). */
export function speckleBump(seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(128);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  let s = seed >>> 0;
  const rnd = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 2600; i++) {
    const v = 100 + Math.floor(rnd() * 90);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(rnd() * 128, rnd() * 128, 1.6, 1.6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Smooth honey sandstone with fine vertical ribs (dome caps). Near-white base so instance tints land true. */
export function domeTex(): THREE.CanvasTexture {
  const [c, g] = canvas(128);
  g.fillStyle = '#f2e2c4'; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 8) {
    const gr = g.createLinearGradient(x, 0, x + 8, 0);
    gr.addColorStop(0, 'rgba(150,110,60,0)');
    gr.addColorStop(0.5, 'rgba(150,110,60,0.38)');
    gr.addColorStop(1, 'rgba(150,110,60,0)');
    g.fillStyle = gr; g.fillRect(x, 0, 8, 128);
  }
  g.fillStyle = 'rgba(150,110,60,0.14)';
  for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 2);
  return toTex(c);
}

/** Jali lattice screen: pale marble lattice on a dark recess. */
export function jaliTex(): THREE.CanvasTexture {
  const [c, g] = canvas(64);
  g.fillStyle = '#241407'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(232,213,174,0.95)'; g.lineWidth = 3;
  for (let i = -64; i < 128; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke();
    g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke();
  }
  g.fillStyle = '#e8d5ae';
  for (let y = 8; y < 64; y += 16) {
    for (let x = 8; x < 64; x += 16) {
      g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }
  }
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Faint white mandana floor motif, drawn on transparency for a ground decal. */
export function mandanaDiscTex(): THREE.CanvasTexture {
  const [c, g] = canvas(256);
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(250,244,230,0.9)'; g.fillStyle = 'rgba(250,244,230,0.9)';
  const cx = 128, cy = 128;
  for (const [r, w] of [[110, 5], [86, 3], [52, 3]] as const) {
    g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath(); g.arc(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98, 5, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath(); g.ellipse(cx + Math.cos(a) * 69, cy + Math.sin(a) * 69, 7, 4, a, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath(); g.ellipse(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 10, 5, a, 0, Math.PI * 2); g.fill();
  }
  g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.fill();
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Paper lantern skin: warm ribs on glowing paper. */
export function lanternTex(): THREE.CanvasTexture {
  const [c, g] = canvas(64);
  g.fillStyle = '#ffdca8'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(190,110,40,0.8)';
  for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 2, 64);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, 64, 10);
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
