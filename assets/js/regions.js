/* -------------------------------------------------------------------------- */
/* Region definitions — each region has distinct terrain, colors, vegetation, */
/* architecture, landmarks, and weather tendencies. The world is divided into */
/* regions that blend into each other via distance-based weighting.           */
/* -------------------------------------------------------------------------- */

export const REGIONS = {
  city: {
    id: 'city',
    name: 'Modern City',
    center: { x: -900, z: -900 },
    radius: 700,
    terrainColor: 0x2a2a2f,
    grassColor: 0x4a5a6a,
    waterColor: 0x1a2a3a,
    fogColor: 0x1a1f26,
    fogDensity: 0.00045,
    ambient: 0x505560,
    sunlight: 0xffffff,
    // Region weight influences terrain height (city = flatter)
    heightScale: 0.4,
    // Vegetation density (0-1)
    treeDensity: 0.05,
    rockDensity: 0.02,
    // Architecture: building count, height range
    buildingCount: 45,
    buildingHeightMin: 20,
    buildingHeightMax: 90,
    // Road style
    roadWidth: 26,
    roadMarking: 'dashed',
    // Traffic density multiplier
    trafficMult: 1.6,
    // Weather tendencies
    rainChance: 0.25,
    snowChance: 0.0,
    fogChance: 0.2
  },
  coast: {
    id: 'coast',
    name: 'Coastal Region',
    center: { x: 900, z: -300 },
    radius: 700,
    terrainColor: 0x5a6a5a,
    grassColor: 0x6b8a6b,
    waterColor: 0x2a5a7a,
    fogColor: 0x2a3a4a,
    fogDensity: 0.00055,
    ambient: 0x607080,
    sunlight: 0xffffee,
    heightScale: 0.6,
    treeDensity: 0.12,
    rockDensity: 0.15,
    buildingCount: 18,
    buildingHeightMin: 6,
    buildingHeightMax: 22,
    roadWidth: 22,
    roadMarking: 'solid',
    trafficMult: 1.1,
    rainChance: 0.35,
    snowChance: 0.0,
    fogChance: 0.35
  },
  desert: {
    id: 'desert',
    name: 'Desert Region',
    center: { x: 300, z: 900 },
    radius: 700,
    terrainColor: 0xd4c58a,
    grassColor: 0x8a7a5a,
    waterColor: 0x3a3a2a,
    fogColor: 0x4a443a,
    fogDensity: 0.0003,
    ambient: 0x8a7d6d,
    sunlight: 0xffefd5,
    heightScale: 0.5,
    treeDensity: 0.02,
    rockDensity: 0.35,
    buildingCount: 8,
    buildingHeightMin: 4,
    buildingHeightMax: 14,
    roadWidth: 24,
    roadMarking: 'dashed',
    trafficMult: 0.5,
    rainChance: 0.05,
    snowChance: 0.0,
    fogChance: 0.1
  },
  forest: {
    id: 'forest',
    name: 'Forest Region',
    center: { x: -900, z: 900 },
    radius: 700,
    terrainColor: 0x3b5e3b,
    grassColor: 0x2d5a2d,
    waterColor: 0x2a4a3a,
    fogColor: 0x2a3a2a,
    fogDensity: 0.0005,
    ambient: 0x405040,
    sunlight: 0xddeecc,
    heightScale: 0.8,
    treeDensity: 0.45,
    rockDensity: 0.08,
    buildingCount: 6,
    buildingHeightMin: 5,
    buildingHeightMax: 16,
    roadWidth: 16,
    roadMarking: 'none',
    trafficMult: 0.3,
    rainChance: 0.30,
    snowChance: 0.0,
    fogChance: 0.4
  },
  mountain: {
    id: 'mountain',
    name: 'Mountain Region',
    center: { x: 0, z: -1300 },
    radius: 650,
    terrainColor: 0x6e6e6e,
    grassColor: 0x5a6a5a,
    waterColor: 0x1a2a3a,
    fogColor: 0x2a2a3a,
    fogDensity: 0.0006,
    ambient: 0x50555a,
    sunlight: 0xffffff,
    heightScale: 1.4,
    treeDensity: 0.25,
    rockDensity: 0.30,
    buildingCount: 10,
    buildingHeightMin: 6,
    buildingHeightMax: 24,
    roadWidth: 14,
    roadMarking: 'solid',
    trafficMult: 0.4,
    rainChance: 0.20,
    snowChance: 0.15,
    fogChance: 0.45
  },
  snow: {
    id: 'snow',
    name: 'Snow Region',
    center: { x: 1300, z: 300 },
    radius: 600,
    terrainColor: 0xeef2f5,
    grassColor: 0xdde5ea,
    waterColor: 0x2a3a5a,
    fogColor: 0xe8edf2,
    fogDensity: 0.0004,
    ambient: 0x8899aa,
    sunlight: 0xfffffe,
    heightScale: 0.9,
    treeDensity: 0.20,
    rockDensity: 0.15,
    buildingCount: 12,
    buildingHeightMin: 6,
    buildingHeightMax: 20,
    roadWidth: 16,
    roadMarking: 'solid',
    trafficMult: 0.4,
    rainChance: 0.0,
    snowChance: 0.40,
    fogChance: 0.25
  },
  racing: {
    id: 'racing',
    name: 'Professional Racing Region',
    center: { x: 0, z: 0 },
    radius: 500,
    terrainColor: 0x4a5a4a,
    grassColor: 0x3b5e3b,
    waterColor: 0x1a2a3a,
    fogColor: 0x1a1a1a,
    fogDensity: 0.0003,
    ambient: 0x555555,
    sunlight: 0xffffff,
    heightScale: 0.2,
    treeDensity: 0.08,
    rockDensity: 0.05,
    buildingCount: 20,
    buildingHeightMin: 8,
    buildingHeightMax: 30,
    roadWidth: 30,
    roadMarking: 'solid',
    trafficMult: 0.2,
    rainChance: 0.15,
    snowChance: 0.0,
    fogChance: 0.1
  }
};

export const REGION_ORDER = ['city', 'coast', 'desert', 'forest', 'mountain', 'snow', 'racing'];

/* -------------------------------------------------------------------------- */
/* Region blending — returns blended region properties at a world position    */
/* -------------------------------------------------------------------------- */

import { Vector3 } from './three/build/three.module.js';

export function getRegionWeight(regionId, x, z) {
  const r = REGIONS[regionId];
  if (!r) return 0;
  const dx = x - r.center.x;
  const dz = z - r.center.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist >= r.radius) return 0;
  // Smooth falloff
  const t = 1 - dist / r.radius;
  return t * t * (3 - 2 * t); // smoothstep
}

export function getActiveRegions(x, z, minWeight = 0.02) {
  const active = [];
  for (const key of REGION_ORDER) {
    const w = getRegionWeight(key, x, z);
    if (w > minWeight) active.push({ id: key, weight: w });
  }
  active.sort((a, b) => b.weight - a.weight);
  return active;
}

export function getPrimaryRegion(x, z) {
  let best = null, bestW = 0;
  for (const key of REGION_ORDER) {
    const w = getRegionWeight(key, x, z);
    if (w > bestW) { bestW = w; best = key; }
  }
  return best ? { id: best, weight: bestW } : { id: 'racing', weight: 0 };
}

export function blendTerrainColor(x, z) {
  const active = getActiveRegions(x, z);
  if (active.length === 0) return REGIONS.racing.terrainColor;
  let r = 0, g = 0, b = 0, totalW = 0;
  for (const a of active) {
    const c = REGIONS[a.id];
    const w = a.weight;
    const color = c.terrainColor;
    r += ((color >> 16) & 0xff) / 255 * w;
    g += ((color >> 8) & 0xff) / 255 * w;
    b += (color & 0xff) / 255 * w;
    totalW += w;
  }
  if (totalW === 0) return REGIONS.racing.terrainColor;
  return ((Math.floor(r / totalW * 255) << 16) |
          (Math.floor(g / totalW * 255) << 8) |
          Math.floor(b / totalW * 255));
}

export function blendFog(x, z) {
  const active = getActiveRegions(x, z);
  if (active.length === 0) return { color: 0x111a22, density: 0.00035 };
  let r = 0, g = 0, b = 0, dens = 0, totalW = 0;
  for (const a of active) {
    const c = REGIONS[a.id];
    const w = a.weight;
    const color = c.fogColor;
    r += ((color >> 16) & 0xff) / 255 * w;
    g += ((color >> 8) & 0xff) / 255 * w;
    b += (color & 0xff) / 255 * w;
    dens += c.fogDensity * w;
    totalW += w;
  }
  if (totalW === 0) return { color: 0x111a22, density: 0.00035 };
  return {
    color: ((Math.floor(r / totalW * 255) << 16) |
            (Math.floor(g / totalW * 255) << 8) |
            Math.floor(b / totalW * 255)),
    density: dens / totalW
  };
}

export function regionAt(x, z) {
  return getPrimaryRegion(x, z);
}
