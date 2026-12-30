import {
  CanvasTexture, Color, MeshStandardMaterial, MeshPhongMaterial,
  CubeTexture, Vector3
} from './three/build/three.module.js';

// ---------------------------------------------------------------------------
// Procedural canvas textures (no external image dependencies)
// ---------------------------------------------------------------------------

const _canvas = document.createElement('canvas');
_canvas.width = 512;
_canvas.height = 512;
const _ctx = _canvas.getContext('2d', { willReadFrequently: false });

function noise(x, y, seed = 0) {
  // Simple value-noise-ish via sin layering (deterministic)
  return (
    Math.sin(x * 0.1 + seed) * Math.cos(y * 0.13 + seed) * 0.5 +
    Math.sin(x * 0.37 - y * 0.21 + seed) * 0.3 +
    Math.sin(x * 0.91 + y * 0.73 + seed) * 0.2
  );
}

function fillRectNoisy(cx, cy, cw, ch, baseR, baseG, baseB, grain, seed) {
  const img = _ctx.createImageData(cw, ch);
  const d = img.data;
  for (let py = 0; py < ch; py++) {
    for (let px = 0; px < cw; px++) {
      const i = (py * cw + px) * 4;
      const n = noise(cx + px, cy + py, seed);
      const g = (Math.random() - 0.5) * grain;
      d[i] = Math.min(255, Math.max(0, baseR + n * 40 + g));
      d[i + 1] = Math.min(255, Math.max(0, baseG + n * 40 + g));
      d[i + 2] = Math.min(255, Math.max(0, baseB + n * 40 + g));
      d[i + 3] = 255;
    }
  }
  _ctx.putImageData(img, 0, 0);
}

function makeAsphaltTexture() {
  _ctx.fillStyle = '#23242a';
  _ctx.fillRect(0, 0, 512, 512);
  fillRectNoisy(0, 0, 512, 512, 38, 39, 45, 14, 1);
  // faint aggregate specks
  _ctx.fillStyle = 'rgba(90,90,100,0.15)';
  for (let i = 0; i < 400; i++) {
    _ctx.beginPath();
    _ctx.arc(Math.random() * 512, Math.random() * 512, 0.6 + Math.random() * 1.4, 0, Math.PI * 2);
    _ctx.fill();
  }
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

function makeConcreteTexture() {
  _ctx.fillStyle = '#c8c8cc';
  _ctx.fillRect(0, 0, 512, 512);
  fillRectNoisy(0, 0, 512, 512, 200, 200, 205, 22, 7);
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

function makeGrassTexture() {
  _ctx.fillStyle = '#4a7c59';
  _ctx.fillRect(0, 0, 512, 512);
  fillRectNoisy(0, 0, 512, 512, 74, 124, 89, 30, 3);
  // darker tufts
  _ctx.fillStyle = 'rgba(30,60,35,0.25)';
  for (let i = 0; i < 600; i++) {
    _ctx.beginPath();
    _ctx.arc(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 0, Math.PI * 2);
    _ctx.fill();
  }
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

function makeSandTexture() {
  _ctx.fillStyle = '#e6d4a8';
  _ctx.fillRect(0, 0, 512, 512);
  fillRectNoisy(0, 0, 512, 512, 225, 210, 160, 28, 5);
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

function makeRockTexture() {
  _ctx.fillStyle = '#8a8a8f';
  _ctx.fillRect(0, 0, 512, 512);
  fillRectNoisy(0, 0, 512, 512, 135, 135, 140, 34, 9);
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

function makeTireTreadTexture() {
  _ctx.fillStyle = '#141414';
  _ctx.fillRect(0, 0, 512, 512);
  // tread grooves
  _ctx.fillStyle = '#0a0a0a';
  for (let i = 0; i < 512; i += 18) {
    _ctx.fillRect(i, 0, 8, 512);
  }
  _ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 200; i++) {
    _ctx.beginPath();
    _ctx.arc(Math.random() * 512, Math.random() * 512, 0.4, 0, Math.PI * 2);
    _ctx.fill();
  }
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

function makeRimTexture() {
  _ctx.fillStyle = '#2a2a30';
  _ctx.fillRect(0, 0, 512, 512);
  fillRectNoisy(0, 0, 512, 512, 42, 42, 48, 12, 11);
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

function makePaintReflectionMap() {
  // Procedural environment: bright sky top, horizon mid, dark ground bottom
  _ctx.fillStyle = '#8bb8d8';
  _ctx.fillRect(0, 0, 512, 256);
  _ctx.fillStyle = '#5a7a9a';
  _ctx.fillRect(0, 256, 512, 128);
  _ctx.fillStyle = '#1a1a22';
  _ctx.fillRect(0, 384, 512, 128);
  // sun
  _ctx.fillStyle = 'rgba(255,240,200,0.35)';
  _ctx.beginPath();
  _ctx.arc(380, 100, 26, 0, Math.PI * 2);
  _ctx.fill();
  const t = new CanvasTexture(_canvas);
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------------------
// PBR material presets
// ---------------------------------------------------------------------------

export const MAT = {};

MAT.asphalt = () => new MeshStandardMaterial({
  map: makeAsphaltTexture(),
  color: 0xffffff,
  roughness: 0.85,
  metalness: 0.05
});

MAT.wetAsphalt = () => new MeshStandardMaterial({
  map: makeAsphaltTexture(),
  color: 0x121418,
  roughness: 0.35,
  metalness: 0.25
});

MAT.concrete = () => new MeshStandardMaterial({
  map: makeConcreteTexture(),
  color: 0xffffff,
  roughness: 0.7,
  metalness: 0.05
});

MAT.grass = () => new MeshStandardMaterial({
  map: makeGrassTexture(),
  color: 0xffffff,
  roughness: 1.0,
  metalness: 0.0
});

MAT.sand = () => new MeshStandardMaterial({
  map: makeSandTexture(),
  color: 0xffffff,
  roughness: 0.95,
  metalness: 0.0
});

MAT.rock = () => new MeshStandardMaterial({
  map: makeRockTexture(),
  color: 0xffffff,
  roughness: 0.85,
  metalness: 0.1
});

// Automotive paint with clearcoat + environment reflection
MAT.carPaint = (colorHex) => new MeshStandardMaterial({
  color: new Color(colorHex),
  roughness: 0.18,
  metalness: 0.35,
  clearcoat: 1.0,
  clearcoatRoughness: 0.12,
  envMapIntensity: 1.0
});

MAT.carPaintMetallic = (colorHex) => new MeshStandardMaterial({
  color: new Color(colorHex),
  roughness: 0.14,
  metalness: 0.55,
  clearcoat: 1.0,
  clearcoatRoughness: 0.1,
  envMapIntensity: 1.1
});

MAT.glass = () => new MeshStandardMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.0,
  transparent: true,
  opacity: 0.62,
  envMapIntensity: 0.9
});

MAT.tintedGlass = () => new MeshStandardMaterial({
  color: 0x1a2a3a,
  metalness: 0.0,
  roughness: 0.0,
  transparent: true,
  opacity: 0.45,
  envMapIntensity: 0.9
});

MAT.tire = () => new MeshStandardMaterial({
  map: makeTireTreadTexture(),
  color: 0x0b0b0b,
  roughness: 0.98,
  metalness: 0.05
});

MAT.rim = () => new MeshStandardMaterial({
  map: makeRimTexture(),
  color: 0x222222,
  roughness: 0.3,
  metalness: 0.85
});

MAT.brake = () => new MeshStandardMaterial({
  color: 0xe53935,
  roughness: 0.5,
  metalness: 0.35
});

MAT.interior = () => new MeshStandardMaterial({
  color: 0x141414,
  roughness: 0.85,
  metalness: 0.1
});

MAT.leather = () => new MeshStandardMaterial({
  color: 0x1a1a1a,
  roughness: 0.7,
  metalness: 0.05
});

// Environment (reflection) cubemap — 6 faces from canvas
let _envMap = null;
export function getEnvMap() {
  if (_envMap) return _envMap;
  const size = 256;
  const faces = [];
  const px = _canvas; // reuse
  // We'll draw 6 faces onto separate canvases then pack into a CubeTexture via DataTexture is complex.
  // Instead return a single CanvasTexture used as envMap (three.js accepts a texture as envMap).
  _envMap = makePaintReflectionMap();
  return _envMap;
}

// Apply environment map to reflective materials
export function applyEnvMap(material) {
  const env = getEnvMap();
  if (material.envMap === undefined) material.envMap = env;
  if (material.envMapIntensity === undefined) material.envMapIntensity = 1.0;
}

export { noise };
