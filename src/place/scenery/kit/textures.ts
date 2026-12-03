import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';

function canvas(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Dense sheet of distinct small leaves: quads read as foliage clumps, not single leaves. */
export function leafClusterTex(seed = 3): THREE.CanvasTexture {
  const t = canvas(256, (g, s) => {
    g.clearRect(0, 0, s, s);
    const rnd = mulberry32(seed);
    // Fill the whole tile with overlapping leaves so every quad is mostly opaque.
    for (let i = 0; i < 150; i++) {
      const x = rnd() * s, y = rnd() * s;
      const w = 10 + rnd() * 12, h = 15 + rnd() * 15;
      const rot = rnd() * Math.PI * 2;
      const v = 165 + Math.floor(rnd() * 75);
      g.save();
      g.translate(x, y); g.rotate(rot);
      g.fillStyle = `rgb(${v - 30},${v},${v - 45})`;
      g.beginPath();
      g.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(90,110,60,0.8)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(0, -h * 0.5); g.lineTo(0, h * 0.5); g.stroke();
      g.restore();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Single pinnate frond leaflet strip (palm / fern): leaflets along a rib, alpha background. */
export function frondTex(seed = 9): THREE.CanvasTexture {
  const t = canvas(256, (g, s) => {
    g.clearRect(0, 0, s, s);
    const rnd = mulberry32(seed);
    g.strokeStyle = 'rgb(150,170,130)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(s / 2, s - 6); g.lineTo(s / 2, 8); g.stroke();
    for (let i = 0; i < 30; i++) {
      const y = s - 14 - (i / 30) * (s - 28);
      const len = 60 * Math.sin((i / 30) * Math.PI * 0.85 + 0.15) + 12;
      const droop = 10 + (i / 30) * 22;
      const v = 160 + Math.floor(rnd() * 70);
      g.strokeStyle = `rgb(${v - 40},${v},${v - 50})`;
      g.lineWidth = 9 - (i / 30) * 4;
      g.beginPath(); g.moveTo(s / 2, y); g.quadraticCurveTo(s / 2 + len * 0.6, y + droop * 0.4, s / 2 + len, y + droop); g.stroke();
      g.beginPath(); g.moveTo(s / 2, y); g.quadraticCurveTo(s / 2 - len * 0.6, y + droop * 0.4, s / 2 - len, y + droop); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function barkBump(seed = 5): THREE.CanvasTexture {
  const t = canvas(256, (g, s) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(seed);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * s, w = 2 + rnd() * 6;
      const v = 70 + Math.floor(rnd() * 110);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, 0, w, s);
      g.fillStyle = 'rgba(30,30,30,0.6)';
      g.fillRect(x + w, 0, 1.5, s);
    }
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = 'rgba(40,40,40,0.5)'; g.lineWidth = 1 + rnd() * 2;
      const y = rnd() * s;
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y + (rnd() - 0.5) * 20); g.stroke();
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function grainBump(seed: number, base = 128, amp = 60): THREE.CanvasTexture {
  const t = canvas(128, (g, s) => {
    g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(seed);
    for (let i = 0; i < 2500; i++) {
      const v = Math.floor(base + (rnd() - 0.5) * amp);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rnd() * s, rnd() * s, 1.5, 1.5);
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Streaky bark colour map: vertical plates with cracks. Repeat (2-3, 1-2) on trunks. */
export function barkColorTex(base: string, seed = 5): THREE.CanvasTexture {
  const t = canvas(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    const rnd = mulberry32(seed);
    const n = parseInt(base.slice(1), 16);
    const shade = (f: number): string => {
      const f2 = (v: number): number => Math.min(255, Math.max(0, Math.round(v * f)));
      return `rgb(${f2((n >> 16) & 255)},${f2((n >> 8) & 255)},${f2(n & 255)}`;
    };
    for (let i = 0; i < 46; i++) {
      const x = rnd() * s, w = 4 + rnd() * 14;
      g.fillStyle = shade(0.72 + rnd() * 0.5);
      g.fillRect(x, 0, w, s);
      g.fillStyle = 'rgba(25,15,8,0.55)';
      g.fillRect(x + w - 1.5, 0, 1.5, s);
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = 'rgba(25,15,8,0.5)';
      g.fillRect(rnd() * s, rnd() * s, 6 + rnd() * 22, 2 + rnd() * 3);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function blobTex(): THREE.CanvasTexture {
  const t = canvas(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    const gr = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(0.6, 'rgba(0,0,0,0.28)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Small 4-petal flower head (mustard): petals around a dark centre. */
export function petalTex(): THREE.CanvasTexture {
  const t = canvas(64, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.fillStyle = '#fff3b0';
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2;
      g.beginPath();
      g.ellipse(s / 2 + Math.cos(a) * 11, s / 2 + Math.sin(a) * 11, 10, 7, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#8a6a1a';
    g.beginPath(); g.arc(s / 2, s / 2, 5, 0, Math.PI * 2); g.fill();
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
