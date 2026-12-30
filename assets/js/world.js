/* -------------------------------------------------------------------------- */
/* World — Region-Aware Streaming Open World                                  */
/*                                                                             */
/* Uses StreamingWorld + Regions to load/unload cells around the player.       */
/* Each cell generates terrain, roads, buildings, vegetation, street furniture */
/* and traffic appropriate to its region(s).                                   */
/* -------------------------------------------------------------------------- */

import * as THREE from './three/build/three.module.js';
import { StreamingWorld, CELL_SIZE } from './streaming.js';
import {
  REGIONS, REGION_ORDER, getActiveRegions, getPrimaryRegion,
  blendTerrainColor, blendFog, regionAt as calcRegionAt
} from './regions.js';
import { MAT } from './materials.js';

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();

/* -------------------------------------------------------------------------- */
/* Cell object factory helpers                                                */
/* -------------------------------------------------------------------------- */

function decalMaterial(color, roughness, metalness) {
  return new THREE.MeshStandardMaterial({
    color, roughness, metalness
  });
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function seededRandom(seed) {
  // Simple deterministic random from a seed
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

/* -------------------------------------------------------------------------- */
/* World class                                                                */
/* -------------------------------------------------------------------------- */

export class World {
  constructor(scene, weather) {
    this.scene = scene;
    this.weather = weather;

    this.streaming = new StreamingWorld(scene);

    // Environment groups (shared meshes for LOD)
    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);

    // Traffic
    this.traffic = [];
    this.trafficMeshes = [];
    this.trafficLights = [];

    // Traffic lanes: predefined paths through the world
    this.trafficLanes = [];
    this._initTrafficLanes();

    // Traffic config
    this.trafficMax = 30;
    this.trafficSpawnRadius = 1200;
    this.trafficDespawnRadius = 1600;
    this.playerAvoidRadius = 8;

    // Animation state
    this.time = 0;
    this.windTime = 0;

    // Water
    this.water = null;

    // Terrain cells (shared geometry for LOD)
    this.terrainGeo = null;
    this.terrainMesh = null;

    // Register cell recipes
    this._registerCellRecipes();
  }

  init() {
    // Initial streaming update will create cells near origin
    this.streaming.update(0, 0, { id: 'racing', weight: 1 });
    this._createWater();
    this._initTrafficLanes();
  }

  /* ------------------------------------------------------------------ */
  /* Cell recipe registration                                           */
  /* ------------------------------------------------------------------ */

  _registerCellRecipes() {
    const cxStep = 1; // each cell is CELL_SIZE wide

    for (let cx = -6; cx <= 6; cx++) {
      for (let cz = -6; cz <= 6; cz++) {
        this.streaming.registerRecipe(cx, cz, (scene, wx, wz, regionData) => {
          return this._buildCell(scene, wx, wz, regionData);
        });
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Cell builder                                                       */
  /* ------------------------------------------------------------------ */

  _buildCell(scene, wx, wz, regionData) {
    const objects = [];
    const regionId = regionData ? regionData.id : 'racing';

    const region = REGIONS[regionId];
    if (!region) return objects;

    const half = CELL_SIZE / 2;
    const cx = wx + half;
    const cz = wz + half;

    // --- Terrain patch for this cell ---
    const terrainPatch = this._buildTerrainPatch(wx, wz, region);
    if (terrainPatch) { scene.add(terrainPatch); objects.push(terrainPatch); }

    // --- Roads ---
    const roads = this._buildCellRoads(wx, wz, region);
    for (const r of roads) { scene.add(r); objects.push(r); }

    // --- Buildings / Landmarks ---
    const buildings = this._buildCellBuildings(wx, wz, region);
    for (const b of buildings) { scene.add(b); objects.push(b); }

    // --- Vegetation ---
    const veg = this._buildCellVegetation(wx, wz, region);
    for (const v of veg) { scene.add(v); objects.push(v); }

    // --- Rocks ---
    const rocks = this._buildCellRocks(wx, wz, region);
    for (const r of rocks) { scene.add(r); objects.push(r); }

    // --- Street furniture ---
    const furniture = this._buildCellStreetFurniture(wx, wz, region);
    for (const f of furniture) { scene.add(f); objects.push(f); }

    return objects;
  }

  /* ------------------------------------------------------------------ */
  /* Terrain patch (per cell)                                           */
  /* ------------------------------------------------------------------ */

  _buildTerrainPatch(wx, wz, region) {
    const res = 32; // higher resolution per cell patch
    const size = CELL_SIZE;
    const geo = new THREE.PlaneGeometry(size, size, res, res);
    geo.rotateX(-Math.PI / 2);
    geo.translate(wx, 0, wz);

    const pos = geo.attributes.position;
    const colors = [];
    const c = new THREE.Color();
    const v = new THREE.Vector3();

    const cx = wx + size / 2;
    const cz = wz + size / 2;

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const x = v.x, z = v.z;

      // Multi-octave height noise per region
      let h = 0;
      h += Math.sin(x * 0.002 + z * 0.0015) * 6 * region.heightScale;
      h += Math.sin(x * 0.007 + z * 0.005 + 1.7) * 3 * region.heightScale;
      h += Math.sin(x * 0.019) * 2 * region.heightScale;
      h += Math.sin(z * 0.011 + x * 0.006 + 2.3) * 1.5 * region.heightScale;
      h += Math.sin(x * 0.041 + z * 0.031) * 0.8 * region.heightScale;

      // Distance from region center affects height (regions are hills/valleys)
      const regionCenter = region.center;
      const d = Math.sqrt((x - regionCenter.x) ** 2 + (z - regionCenter.z) ** 2) / region.radius;
      h *= Math.max(0, 1 - d * 0.6);

      // City: flatten near center (roads)
      if (region.id === 'city' || region.id === 'racing') {
        const cityD = Math.sqrt((x - regionCenter.x) ** 2 + (z - regionCenter.z) ** 2);
        if (cityD < region.radius * 0.4) h *= 0.25;
      }

      v.y = h;
      pos.setXYZ(i, v.x, v.y, v.z);

      // Vertex color by region + height
      const terrainCol = region.terrainColor;
      const grassCol = region.grassColor;
      const rockCol = 0x7a7a7a;
      const snowCol = 0xf0f4f8;

      let base = terrainCol;
      if (region.id === 'snow') base = snowCol;
      else if (h > 2.5) base = rockCol;
      else if (h < -1) base = grassCol;

      c.setHex(base);
      // Height-based tint: low=grass, mid=terrain, high=rock/snow
      const tint = Math.min(1, Math.max(0, (h + 2) / 7));
      c.lerpColors(c, new THREE.Color(grassCol), tint * 0.5);
      if (region.id === 'snow') {
        c.lerpColors(c, new THREE.Color(snowCol), Math.min(1, Math.max(0, (h + 1) / 4)));
      }

      colors.push(c.r, c.g, c.b);
    }

    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.05
    });
    MAT.applyEnvMap(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.userData.decorative = false;
    mesh.userData.lodLevels = [
      { geometry: geo, visible: true },
      { geometry: geo, visible: true },
      { geometry: geo, visible: true }
    ];

    return mesh;
  }

  /* ------------------------------------------------------------------ */
  /* Roads (varied per region)                                          */
  /* ------------------------------------------------------------------ */

  _buildCellRoads(wx, wz, region) {
    const objs = [];
    const half = CELL_SIZE / 2;
    const cx = wx + half;
    const cz = wz + half;
    const regionCenter = region.center;
    const d = Math.sqrt((cx - regionCenter.x) ** 2 + (cz - regionCenter.z) ** 2);

    // Only add roads if this cell is within the region's influence
    if (d > region.radius * 1.3) return objs;

    const roadMat = MAT.asphalt();
    const lineMat = new THREE.MeshStandardMaterial({
      color: region.roadMarking === 'none' ? 0x2a2a2f : 0xffffff,
      roughness: 0.25,
      metalness: 0.3
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: region.id === 'racing' ? 0xef5350 : 0x777777,
      roughness: 0.6,
      metalness: 0.1
    });

    // Main highway ribbon through cell (curved based on region)
    // Use a few control points to make roads curve between regions
    const points = this._roadPointsForCell(cx, cz, region);
    if (points.length >= 2) {
      const ribbon = this._makeRibbon(points, region.roadWidth, 0.06);
      const road = new THREE.Mesh(ribbon, roadMat);
      road.receiveShadow = true;
      road.userData.decorative = false;
      objs.push(road);

      // Center line
      if (region.roadMarking !== 'none') {
        for (let i = 0; i < points.length - 1; i++) {
          const p0 = points[i], p1 = points[i + 1];
          const mx = (p0.x + p1.x) / 2;
          const mz = (p0.z + p1.z) / 2;
          const segLen = Math.sqrt((p1.x - p0.x) ** 2 + (p1.z - p0.z) ** 2);
          const lg = new THREE.BoxGeometry(0.7, 0.08, Math.min(28, segLen));
          const lm = new THREE.Mesh(lg, lineMat);
          lm.position.set(mx, 0.085, mz);
          lm.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z);
          lm.receiveShadow = true;
          lm.userData.decorative = false;
          objs.push(lm);
        }
      }

      // Curbs
      this._addCurbRibbon(points, region.roadWidth, curbMat, objs);

      // Sidewalks
      const swRibbon = this._makeRibbon(points, region.roadWidth + 6, 0.04);
      const swMat = MAT.concrete();
      const sw = new THREE.Mesh(swRibbon, swMat);
      sw.receiveShadow = true;
      sw.userData.decorative = false;
      objs.push(sw);
    }

    return objs;
  }

  _roadPointsForCell(cx, cz, region) {
    // Generate 2-4 points forming a road segment through this cell
    // Curve direction depends on region center (roads flow around regions)
    const half = CELL_SIZE / 2;
    const points = [];

    // Determine a general direction tangent to region center
    const dx = cx - region.center.x;
    const dz = cz - region.center.z;
    const dist = Math.sqrt(dx * dx + dz * dz) || 1;
    const nx = -dz / dist;
    const nz = dx / dist;

    // Entry and exit points of cell
    const p0 = { x: cx - half * 0.9, z: cz - half * 0.9 };
    const p1 = { x: cx + half * 0.9, z: cz + half * 0.9 };

    // Add curve offset perpendicular to direction
    const curve = Math.sin(cx * 0.003 + cz * 0.003) * 40 * region.heightScale;
    p0.x += nx * curve * 0.5;
    p0.z += nz * curve * 0.5;
    p1.x -= nx * curve * 0.5;
    p1.z -= nz * curve * 0.5;

    points.push(p0);
    points.push(p1);

    // Add a middle control point for smooth curves
    const pm = { x: (p0.x + p1.x) / 2 + nx * curve, z: (p0.z + p1.z) / 2 + nz * curve };
    points.splice(1, 0, pm);

    return points;
  }

  _makeRibbon(pts, width, yOffset) {
    const shape = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const next = pts[(i + 1) % pts.length];
      const dx = next.x - p.x, dz = next.z - p.z;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      const nx = -dz / len, nz = dx / len;
      shape.push({ x: p.x + nx * width * 0.5, z: p.z + nz * width * 0.5 });
      shape.push({ x: p.x - nx * width * 0.5, z: p.z - nz * width * 0.5 });
    }
    const positions = [];
    const indices = [];
    for (let i = 0; i < shape.length; i++) {
      positions.push(shape[i].x, yOffset, shape[i].z);
    }
    for (let i = 0; i < shape.length - 2; i++) {
      indices.push(i, i + 1, i + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(new THREE.Uint16BufferAttribute(indices, 1));
    geo.computeVertexNormals();
    return geo;
  }

  _addCurbRibbon(pts, width, mat, objs) {
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const dx = p1.x - p0.x, dz = p1.z - p0.z;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      const nx = -dz / len, nz = dx / len;
      // Outer curbs on both sides
      for (let side = -1; side <= 1; side += 2) {
        const ox = p0.x + nx * width * 0.5 * side;
        const oz = p0.z + nz * width * 0.5 * side;
        const geo = new THREE.BoxGeometry(len, 0.1, 0.5);
        const m = new THREE.Mesh(geo, mat);
        m.position.set(ox, 0.06, oz);
        m.rotation.y = Math.atan2(dx, dz);
        m.receiveShadow = true;
        m.userData.decorative = true;
        objs.push(m);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Buildings (landmarks per region)                                   */
  /* ------------------------------------------------------------------ */

  _buildCellBuildings(wx, wz, region) {
    const objs = [];
    const half = CELL_SIZE / 2;
    const cx = wx + half;
    const cz = wz + half;
    const count = region.buildingCount;

    const cellBuildingCount = Math.floor(count * 0.15) + (Math.random() < 0.5 ? 1 : 0);

    for (let i = 0; i < cellBuildingCount; i++) {
      const x = wx + Math.random() * CELL_SIZE;
      const z = wz + Math.random() * CELL_SIZE;

      // Skip if too close to center of cell (road area)
      const dx = x - cx, dz = z - cz;
      if (Math.sqrt(dx * dx + dz * dz) < CELL_SIZE * 0.25) continue;

      let h, w, d;
      if (region.id === 'city') {
        h = randomRange(region.buildingHeightMin, region.buildingHeightMax);
        w = randomRange(8, 22);
        d = randomRange(8, 22);
      } else if (region.id === 'coast') {
        h = randomRange(region.buildingHeightMin, region.buildingHeightMax);
        w = randomRange(6, 14);
        d = randomRange(6, 14);
      } else if (region.id === 'desert') {
        h = randomRange(region.buildingHeightMin, region.buildingHeightMax);
        w = randomRange(5, 12);
        d = randomRange(5, 12);
      } else if (region.id === 'forest') {
        h = randomRange(region.buildingHeightMin, region.buildingHeightMax);
        w = randomRange(5, 10);
        d = randomRange(5, 10);
      } else if (region.id === 'mountain') {
        h = randomRange(region.buildingHeightMin, region.buildingHeightMax);
        w = randomRange(7, 15);
        d = randomRange(7, 15);
      } else if (region.id === 'snow') {
        h = randomRange(region.buildingHeightMin, region.buildingHeightMax);
        w = randomRange(6, 14);
        d = randomRange(6, 14);
      } else {
        h = randomRange(region.buildingHeightMin, region.buildingHeightMax);
        w = randomRange(10, 24);
        d = randomRange(10, 24);
      }

      // Region-appropriate wall material
      let wallMat;
      if (region.id === 'snow') wallMat = new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: 0.4, metalness: 0.05 });
      else if (region.id === 'desert') wallMat = new THREE.MeshStandardMaterial({ color: 0xe6d4a8, roughness: 0.6, metalness: 0.05 });
      else if (region.id === 'city') wallMat = new THREE.MeshStandardMaterial({ color: 0xccd0d6, roughness: 0.55, metalness: 0.1 });
      else if (region.id === 'coast') wallMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e6, roughness: 0.5, metalness: 0.08 });
      else if (region.id === 'forest') wallMat = new THREE.MeshStandardMaterial({ color: 0xd4dcd8, roughness: 0.55, metalness: 0.06 });
      else if (region.id === 'mountain') wallMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.6, metalness: 0.08 });
      else wallMat = (i % 2 === 0) ? new THREE.MeshStandardMaterial({ color: 0xdddde0, roughness: 0.5, metalness: 0.1 }) : new THREE.MeshStandardMaterial({ color: 0xbbbfc4, roughness: 0.5, metalness: 0.1 });

      const winMat = new THREE.MeshStandardMaterial({
        color: 0x1a2a3a, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85
      });
      MAT.applyEnvMap(winMat);

      const roofMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7, metalness: 0.1 });

      const building = new THREE.Group();

      // Main volume with floor bands
      const floorCount = Math.max(1, Math.floor(h / 4));
      const floorHeight = h / floorCount;
      for (let f = 0; f < floorCount; f++) {
        const floorGeo = new THREE.BoxGeometry(w, floorHeight * 0.85, d);
        const floor = new THREE.Mesh(floorGeo, wallMat);
        floor.position.set(0, f * floorHeight + floorHeight * 0.425, 0);
        floor.castShadow = true; floor.receiveShadow = true;
        building.add(floor);

        // Floor band (darker trim between floors)
        if (f > 0) {
          const bandGeo = new THREE.BoxGeometry(w * 1.02, floorHeight * 0.12, d * 1.02);
          const band = new THREE.Mesh(bandGeo, new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.6, metalness: 0.2 }));
          band.position.set(0, f * floorHeight + floorHeight * 0.425, 0);
          building.add(band);
        }

        // Windows on all four sides
        this._addWindowGrid(building, wallMat, winMat, w, d, floorHeight, f, floorCount);
      }

      // Roof
      const roofGeo = new THREE.BoxGeometry(w * 1.08, floorHeight * 0.6, d * 1.08);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(0, h, 0);
      roof.castShadow = true; roof.receiveShadow = true;
      building.add(roof);

      // Flat roof accent
      const accentGeo = new THREE.BoxGeometry(w * 1.02, floorHeight * 0.25, d * 1.02);
      const accent = new THREE.Mesh(accentGeo, new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5, metalness: 0.3 }));
      accent.position.set(0, h + floorHeight * 0.42, 0);
      building.add(accent);

      // Landmark features
      if (i === 0 && region.id === 'city') {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(w * 0.25, h * 0.25, 4),
          new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.2 })
        );
        spire.position.set(0, h + h * 0.12, 0);
        building.add(spire);
      } else if (i === 0 && region.id === 'coast') {
        const light = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 1.5, h, 12),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
        );
        light.position.set(0, h / 2, 0);
        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(1.8, 1.8, 2, 12),
          new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 0.8 })
        );
        lantern.position.set(0, h + 1, 0);
        building.add(light);
        building.add(lantern);
      }

      building.position.set(x, h / 2, z);
      building.castShadow = true; building.receiveShadow = true;
      building.userData.decorative = false;
      objs.push(building);
    }

    return objs;
  }

  /* Add windows to all four sides of a building floor */
  _addWindowGrid(building, wallMat, winMat, w, d, floorHeight, floorIdx, floorCount) {
    const winCountX = Math.max(2, Math.floor(w / 2.5));
    const winCountY = Math.max(1, Math.floor(d / 2.5));
    const winGeo = new THREE.BoxGeometry(0.7, 1.0, 0.05);

    const sides = [
      { axis: 'x', pos: w / 2 + 0.03, rotY: 0 },
      { axis: 'x', pos: -w / 2 - 0.03, rotY: Math.PI },
      { axis: 'z', pos: d / 2 + 0.03, rotY: Math.PI / 2 },
      { axis: 'z', pos: -d / 2 - 0.03, rotY: -Math.PI / 2 },
    ];

    for (const side of sides) {
      const wins = new THREE.InstancedMesh(winGeo, winMat, winCountX * winCountY);
      let wi = 0;
      for (let iy = 0; iy < winCountY; iy++) {
        for (let ix = 0; ix < winCountX; ix++) {
          const dummy = new THREE.Object3D();
          const fx = side.axis === 'x' ? side.pos : -w / 2 + ix * (w / (winCountX + 1));
          const fz = side.axis === 'z' ? side.pos : -d / 2 + iy * (d / (winCountY + 1));
          const fy = floorIdx * floorHeight + floorHeight * 0.42 + iy * (floorHeight * 0.85 / winCountY);
          dummy.position.set(fx, fy, fz);
          dummy.rotation.y = side.rotY;
          dummy.updateMatrix();
          wins.setMatrixAt(wi++, dummy.matrix);
        }
      }
      wins.castShadow = false; wins.receiveShadow = true;
      wins.userData.decorative = true;
      building.add(wins);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Vegetation (region-specific trees)                                 */
 /* ------------------------------------------------------------------ */

  _buildCellVegetation(wx, wz, region) {
    const objs = [];
    const half = CELL_SIZE / 2;
    const count = Math.floor(region.treeDensity * 40) + (Math.random() < region.treeDensity * 0.5 ? 1 : 0);
    if (count === 0) return objs;

    // Use InstancedMesh for performance
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 4.2, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8, metalness: 0.05 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.9, metalness: 0 }),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.9, metalness: 0 }),
      new THREE.MeshStandardMaterial({ color: 0x388e3c, roughness: 0.9, metalness: 0 })
    ];

    // Snow: white pines
    if (region.id === 'snow') {
      leafMats[0] = new THREE.MeshStandardMaterial({ color: 0xeef2f5, roughness: 0.9, metalness: 0 });
      leafMats[1] = new THREE.MeshStandardMaterial({ color: 0xdde5ea, roughness: 0.9, metalness: 0 });
      leafMats[2] = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
    }
    // Desert: sparse scrub
    if (region.id === 'desert') {
      leafMats[0] = new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.9, metalness: 0 });
      leafMats[1] = new THREE.MeshStandardMaterial({ color: 0x7a6a4a, roughness: 0.9, metalness: 0 });
      leafMats[2] = new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 0.9, metalness: 0 });
    }

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crowns = leafMats.map(lm => {
      const geo = new THREE.SphereGeometry(2.4, 10, 10);
      return new THREE.InstancedMesh(geo, lm, count);
    });

    const dummy = new THREE.Object3D();
    const matrices = [];
    for (let i = 0; i < count; i++) {
      const x = wx + Math.random() * CELL_SIZE;
      const z = wz + Math.random() * CELL_SIZE;
      // Avoid road center
      const dx = x - (wx + half), dz = z - (wz + half);
      if (Math.sqrt(dx * dx + dz * dz) < CELL_SIZE * 0.2) continue;

      dummy.position.set(x, 2.1, z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      const cy = 6.2 + Math.random() * 1.4;
      dummy.position.set(x, cy, z);
      dummy.scale.setScalar(0.85 + Math.random() * 0.3);
      dummy.updateMatrix();
      for (const cr of crowns) cr.setMatrixAt(i, dummy.matrix);
    }

    trunks.castShadow = true; trunks.receiveShadow = true;
    trunks.userData.decorative = true;
    objs.push(trunks);
    for (const cr of crowns) {
      cr.castShadow = true; cr.receiveShadow = true;
      cr.userData.decorative = true;
      objs.push(cr);
    }

    return objs;
  }

  /* ------------------------------------------------------------------ */
  /* Rocks                                                              */
  /* ------------------------------------------------------------------ */

  _buildCellRocks(wx, wz, region) {
    const objs = [];
    const count = Math.floor(region.rockDensity * 15);
    if (count === 0) return objs;
    const half = CELL_SIZE / 2;

    const rockGeo = new THREE.BoxGeometry(1, 1, 1);
    const rockMat = MAT.rock();

    for (let i = 0; i < count; i++) {
      const x = wx + Math.random() * CELL_SIZE;
      const z = wz + Math.random() * CELL_SIZE;
      const dx = x - (wx + half), dz = z - (wz + half);
      if (Math.sqrt(dx * dx + dz * dz) < CELL_SIZE * 0.15) continue;

      const s = randomRange(1, 4);
      const rock = new THREE.Mesh(
        new THREE.BoxGeometry(s, s * randomRange(0.4, 0.8), s),
        rockMat
      );
      rock.position.set(x, s * 0.3, z);
      rock.rotation.y = Math.random() * Math.PI;
      rock.castShadow = true; rock.receiveShadow = true;
      rock.userData.decorative = true;
      objs.push(rock);
    }
    return objs;
  }

  /* ------------------------------------------------------------------ */
  /* Street furniture (traffic lights, signs, barriers, lampposts)      */
  /* ------------------------------------------------------------------ */

  _buildCellStreetFurniture(wx, wz, region) {
    const objs = [];
    const half = CELL_SIZE / 2;

    // Lampposts along roads
    for (let i = 0; i < 4; i++) {
      const x = wx + Math.random() * CELL_SIZE;
      const z = wz + Math.random() * CELL_SIZE;
      const dx = x - (wx + half), dz = z - (wz + half);
      if (Math.sqrt(dx * dx + dz * dz) < CELL_SIZE * 0.25) continue;

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 5, 8),
        new THREE.MeshStandardMaterial({ color: 0x444444 })
      );
      post.position.set(x, 2.5, z);
      post.castShadow = true; post.receiveShadow = true;
      post.userData.decorative = true;
      objs.push(post);

      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.4, 8),
        new THREE.MeshStandardMaterial({ color: 0xffdd44, emissive: 0xffdd44, emissiveIntensity: 0.5 })
      );
      lamp.position.set(x, 5.1, z);
      objs.push(lamp);
    }

    // Traffic lights at intersections (city/racing)
    if (region.id === 'city' || region.id === 'racing') {
      for (let i = 0; i < 2; i++) {
        const x = wx + Math.random() * CELL_SIZE;
        const z = wz + Math.random() * CELL_SIZE;
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 3.5, 8),
          new THREE.MeshStandardMaterial({ color: 0x222222 })
        );
        pole.position.set(x, 1.75, z);
        pole.castShadow = true;
        pole.userData.decorative = true;
        objs.push(pole);

        const light = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.8, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xff0000, emissiveIntensity: 0.5 })
        );
        light.position.set(x + 0.25, 3.2, z);
        light.userData.trafficLight = true;
        light.userData.lightIndex = i;
        this.trafficLights.push(light);
        objs.push(light);
      }
    }

    // Barriers (racing / mountain)
    if (region.id === 'racing' || region.id === 'mountain') {
      for (let i = 0; i < 3; i++) {
        const x = wx + Math.random() * CELL_SIZE;
        const z = wz + Math.random() * CELL_SIZE;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.6, 3),
          new THREE.MeshStandardMaterial({ color: 0xef5350, roughness: 0.5 })
        );
        bar.position.set(x, 0.3, z);
        bar.rotation.y = Math.random() * Math.PI;
        bar.castShadow = true; bar.receiveShadow = true;
        bar.userData.decorative = true;
        objs.push(bar);
      }
    }

    return objs;
  }

  /* ------------------------------------------------------------------ */
  /* Water                                                              */
  /* ------------------------------------------------------------------ */

  _createWater() {
    const size = 900;
    const res = 64;
    const geo = new THREE.PlaneGeometry(size, size, res, res);
    geo.rotateX(-Math.PI / 2);
    // Place water in coast region area
    geo.position.set(900, 0.02, -300);

    const colors = [];
    const c = new THREE.Color(0x1a4a6a);
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(c.r, c.g, c.b);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      color: 0x1a4a6a, roughness: 0.15, metalness: 0.4,
      transparent: true, opacity: 0.85, vertexColors: true, envMapIntensity: 0.8
    });
    MAT.applyEnvMap(mat);

    this.water = new THREE.Mesh(geo, mat);
    this.water.receiveShadow = true;
    this.scene.add(this.water);
    this._waterPos = geo.attributes.position;
    this._waterCount = geo.attributes.position.count;
  }

  /* ------------------------------------------------------------------ */
  /* Update (animation, traffic, weather)                               */
  /* ------------------------------------------------------------------ */

  update(dt, playerPos) {
    this.time += dt;
    this.windTime += dt;

    // Update streaming
    const region = calcRegionAt(playerPos.x, playerPos.z);
    const loaded = this.streaming.update(playerPos.x, playerPos.z, region);

    // Animate water
    if (this.water && this._waterPos) {
      const pos = this._waterPos;
      const t = this.time;
      for (let i = 0; i < this._waterCount; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const wave = Math.sin(x * 0.02 + t * 3) * Math.cos(z * 0.02 + t * 2) * 0.15;
        pos.setY(i, wave);
      }
      pos.needsUpdate = true;
    }

    // Update traffic lights
    const now = Date.now() * 0.001;
    for (const light of this.trafficLights) {
      const cycle = (now + light.userData.lightIndex * 2) % 6;
      let color, emissive;
      if (cycle < 3) { color = 0xff0000; emissive = 0.8; } // red
      else if (cycle < 3.5) { color = 0xffaa00; emissive = 0.6; } // yellow
      else { color = 0x00ff00; emissive = 0.8; } // green
      light.material.emissive.setHex(color);
      light.material.emissiveIntensity = emissive;
    }

    // Update traffic
    this._updateTraffic(dt, playerPos);

    return loaded;
  }

  _initTrafficLanes() {
    // Define several closed-loop lane paths around the world.
    // Each lane is a list of waypoints {x, z} that traffic follows.
    const lanes = [];
    const R = 700;

    // Outer oval
    const oval = [];
    const ovalSegs = 24;
    for (let i = 0; i < ovalSegs; i++) {
      const a = (i / ovalSegs) * Math.PI * 2;
      oval.push({ x: Math.cos(a) * R * 1.4, z: Math.sin(a) * R * 0.9 });
    }
    lanes.push(oval);

    // Inner figure-8
    const fig8 = [];
    const figSegs = 32;
    for (let i = 0; i < figSegs; i++) {
      const t = (i / figSegs) * Math.PI * 2;
      fig8.push({ x: Math.sin(t) * R * 0.7, z: Math.sin(t * 2) * R * 0.5 });
    }
    lanes.push(fig8);

    // City grid loop (rectangular)
    const grid = [
      { x: -600, z: -600 }, { x: 600, z: -600 }, { x: 600, z: 600 }, { x: -600, z: 600 }
    ];
    lanes.push(grid);

    this.trafficLanes = lanes;
  }

  /* ------------------------------------------------------------------ */
  /* Traffic — improved AI with lane following, avoidance, lights       */
  /* ------------------------------------------------------------------ */

  spawnTraffic(count) {
    const colors = [0xff2222, 0x222222, 0xdddddd, 0x0055aa, 0x228822, 0x884400, 0xaa00aa, 0xffaa00];
    const sizes = [
      { w: 2.0, h: 1.5, l: 4.2, y: 0.95 }, // compact
      { w: 2.3, h: 1.6, l: 4.8, y: 1.0 }, // sedan
      { w: 2.5, h: 1.8, l: 5.2, y: 1.1 }, // suv
    ];

    // Start traffic spread across lanes
    for (let i = 0; i < count; i++) {
      this._spawnTrafficVehicle(colors, sizes);
    }
  }

  _spawnTrafficVehicle(colors, sizes) {
    // Pick a random lane and waypoint
    const lane = this.trafficLanes[Math.floor(Math.random() * this.trafficLanes.length)];
    const wp = lane[Math.floor(Math.random() * lane.length)];
    const laneIdx = this.trafficLanes.indexOf(lane);
    const wpIdx = lane.indexOf(wp);

    const size = sizes[Math.floor(Math.random() * sizes.length)];
    const col = colors[Math.floor(Math.random() * colors.length)];

    const geo = new THREE.BoxGeometry(size.w, size.h, size.l);
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.35 });
    MAT.applyEnvMap(mat);
    const m = new THREE.Mesh(geo, mat);

    // Add a roof detail for visual variety
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(size.w * 0.9, 0.15, size.l * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8, metalness: 0.1 })
    );
    roof.position.set(0, size.h / 2 + 0.08, 0);
    roof.castShadow = true; roof.receiveShadow = true;
    m.add(roof);

    m.position.set(wp.x, size.y, wp.z);
    m.castShadow = true; m.receiveShadow = true;
    this.scene.add(m);
    this.trafficMeshes.push(m);

    // Determine lane direction (next waypoint)
    const nextWp = lane[(wpIdx + 1) % lane.length];
    const dir = new THREE.Vector3(nextWp.x - wp.x, 0, nextWp.z - wp.z).normalize();

    const baseSpeed = 10 + Math.random() * 12;
    // SUVs/trucks slightly slower
    const speedMult = size.l > 4.8 ? 0.85 : 1.0;

    this.traffic.push({
      mesh: m,
      pos: new THREE.Vector3(wp.x, size.y, wp.z),
      dir: dir,
      lane: lane,
      laneIdx: laneIdx,
      wpIdx: wpIdx,
      speed: baseSpeed * speedMult,
      targetSpeed: baseSpeed * speedMult,
      size: size,
      brake: 0,
      state: 'cruise', // cruise, slow, stop
      stopTimer: 0,
    });
  }

  _updateTraffic(dt, playerPos) {
    const s = 2000; // world boundary

    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];

      // --- Despawn if too far from player ---
      const distToPlayer = tr.pos.distanceTo(playerPos);
      if (distToPlayer > this.trafficDespawnRadius) {
        this._despawnTraffic(i);
        i--;
        continue;
      }

      // --- Respawn if we're below max and far from player ---
      if (this.traffic.length < this.trafficMax && Math.random() < 0.005) {
        // occasional top-up spawn near player but not too close
        const angle = Math.random() * Math.PI * 2;
        const r = this.trafficSpawnRadius * 0.6 + Math.random() * this.trafficSpawnRadius * 0.4;
        const spawnPos = new THREE.Vector3(
          playerPos.x + Math.cos(angle) * r,
          0.95,
          playerPos.z + Math.sin(angle) * r
        );
        // Only spawn if not on top of player
        if (spawnPos.distanceTo(playerPos) > 60) {
          this._spawnTrafficVehicleNear(spawnPos);
        }
      }

      // --- Traffic light response ---
      let brakeFromLight = 0;
      for (const light of this.trafficLights) {
        const ld = tr.pos.distanceTo(light.position);
        if (ld < 12 && light.userData.trafficLight) {
          const cycle = (Date.now() * 0.001 + light.userData.lightIndex * 2) % 6;
          if (cycle < 3) brakeFromLight = 1.0; // red
          else if (cycle < 3.5) brakeFromLight = 0.5; // yellow
        }
      }

      // --- Player avoidance ---
      let avoidForce = new THREE.Vector3();
      const playerAvoid = this.playerAvoidRadius + tr.size.w * 0.5 + 1.0;
      const toPlayer = playerPos.clone().sub(tr.pos);
      const dist2d = Math.sqrt(toPlayer.x * toPlayer.x + toPlayer.z * toPlayer.z);
      if (dist2d < playerAvoid && dist2d > 0.5) {
        // Steer away from player
        const away = toPlayer.clone().normalize().negate();
        away.y = 0;
        avoidForce.addScaledVector(away, 1.0 / (dist2d + 0.1));
        // Also slow down
        brakeFromLight = Math.max(brakeFromLight, 0.6);
      }

      // --- Lane following: steer toward next waypoint ---
      const lane = tr.lane;
      const wp = lane[tr.wpIdx];
      const toWp = new THREE.Vector3(wp.x - tr.pos.x, 0, wp.z - tr.pos.z);
      const distToWp = toWp.length();

      if (distToWp < 40) {
        // Advance to next waypoint
        tr.wpIdx = (tr.wpIdx + 1) % lane.length;
        const nextWp = lane[tr.wpIdx];
        tr.dir.set(nextWp.x - wp.x, 0, nextWp.z - wp.z).normalize();
      }

      // Desired direction blends current dir with waypoint direction
      const desiredDir = tr.dir.clone();
      if (distToWp < 200) {
        const wpDir = toWp.clone().normalize();
        // Blend: closer to waypoint = follow it more
        const blend = 1.0 - Math.min(1, distToWp / 200);
        desiredDir.lerp(wpDir, blend).normalize();
      }

      // Steering: turn toward desired direction
      const currentAngle = Math.atan2(tr.dir.x, tr.dir.z);
      const desiredAngle = Math.atan2(desiredDir.x, desiredDir.z);
      let angleDiff = desiredAngle - currentAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const steerRate = 2.5 * dt;
      const newAngle = currentAngle + Math.max(-steerRate, Math.min(steerRate, angleDiff));
      tr.dir.set(Math.sin(newAngle), 0, Math.cos(newAngle));

      // Avoidance: add lateral steer
      if (avoidForce.length() > 0.01) {
        avoidForce.normalize();
        const avoidAngle = Math.atan2(avoidForce.x, avoidForce.z);
        const diff = avoidAngle - currentAngle;
        // Apply avoidance as extra steer
        const steerAdd = Math.max(-1, Math.min(1, diff)) * 1.5 * dt;
        const avoidNewAngle = currentAngle + steerAdd;
        tr.dir.set(Math.sin(avoidNewAngle), 0, Math.cos(avoidNewAngle));
      }

      // --- Speed control ---
      // Brake for traffic lights and player
      if (brakeFromLight > 0) {
        tr.state = 'slow';
        tr.targetSpeed = tr.speed * (1 - brakeFromLight * 0.8);
      } else if (tr.state === 'slow' || tr.state === 'stop') {
        // Resume cruising after hazard passes
        tr.state = 'cruise';
        tr.targetSpeed = 10 + Math.random() * 12;
      }

      // Smooth speed changes
      const speedDiff = tr.targetSpeed - tr.speed;
      const accel = 8 * dt;
      tr.speed += Math.max(-accel, Math.min(accel, speedDiff));
      tr.speed = Math.max(2, Math.min(30, tr.speed));

      // --- Move ---
      tr.pos.addScaledVector(tr.dir, tr.speed * dt);

      // World boundary wrap
      if (tr.pos.x > s) tr.pos.x = -s;
      if (tr.pos.x < -s) tr.pos.x = s;
      if (tr.pos.z > s) tr.pos.z = -s;
      if (tr.pos.z < -s) tr.pos.z = s;

      tr.mesh.position.copy(tr.pos);

      // Orient to movement
      if (tr.speed > 0.5) {
        tr.mesh.lookAt(
          tr.pos.x + tr.dir.x, tr.pos.y, tr.pos.z + tr.dir.z
        );
      }

      // Brake light visual
      const braking = brakeFromLight > 0.3;
      tr.brake = braking ? 1 : 0;
    }
  }

  _despawnTraffic(index) {
    const tr = this.traffic[index];
    if (tr.mesh) {
      this.scene.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      tr.mesh.material.dispose();
    }
    const meshIdx = this.trafficMeshes.indexOf(tr.mesh);
    if (meshIdx >= 0) this.trafficMeshes.splice(meshIdx, 1);
    this.traffic.splice(index, 1);
  }

  _spawnTrafficVehicleNear(spawnPos) {
    const colors = [0xff2222, 0x222222, 0xdddddd, 0x0055aa, 0x228822, 0x884400, 0xaa00aa, 0xffaa00];
    const sizes = [
      { w: 2.0, h: 1.5, l: 4.2, y: 0.95 },
      { w: 2.3, h: 1.6, l: 4.8, y: 1.0 },
      { w: 2.5, h: 1.8, l: 5.2, y: 1.1 },
    ];
    const size = sizes[Math.floor(Math.random() * sizes.length)];
    const col = colors[Math.floor(Math.random() * colors.length)];

    const geo = new THREE.BoxGeometry(size.w, size.h, size.l);
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.35 });
    MAT.applyEnvMap(mat);
    const m = new THREE.Mesh(geo, mat);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(size.w * 0.9, 0.15, size.l * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8, metalness: 0.1 })
    );
    roof.position.set(0, size.h / 2 + 0.08, 0);
    roof.castShadow = true; roof.receiveShadow = true;
    m.add(roof);

    m.position.set(spawnPos.x, size.y, spawnPos.z);
    m.castShadow = true; m.receiveShadow = true;
    this.scene.add(m);
    this.trafficMeshes.push(m);

    // Random direction
    const angle = Math.random() * Math.PI * 2;
    const dir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));

    const baseSpeed = 10 + Math.random() * 12;
    const speedMult = size.l > 4.8 ? 0.85 : 1.0;

    this.traffic.push({
      mesh: m,
      pos: new THREE.Vector3(spawnPos.x, size.y, spawnPos.z),
      dir: dir,
      lane: null,
      laneIdx: -1,
      wpIdx: -1,
      speed: baseSpeed * speedMult,
      targetSpeed: baseSpeed * speedMult,
      size: size,
      brake: 0,
      state: 'cruise',
      stopTimer: 0,
    });
  }


  getHeight(x, z) {
    return 0;
  }

  regionAt(x, z) {
    return calcRegionAt(x, z);
  }

  cleanup() {
    this.streaming = null;
    if (this.water) this.scene.remove(this.water);
  }
}
