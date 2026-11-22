import * as THREE from 'three';

const cache = new Map();

export function getCardiacPBRProfile(subtype) {
  switch (subtype) {
    case 'artery': return { roughness: 0.44, metalness: 0.04, bumpScale: 0.0025 };
    case 'vein':   return { roughness: 0.48, metalness: 0.03, bumpScale: 0.0025 };
    case 'valve':  return { roughness: 0.56, metalness: 0.02, bumpScale: 0.0030 };
    case 'vessel': return { roughness: 0.46, metalness: 0.04, bumpScale: 0.0028 };
    case 'nerve':  return { roughness: 0.52, metalness: 0.02, bumpScale: 0.0025 };
    default:       return { roughness: 0.58, metalness: 0.02, bumpScale: 0.0045 }; // myocardium fibers
  }
}

export function getCardiacBumpTexture(subtype) {
  const key = subtype === 'heart' ? 'myocard' : (subtype === 'valve' ? 'fibrous' : 'vessel');
  if (cache.has(key)) return cache.get(key);
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 128;
      if (key === 'myocard') {
        // Fine helical myocardial fiber striation
        const wave = Math.sin((y + x * 0.35) * 0.42) * 20 + Math.sin(y * 1.1) * 8;
        const grain = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 14;
        v = 128 + wave + grain;
      } else if (key === 'fibrous') {
        const cross = Math.sin(x * 0.5) * 10 + Math.sin(y * 0.5) * 10;
        v = 128 + cross;
      } else {
        const ring = Math.sin(y * 0.65) * 9;
        const grain = ((Math.sin(x * 9.1 + y * 31.7) * 12345.6) % 1) * 8;
        v = 128 + ring + grain;
      }
      const c = Math.max(0, Math.min(255, Math.round(v)));
      const idx = (y * size + x) * 4;
      d[idx] = c; d[idx + 1] = c; d[idx + 2] = c; d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cache.set(key, tex);
  return tex;
}
