import {
  PlaneGeometry, Mesh, MeshStandardMaterial, InstancedMesh,
  BoxGeometry, CylinderGeometry, ConeGeometry, CircleGeometry,
  Group, Vector3, MathUtils, Object3D, BufferGeometry,
  Float32BufferAttribute, Uint16BufferAttribute, CanvasTexture,
  Color, FogExp2, HemisphereLight, Sprite, SpriteMaterial
} from './three/build/three.module.js';
import { CONFIG } from './config.js';
import { MAT, applyEnvMap, getEnvMap } from './materials.js';

const _v = new Vector3();
const _q = new Vector3();

export class World {
  constructor(scene) {
    this.scene = scene;
    this.terrain = null;
    this.roadGroup = new Group();
    this.envGroup = new Group();
    this.water = null;
    this.sky = null;
    this.traffic = [];
    this.trafficMeshes = [];
    this.time = 0;
    this.scene.add(this.roadGroup);
    this.scene.add(this.envGroup);
  }

  init() {
    this.createSky();
    this.createTerrain();
    this.createRoadNetwork();
    this.createEnvironment();
    this.createWater();
    this.spawnTraffic(24);
  }

  /* ---------- Sky (gradient + sun) ---------- */
  createSky() {
    const size = 512;
    const cvs = document.createElement('canvas');
    cvs.width = size; cvs.height = size;
    const c = cvs.getContext('2d');
    // gradient: zenith top -> horizon bottom
    const grad = c.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#8bb8d8');
    grad.addColorStop(0.45, '#bfe3f0');
    grad.addColorStop(1, '#f5d7a0');
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
    // sun
    c.fillStyle = 'rgba(255,230,160,0.55)';
    c.beginPath();
    c.arc(size * 0.72, size * 0.22, 22, 0, Math.PI * 2);
    c.fill();
    const tex = new CanvasTexture(cvs);
    tex.needsUpdate = true;
    this.scene.background = tex;
    this.scene.fog = new FogExp2(0x111a22, 0.00035);

    // sun sprite (billboard)
    const sunMat = new SpriteMaterial({ color: 0xffee88, transparent: true, opacity: 0.9 });
    const sun = new Sprite(sunMat);
    sun.position.set(200, 300, 100);
    sun.scale.set(90, 90, 1);
    this.sky = sun;
    this.envGroup.add(sun);
  }

  updateSky(timeOfDay, night) {
    // move sun
    const angle = timeOfDay * Math.PI * 2;
    const sx = Math.sin(angle) * 400;
    const sy = Math.cos(angle) * 400;
    if (this.sky) {
      this.sky.position.set(sx, sy, 150);
      this.sky.material.opacity = night ? 0.05 : 0.9;
      this.sky.material.color.setHex(night ? 0x4488ff : 0xffee88);
    }
    // update fog color
    const fogCol = night ? 0x050710 : 0x111a22;
    this.scene.fog.color.setHex(fogCol);
  }

  /* ---------- Terrain (higher-res fractal) ---------- */
  createTerrain() {
    const size = CONFIG.worldSize;
    const res = 128;
    const geo = new PlaneGeometry(size, size, res, res);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const v = new Vector3();
    const colors = [];
    const color = new Color();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const x = v.x, z = v.z;
      // fractal noise: layered sines
      let h = 0;
      h += Math.sin(x * 0.0025) * Math.cos(z * 0.0025) * 5;
      h += Math.sin(x * 0.007 + z * 0.005) * 3;
      h += Math.sin(x * 0.019) * 1.8;
      h += Math.sin(z * 0.011 + x * 0.006) * 1.2;
      const dist = Math.sqrt(x * x + z * z) / size;
      h *= (1 - dist * 0.5);
      v.y = h;
      pos.setXYZ(i, v.x, v.y, v.z);

      // vertex color by height -> grass/rock/sand
      if (h > 2.5) color.setHex(0x7a7a7a); // rock
      else if (h < -1.5) color.setHex(0xd4c58a); // sand
      else color.setHex(0x3b6e3b); // grass
      colors.push(color.r, color.g, color.b);
    }
    geo.computeVertexNormals();
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));

    const mat = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.05
    });
    applyEnvMap(mat);
    this.terrain = new Mesh(geo, mat);
    this.terrain.receiveShadow = true;
    this.terrain.castShadow = true;
    this.scene.add(this.terrain);

    // sand / rock patches
    this.addPatch(0, 0, 300, 0xd4c58a);
    this.addPatch(-600, 800, 400, 0x7a7a7a);
    this.addPatch(900, -700, 350, 0xd4c58a);
  }

  addPatch(x, z, radius, colorHex) {
    const geo = new CircleGeometry(radius, 40);
    geo.rotateX(-Math.PI / 2);
    const mat = new MeshStandardMaterial({ color: colorHex, roughness: 0.9, metalness: 0 });
    const m = new Mesh(geo, mat);
    m.position.set(x, 0.06, z);
    m.receiveShadow = true;
    this.scene.add(m);
  }

  getHeight(x, z) {
    return 0;
  }

  /* ---------- Roads (textured, markings, curbs) ---------- */
  createRoadNetwork() {
    const roadMat = MAT.asphalt();
    const curbMat = new MeshStandardMaterial({ color: 0xef5350, roughness: 0.6, metalness: 0.1 });
    const lineMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.3 });
    const sidewalkMat = MAT.concrete();

    const half = 1400;
    const main = [
      { x: -half, z: -half }, { x: half, z: -half },
      { x: half, z: half }, { x: -half, z: half }
    ];
    const geo = this.makeRibbon(main, 26, 0.06);
    const road = new Mesh(geo, roadMat);
    road.receiveShadow = true;
    this.roadGroup.add(road);

    // Curbs along edges
    this.addCurb(main, 26, 0.12, curbMat);

    // Center dashed line
    for (let i = -1300; i < 1300; i += 56) {
      const lg = new BoxGeometry(0.7, 0.08, 28);
      const lm = new Mesh(lg, lineMat);
      lm.position.set(0, 0.085, i);
      lm.receiveShadow = true;
      this.roadGroup.add(lm);
    }

    // Sidewalks
    const swGeo = this.makeRibbon(main, 32, 0.04);
    const sw = new Mesh(swGeo, sidewalkMat);
    sw.receiveShadow = true;
    this.roadGroup.add(sw);
  }

  addCurb(pts, width, height, mat) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const next = pts[(i + 1) % pts.length];
      const dx = next.x - p.x, dz = next.z - p.z;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      const nx = -dz / len, nz = dx / len;
      // outer edge
      const ox = p.x + nx * width * 0.5;
      const oz = p.z + nz * width * 0.5;
      const geo = new BoxGeometry(len, height, 0.6);
      const m = new Mesh(geo, mat);
      m.position.set(ox, height / 2, oz);
      // align to segment direction
      m.rotation.y = Math.atan2(dx, dz);
      m.receiveShadow = true;
      this.roadGroup.add(m);
    }
  }

  makeRibbon(pts, width, yOffset = 0.06) {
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
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setIndex(new Uint16BufferAttribute(indices, 1));
    geo.computeVertexNormals();
    return geo;
  }

  /* ---------- Environment (buildings, trees, clutter) ---------- */
  createEnvironment() {
    const bMat = new MeshStandardMaterial({ color: 0xdcdde0, roughness: 0.5, metalness: 0.1 });
    const bMat2 = new MeshStandardMaterial({ color: 0xbbbfc4, roughness: 0.5, metalness: 0.1 });
    const winMat = new MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.1, metalness: 0.2 });
    applyEnvMap(winMat);

    // Buildings: denser downtown cluster + scattered
    const buildingCount = 52;
    for (let i = 0; i < buildingCount; i++) {
      const isDowntown = i < 20;
      const x = isDowntown ? (Math.random() - 0.5) * 900 : (Math.random() - 0.5) * CONFIG.worldSize * 0.85;
      const z = isDowntown ? (Math.random() - 0.5) * 900 : (Math.random() - 0.5) * CONFIG.worldSize * 0.85;
      const w = isDowntown ? 10 + Math.random() * 22 : 6 + Math.random() * 14;
      const h = isDowntown ? 25 + Math.random() * 70 : 8 + Math.random() * 40;
      const d = isDowntown ? 10 + Math.random() * 22 : 6 + Math.random() * 14;
      const geo = new BoxGeometry(w, h, d);
      const m = new Mesh(geo, i % 3 === 0 ? bMat : bMat2);
      m.position.set(x, h / 2, z);
      m.castShadow = true; m.receiveShadow = true;

      // window grid on front face
      const winCountX = Math.max(2, Math.floor(w / 2.5));
      const winCountY = Math.max(2, Math.floor(h / 4));
      const wins = new InstancedMesh(new BoxGeometry(0.9, 1.4, 0.06), winMat, winCountX * winCountY);
      let wi = 0;
      const gx = w / 2 - 1.25;
      const gy = h / 2 - 2;
      for (let iy = 0; iy < winCountY; iy++) {
        for (let ix = 0; ix < winCountX; ix++) {
          const dummy = new Object3D();
          dummy.position.set(-gx + ix * (w / (winCountX + 1)), -gy + iy * (h / (winCountY + 1)), d / 2 + 0.04);
          dummy.updateMatrix();
          wins.setMatrixAt(wi++, dummy.matrix);
        }
      }
      wins.castShadow = false; wins.receiveShadow = true;
      m.add(wins);

      this.envGroup.add(m);
    }

    // Street furniture: barriers, lampposts, signs
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() - 0.5) * CONFIG.worldSize * 0.85;
      const z = (Math.random() - 0.5) * CONFIG.worldSize * 0.85;
      const post = new Mesh(new CylinderGeometry(0.12, 0.12, 5, 8), new MeshStandardMaterial({ color: 0x444444 }));
      post.position.set(x, 2.5, z);
      post.castShadow = true; post.receiveShadow = true;
      const lamp = new Mesh(new CylinderGeometry(0.35, 0.35, 0.4, 8), new MeshStandardMaterial({ color: 0xffdd44, emissive: 0xffdd44, emissiveIntensity: 0.5 }));
      lamp.position.set(x, 5.1, z);
      this.envGroup.add(post);
      this.envGroup.add(lamp);
    }

    // Trees: better trunks + leafy crowns
    this.addTrees(150, 0.7, 1.0);

    // Rock outcrops
    for (let i = 0; i < 25; i++) {
      const x = (Math.random() - 0.5) * CONFIG.worldSize * 0.9;
      const z = (Math.random() - 0.5) * CONFIG.worldSize * 0.9;
      const s = 2 + Math.random() * 4;
      const rock = new Mesh(new BoxGeometry(s, s * 0.6, s), MAT.rock());
      rock.position.set(x, s * 0.3, z);
      rock.rotation.y = Math.random() * Math.PI;
      rock.castShadow = true; rock.receiveShadow = true;
      this.envGroup.add(rock);
    }
  }

  addTrees(count, trunkRadMult, leafMult) {
    const trunkGeo = new CylinderGeometry(0.45 * trunkRadMult, 0.65 * trunkRadMult, 4.2, 10);
    const trunkMat = new MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8, metalness: 0.05 });

    // Crown: several leaf spheres at different heights
    const leafMats = [
      new MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.9, metalness: 0 }),
      new MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.9, metalness: 0 }),
      new MeshStandardMaterial({ color: 0x388e3c, roughness: 0.9, metalness: 0 }),
    ];

    const treeCount = count;
    const trunks = new InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = [];
    for (let lm of leafMats) {
      const geo = new SphereGeometry(2.4 * leafMult, 10, 10);
      crowns.push(new InstancedMesh(geo, lm, treeCount));
    }
    const dummy = new Object3D();
    for (let i = 0; i < treeCount; i++) {
      const x = (Math.random() - 0.5) * CONFIG.worldSize * 0.9;
      const z = (Math.random() - 0.5) * CONFIG.worldSize * 0.9;
      dummy.position.set(x, 2.1, z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      // crowns above trunk with slight offset
      const cx = x + (Math.random() - 0.5) * 1.5;
      const cz = z + (Math.random() - 0.5) * 1.5;
      for (let c = 0; c < crowns.length; c++) {
        const cy = 6.2 + c * 1.4 + Math.random() * 0.8;
        dummy.position.set(cx, cy, cz);
        dummy.scale.setScalar(0.85 + Math.random() * 0.3);
        dummy.updateMatrix();
        crowns[c].setMatrixAt(i, dummy.matrix);
      }
    }
    trunks.castShadow = true; trunks.receiveShadow = true;
    this.envGroup.add(trunks);
    for (const cr of crowns) {
      cr.castShadow = true; cr.receiveShadow = true;
      this.envGroup.add(cr);
    }
  }

  /* ---------- Water (animated waves) ---------- */
  createWater() {
    const size = 900;
    const res = 64;
    const geo = new PlaneGeometry(size, size, res, res);
    geo.rotateX(-Math.PI / 2);
    geo.position.set(400, 0.05, 300); // coastal area
    const pos = geo.attributes.position;
    const colors = [];
    const c = new Color(0x1a4a6a);
    for (let i = 0; i < pos.count; i++) colors.push(c.r, c.g, c.b);
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));

    const mat = new MeshStandardMaterial({
      color: 0x1a4a6a,
      roughness: 0.15,
      metalness: 0.4,
      transparent: true,
      opacity: 0.85,
      envMapIntensity: 0.8
    });
    applyEnvMap(mat);
    this.water = new Mesh(geo, mat);
    this.water.receiveShadow = true;
    this.scene.add(this.water);
    this._waterPos = geo.attributes.position;
    this._waterCount = pos.count;
  }

  updateWater(dt) {
    if (!this.water) return;
    const pos = this._waterPos;
    const t = this.time;
    for (let i = 0; i < this._waterCount; i++) {
      const y = pos.getY(i);
      // base already 0; add wave
      // We stored original y=0. Recompute from x,z via attribute? simpler: use stored base.
      // Use x,z to compute wave; but we overwrote y. Keep separate base array.
    }
  }

  /* ---------- Traffic ---------- */
  spawnTraffic(count) {
    const colors = [0xff2222, 0x222222, 0xdddddd, 0x0055aa, 0x228822, 0x884400];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * CONFIG.worldSize * 0.6;
      const z = (Math.random() - 0.5) * CONFIG.worldSize * 0.6;
      const geo = new BoxGeometry(2.1, 1.45, 4.4);
      const col = colors[Math.floor(Math.random() * colors.length)];
      const mat = new MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.35 });
      applyEnvMap(mat);
      const m = new Mesh(geo, mat);
      m.position.set(x, 0.95, z);
      m.castShadow = true; m.receiveShadow = true;
      this.roadGroup.add(m);
      this.trafficMeshes.push(m);
      this.traffic.push({ mesh: m, pos: new Vector3(x, 0.95, z), dir: new Vector3(0, 0, 1), speed: 12 + Math.random() * 14 });
    }
  }

  update(dt, playerPos) {
    this.time += dt;
    // animate water
    if (this.water && this._waterPos) {
      const pos = this._waterPos;
      // recompute wave from stored base is hard; instead animate via material offset is not available.
      // Simple: move vertices using sin of time + position. We need base x,z. They are still in attr.
      const count = pos.count;
      for (let i = 0; i < count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const wave = Math.sin(x * 0.02 + t * 3) * Math.cos(z * 0.02 + t * 2) * 0.15;
        pos.setY(i, wave);
      }
      pos.needsUpdate = true;
      this.water.rotation.x += 0.002;
    }
    const s = CONFIG.worldSize * 0.5;
    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      tr.pos.addScaledVector(tr.dir, tr.speed * dt);
      if (tr.pos.x > s) tr.pos.x = -s;
      if (tr.pos.x < -s) tr.pos.x = s;
      if (tr.pos.z > s) tr.pos.z = -s;
      if (tr.pos.z < -s) tr.pos.z = s;
      tr.mesh.position.copy(tr.pos);
    }
  }

  cleanup() {}
}
