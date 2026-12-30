import {
  PlaneGeometry, Mesh, MeshStandardMaterial, InstancedMesh,
  BoxGeometry, CylinderGeometry, ConeGeometry, CircleGeometry,
  Group, Vector3, MathUtils, Object3D, BufferGeometry,
  Float32BufferAttribute, Uint16BufferAttribute
} from './three/build/three.module.js';
import { CONFIG } from './config.js';

const GRASS = 0x3b6e3b;
const SAND = 0xd4c58a;
const ROCK = 0x6e6e6e;
const ASPHALT = 0x2a2a2f;

const _v = new Vector3();

export class World {
  constructor(scene) {
    this.scene = scene;
    this.terrain = null;
    this.roadGroup = new Group();
    this.envGroup = new Group();
    this.traffic = [];
    this.trafficMeshes = [];
    this.scene.add(this.roadGroup);
    this.scene.add(this.envGroup);
  }

  init() {
    this.createTerrain();
    this.createRoadNetwork();
    this.createEnvironment();
    this.spawnTraffic(16);
  }

  createTerrain() {
    const size = CONFIG.worldSize;
    const res = 64;
    const geo = new PlaneGeometry(size, size, res, res);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const x = v.x, z = v.z;
      let h = Math.sin(x * 0.003) * Math.cos(z * 0.003) * 4;
      h += Math.sin(x * 0.007 + z * 0.005) * 2.5;
      h += Math.sin(x * 0.015) * 1.5;
      const dist = Math.sqrt(x*x + z*z) / size;
      h *= (1 - dist * 0.6);
      v.y = h;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const mat = new MeshStandardMaterial({ color: GRASS, roughness: 0.9, metalness: 0.05 });
    this.terrain = new Mesh(geo, mat);
    this.terrain.receiveShadow = true;
    this.terrain.castShadow = true;
    this.scene.add(this.terrain);

    this.addPatch(0, 0, 300, SAND);
    this.addPatch(-600, 800, 400, ROCK);
    this.addPatch(900, -700, 350, SAND);
  }

  addPatch(x, z, radius, color) {
    const geo = new CircleGeometry(radius, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 });
    const m = new Mesh(geo, mat);
    m.position.set(x, 0.06, z);
    m.receiveShadow = true;
    this.scene.add(m);
  }

  makeRibbon(pts, width, yOffset = 0.07) {
    const shape = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const next = pts[(i + 1) % pts.length];
      const dx = next.x - p.x, dz = next.z - p.z;
      const len = Math.sqrt(dx*dx + dz*dz) || 1;
      const nx = -dz / len, nz = dx / len;
      shape.push({ x: p.x + nx*width*0.5, z: p.z + nz*width*0.5 });
      shape.push({ x: p.x - nx*width*0.5, z: p.z - nz*width*0.5 });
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

  createRoadNetwork() {
    const roadMat = new MeshStandardMaterial({ color: ASPHALT, roughness: 0.8, metalness: 0.2 });
    const main = [
      { x: -1400, z: -1400 }, { x: 1400, z: -1400 }, { x: 1400, z: 1400 }, { x: -1400, z: 1400 }
    ];
    const geo = this.makeRibbon(main, 22);
    const road = new Mesh(geo, roadMat);
    road.receiveShadow = true;
    this.roadGroup.add(road);

    // Center line dashed
    const lineMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    for (let i = -1300; i < 1300; i += 60) {
      const lg = new BoxGeometry(0.6, 0.08, 24);
      const lm = new Mesh(lg, lineMat);
      lm.position.set(0, 0.09, i);
      lm.receiveShadow = true;
      this.roadGroup.add(lm);
    }
  }

  createEnvironment() {
    const trunkGeo = new CylinderGeometry(0.6, 0.8, 4, 8);
    const leafGeo = new ConeGeometry(2.2, 6, 8);
    leafGeo.translate(0, 3, 0);
    const trunkMat = new MeshStandardMaterial({ color: 0x3e2723 });
    const leafMat = new MeshStandardMaterial({ color: 0x1b5e20 });
    const treeCount = 180;
    const trees = new InstancedMesh(trunkGeo, trunkMat, treeCount);
    const trees2 = new InstancedMesh(leafGeo, leafMat, treeCount);
    const dummy = new Object3D();
    for (let i = 0; i < treeCount; i++) {
      const x = (Math.random() - 0.5) * CONFIG.worldSize * 0.9;
      const z = (Math.random() - 0.5) * CONFIG.worldSize * 0.9;
      dummy.position.set(x, 2, z);
      dummy.updateMatrix();
      trees.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 5, z);
      dummy.updateMatrix();
      trees2.setMatrixAt(i, dummy.matrix);
    }
    trees.castShadow = true; trees.receiveShadow = true;
    trees2.castShadow = true; trees2.receiveShadow = true;
    this.envGroup.add(trees);
    this.envGroup.add(trees2);

    const bMat = new MeshStandardMaterial({ color: 0xdddddd });
    const bMat2 = new MeshStandardMaterial({ color: 0xbbbbbb });
    for (let i = 0; i < 36; i++) {
      const x = (Math.random() - 0.5) * CONFIG.worldSize * 0.85;
      const z = (Math.random() - 0.5) * CONFIG.worldSize * 0.85;
      const w = 6 + Math.random() * 14;
      const h = 8 + Math.random() * 40;
      const d = 6 + Math.random() * 14;
      const geo = new BoxGeometry(w, h, d);
      const m = new Mesh(geo, i % 3 === 0 ? bMat : bMat2);
      m.position.set(x, h/2, z);
      m.castShadow = true; m.receiveShadow = true;
      this.envGroup.add(m);
    }
  }

  spawnTraffic(count) {
    const mat = new MeshStandardMaterial({ color: 0x444444 });
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * CONFIG.worldSize * 0.6;
      const z = (Math.random() - 0.5) * CONFIG.worldSize * 0.6;
      const geo = new BoxGeometry(2, 1.4, 4.2);
      const m = new Mesh(geo, mat);
      m.position.set(x, 0.9, z);
      m.castShadow = true; m.receiveShadow = true;
      this.roadGroup.add(m);
      this.trafficMeshes.push(m);
      this.traffic.push({ mesh: m, pos: new Vector3(x, 0.9, z), dir: new Vector3(0,0,1), speed: 15 + Math.random()*15 });
    }
  }

  getHeight(x, z) {
    return 0;
  }

  update(dt, playerPos) {
    const s = CONFIG.worldSize * 0.5;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      t.pos.addScaledVector(t.dir, t.speed * dt);
      if (t.pos.x > s) t.pos.x = -s;
      if (t.pos.x < -s) t.pos.x = s;
      if (t.pos.z > s) t.pos.z = -s;
      if (t.pos.z < -s) t.pos.z = s;
      t.mesh.position.copy(t.pos);
    }
  }

  cleanup() {}
}
