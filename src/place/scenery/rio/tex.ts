import * as THREE from 'three';

// Canvas textures for Rio: Copacabana wave promenade + blue-white azulejo tiles.
// Both are bold flat shapes (clay-toy look), no photoreal noise.

/** Wavy black-white Portuguese pavement mosaic. */
export function promenadeTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f5efe0'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#2b2b30';
  const wave = (y0: number): void => {
    g.beginPath();
    for (let x = 0; x <= 256; x += 4) {
      const y = y0 + Math.sin((x / 256) * Math.PI * 4) * 30;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    for (let x = 256; x >= 0; x -= 4) {
      const y = 64 + y0 + Math.sin((x / 256) * Math.PI * 4) * 30;
      g.lineTo(x, y);
    }
    g.closePath(); g.fill();
  };
  wave(20); wave(148);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Blue-white azulejo tile pattern: bold flower quarter-tile. */
export function azulejoTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2f6fa'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#2b5fa6'; g.lineWidth = 6;
  g.strokeRect(4, 4, 120, 120);
  g.fillStyle = '#2b5fa6';
  for (const [x, y] of [[32, 32], [96, 32], [32, 96], [96, 96]] as const) {
    g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#7fb2e5';
  g.beginPath(); g.arc(64, 64, 20, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2b5fa6';
  g.beginPath(); g.arc(64, 64, 9, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
