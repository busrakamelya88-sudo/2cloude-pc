/* -------------------------------------------------------------------------- */
/* Vehicle — Detailed Procedural Automobiles (Round 1+)                       */
/*                                                                             */
/* Builds each of the 40 vehicles from separated panels: body, fenders, hood, */
/* trunk, roof, pillars, glass, grille, bumpers, lights, spoiler, detailed     */
/* wheels (tire tread + multi-spoke rim + brake disc/caliper + lug nuts +     */
/* suspension arms/coil/damper), side mirrors, exhaust, badges, and detailed   */
/* interior (dash, gauges, steering wheel, seats, door panels, pedals).       */
/* -------------------------------------------------------------------------- */

import {
  Mesh, MeshStandardMaterial, Group, BoxGeometry, CylinderGeometry,
  TorusGeometry, SphereGeometry, RingGeometry, ConeGeometry,
  LatheGeometry, Shape, ExtrudeGeometry, Vector3, Color
} from './three/build/three.module.js';
import { MAT, applyEnvMap } from './materials.js';
import { VEHICLE_STYLES, VEHICLE_PHYSICS } from './config.js';

const _v = new Vector3();

/* -------------------------------------------------------------------------- */
/* Geometry helpers — reusable curved / panel primitives                      */
/* -------------------------------------------------------------------------- */

// A smooth curved panel (fender / hood / roof) built from a lathe profile.
function lathePanel(points, radiusSegs = 24, color, matOverride, rotation = { x: 0, y: 0, z: 0 }) {
  const geo = new LatheGeometry(points, radiusSegs, 0, Math.PI * 2);
  const mat = matOverride || MAT.carPaint(color || 0xffffff);
  const m = new Mesh(geo, mat);
  m.rotation.set(rotation.x, rotation.y, rotation.z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// An extruded flat panel (grille, lip spoiler, side skirt).
function extrudePanel(shape, depth, color, matOverride, rotation = { x: 0, y: 0, z: 0 }, position = { x: 0, y: 0, z: 0 }) {
  const geo = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  const mat = matOverride || new MeshStandardMaterial({ color: color || 0x111111, roughness: 0.6, metalness: 0.2 });
  const m = new Mesh(geo, mat);
  m.rotation.set(rotation.x, rotation.y, rotation.z);
  m.position.set(position.x, position.y, position.z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Build a detailed wheel assembly: tire + rim + brake disc + caliper + lug nuts + suspension.
function buildWheel(wheelRad, style, side, front, tireMat, rimMat, brakeMat, caliperMat, suspensionMat) {
  const wg = new Group();
  const width = 0.36;

  // ---------- Tire with tread ----------
  const tireGeo = new CylinderGeometry(wheelRad, wheelRad, width, 48);
  const pos = tireGeo.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.sqrt(v.x * v.x + v.z * v.z);
    const tread = Math.sin(v.x * 60 + v.z * 60) * 0.015;
    const scale = 1 + tread;
    pos.setXYZ(i, v.x * scale, v.y, v.z * scale);
  }
  tireGeo.computeVertexNormals();
  const tire = new Mesh(tireGeo, tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true; tire.receiveShadow = true;
  wg.add(tire);

  // ---------- Brake disc ----------
  const discRad = wheelRad * 0.72;
  const disc = new Mesh(new CylinderGeometry(discRad, discRad, 0.09, 48), brakeMat);
  disc.rotation.z = Math.PI / 2;
  disc.position.set(0, 0, -0.055);
  disc.castShadow = true; disc.receiveShadow = true;
  wg.add(disc);

  // ---------- Brake caliper ----------
  const cal = new Mesh(new BoxGeometry(0.12, wheelRad * 0.42, 0.14), caliperMat);
  cal.rotation.z = Math.PI / 2;
  cal.position.set(0, 0, discRad + 0.06);
  cal.castShadow = true; cal.receiveShadow = true;
  wg.add(cal);

  // ---------- Rim ----------
  const rim = buildRim(wheelRad, style, rimMat);
  wg.add(rim);

  // ---------- Lug nuts ----------
  const lugMat = new MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.9, roughness: 0.2 });
  for (let s = 0; s < 5; s++) {
    const ang = (s / 5) * Math.PI * 2;
    const lug = new Mesh(new CylinderGeometry(0.035, 0.035, 0.12, 8), lugMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(Math.cos(ang) * (wheelRad * 0.58), Math.sin(ang) * (wheelRad * 0.58), -0.06);
    lug.castShadow = true; lug.receiveShadow = true;
    wg.add(lug);
  }

  // ---------- Suspension (visible) ----------
  // Upper control arm
  const uca = new Mesh(new BoxGeometry(0.05, 0.05, wheelRad * 0.50), suspensionMat);
  uca.rotation.z = Math.PI / 2;
  uca.position.set(0, wheelRad + 0.22, 0);
  uca.castShadow = true; uca.receiveShadow = true;
  uca.userData = { isSuspension: true };
  wg.add(uca);
  // Lower control arm
  const lca = new Mesh(new BoxGeometry(0.05, 0.05, wheelRad * 0.58), suspensionMat);
  lca.rotation.z = Math.PI / 2;
  lca.position.set(0, wheelRad - 0.14, 0);
  lca.castShadow = true; lca.receiveShadow = true;
  lca.userData = { isSuspension: true };
  wg.add(lca);
  // Coil spring
  const spring = new Mesh(new CylinderGeometry(0.06, 0.06, wheelRad * 0.70, 20), suspensionMat);
  spring.rotation.z = Math.PI / 2;
  spring.position.set(0, wheelRad, 0);
  spring.castShadow = true; spring.receiveShadow = true;
  spring.userData = { isSuspension: true };
  wg.add(spring);
  // Damper
  const damper = new Mesh(new CylinderGeometry(0.04, 0.04, wheelRad * 0.78, 12), new MeshStandardMaterial({ color: 0x1a1a1a }));
  damper.rotation.z = Math.PI / 2;
  damper.position.set(0.08, wheelRad, 0);
  damper.castShadow = true; damper.receiveShadow = true;
  damper.userData = { isSuspension: true };
  wg.add(damper);

  wg.position.y = wheelRad + 0.08;
  wg.userData = { side, front, wheelRad };
  return wg;
}

// A multi-spoke wheel rim.
function buildRim(wheelRad, style, rimMat) {
  const grp = new Group();
  const hubRad = wheelRad * 0.30;
  const innerRad = wheelRad * 0.42;
  const outerRad = wheelRad * 0.82;

  // Center hub
  const hub = new Mesh(new CylinderGeometry(hubRad, hubRad, 0.40, 32), rimMat);
  hub.rotation.z = Math.PI / 2;
  hub.castShadow = true; hub.receiveShadow = true;
  grp.add(hub);

  if (style === 'steel') {
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.06, wheelRad * 0.52, 0.40), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.50), Math.sin(ang) * (wheelRad * 0.50), 0);
      spoke.castShadow = true; spoke.receiveShadow = true;
      grp.add(spoke);
    }
  } else if (style === 'f1') {
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const blade = new Mesh(new BoxGeometry(0.04, wheelRad * 0.64, 0.36), rimMat);
      blade.position.set(Math.cos(ang) * (wheelRad * 0.48), Math.sin(ang) * (wheelRad * 0.48), 0);
      blade.castShadow = true; blade.receiveShadow = true;
      grp.add(blade);
    }
  } else if (style === 'aero') {
    for (let s = 0; s < 12; s++) {
      const ang = (s / 12) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.025, wheelRad * 0.70, 0.36), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.54), Math.sin(ang) * (wheelRad * 0.54), 0);
      spoke.castShadow = true; spoke.receiveShadow = true;
      grp.add(spoke);
    }
  } else if (style === 'centernut') {
    const nut = new Mesh(new CylinderGeometry(hubRad * 0.55, hubRad * 0.55, 0.16, 32), rimMat);
    nut.rotation.z = Math.PI / 2;
    nut.castShadow = true; nut.receiveShadow = true;
    grp.add(nut);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.07, wheelRad * 0.62, 0.40), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.49), Math.sin(ang) * (wheelRad * 0.49), 0);
      spoke.castShadow = true; spoke.receiveShadow = true;
      grp.add(spoke);
    }
  } else if (style === 'vspoke') {
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      for (let d = 0; d < 2; d++) {
        const a = ang + (d - 0.5) * 0.10;
        const spoke = new Mesh(new BoxGeometry(0.05, wheelRad * 0.64, 0.40), rimMat);
        spoke.position.set(Math.cos(a) * (wheelRad * 0.49), Math.sin(a) * (wheelRad * 0.49), 0);
        spoke.castShadow = true; spoke.receiveShadow = true;
        grp.add(spoke);
      }
    }
  } else {
    // Default multispoke: 10 spokes
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.05, wheelRad * 0.64, 0.40), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.50), Math.sin(ang) * (wheelRad * 0.50), 0);
      spoke.castShadow = true; spoke.receiveShadow = true;
      grp.add(spoke);
    }
  }

  // Outer lip / rim edge
  const lip = new Mesh(new CylinderGeometry(outerRad, outerRad, 0.14, 48), rimMat);
  lip.rotation.z = Math.PI / 2;
  lip.castShadow = true; lip.receiveShadow = true;
  grp.add(lip);

  grp.rotation.z = Math.PI / 2;
  return grp;
}

/* -------------------------------------------------------------------------- */
/* Vehicle class                                                              */
/* -------------------------------------------------------------------------- */

export class Vehicle {
  constructor(def) {
    this.def = def;
    this.group = new Group();
    this.color = def.color || 0xff0000;
    this.metallic = def.metallic || false;
    this.style = VEHICLE_STYLES[def.id] || VEHICLE_STYLES.bmw_m3;
    this.physics = VEHICLE_PHYSICS[def.id] || VEHICLE_PHYSICS.bmw_m3;

    // Proportions by class — tuned for realistic silhouettes
    const CLASS_MAP = {
      'Sports Coupe': 'coupe', 'Grand Tourer': 'coupe', 'Performance Wagon': 'coupe',
      'Super Sedan': 'sedan', 'Performance Sedan': 'sedan', 'Electric Sedan': 'sedan', 'Sports Sedan': 'sedan',
      'Supercar': 'supercar', 'Hypercar': 'hypercar',
      'SUV': 'suv', 'Truck': 'truck', 'Muscle': 'muscle', 'Wagon': 'coupe'
    };
    const PROPORTIONS = {
      coupe:    { len: 4.60, wid: 1.92, hgt: 1.32, wheelRad: 0.36, track: 1.64, wheelbase: 2.78 },
      sedan:    { len: 4.90, wid: 1.90, hgt: 1.48, wheelRad: 0.36, track: 1.62, wheelbase: 2.90 },
      supercar: { len: 4.75, wid: 2.02, hgt: 1.16, wheelRad: 0.38, track: 1.76, wheelbase: 2.70 },
      hypercar: { len: 4.90, wid: 2.08, hgt: 1.12, wheelRad: 0.39, track: 1.82, wheelbase: 2.75 },
      suv:      { len: 5.00, wid: 2.00, hgt: 1.75, wheelRad: 0.40, track: 1.72, wheelbase: 2.95 },
      truck:    { len: 5.60, wid: 2.08, hgt: 1.90, wheelRad: 0.43, track: 1.76, wheelbase: 3.20 },
      muscle:   { len: 4.85, wid: 1.98, hgt: 1.38, wheelRad: 0.37, track: 1.68, wheelbase: 2.85 }
    };
    this.classType = this.style.body || CLASS_MAP[def.class] || 'coupe';
    this.p = PROPORTIONS[this.classType] || PROPORTIONS.coupe;

    this.meshes = {};
    this.wheelMeshes = [];
    this.build();
  }

  /* ---------- materials ---------- */
  _matPaint() {
    const m = this.metallic ? MAT.carPaintMetallic(this.color) : MAT.carPaint(this.color);
    applyEnvMap(m);
    return m;
  }

  /* ---------- main build ---------- */
  build() {
    const g = this.group;
    const p = this.p;
    const s = this.style;
    const halfL = p.len / 2;
    const halfW = p.wid / 2;
    const h = p.hgt;

    const bodyMat = this._matPaint();
    const darkMat = new MeshStandardMaterial({ color: 0x0f0f0f, roughness: 0.5, metalness: 0.25 });
    const chrome = new MeshStandardMaterial({ color: 0xcccccc, roughness: 0.12, metalness: 0.98 });
    applyEnvMap(chrome);
    const glassMat = MAT.tintedGlass();
    applyEnvMap(glassMat);
    const tireMat = MAT.tire();
    const rimMat = MAT.rim();
    const brakeMat = MAT.brake();

    // Caliper color by vehicle (some variety)
    let caliperColor = 0xb71c1c;
    if (s.rim === 'f1') caliperColor = 0x000000;
    else if (this.metallic && this.color === 0xffffff) caliperColor = 0x0066cc;
    const caliperMat = new MeshStandardMaterial({ color: caliperColor, metalness: 0.5, roughness: 0.4 });
    const suspensionMat = new MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.6, metalness: 0.4 });

    /* ---- Chassis floor ---- */
    const floor = new Mesh(new BoxGeometry(p.wid * 0.80, 0.16, p.len * 0.75), darkMat);
    floor.position.set(0, 0.08, 0);
    floor.castShadow = true; floor.receiveShadow = true;
    g.add(floor);

    /* ---- Main cabin volume ---- */
    const cabin = new Mesh(new BoxGeometry(p.wid * 0.78, h * 0.55, p.len * 0.48), bodyMat);
    cabin.position.set(0, h * 0.50, 0);
    cabin.castShadow = true; cabin.receiveShadow = true;
    g.add(cabin);

    /* ---- Hood (sloped, class-dependent) ---- */
    const hoodLen = (this.classType === 'supercar' || this.classType === 'hypercar') ? p.len * 0.40 : p.len * 0.34;
    const hoodH = (this.classType === 'supercar' || this.classType === 'hypercar') ? h * 0.26 : h * 0.30;
    const hood = new Mesh(new BoxGeometry(p.wid * 0.76, hoodH, hoodLen), bodyMat);
    hood.position.set(0, h * 0.42 - hoodH * 0.15, -halfL + hoodLen * 0.55);
    if (this.classType === 'supercar' || this.classType === 'hypercar') hood.rotation.x = -0.18;
    hood.castShadow = true; hood.receiveShadow = true;
    g.add(hood);
    this.meshes.hood = hood;

    /* ---- Trunk ---- */
    const trunkLen = (this.classType === 'supercar' || this.classType === 'hypercar') ? p.len * 0.20 : p.len * 0.26;
    const trunk = new Mesh(new BoxGeometry(p.wid * 0.76, h * 0.30, trunkLen), bodyMat);
    trunk.position.set(0, h * 0.42, halfL - trunkLen * 0.55);
    trunk.castShadow = true; trunk.receiveShadow = true;
    g.add(trunk);
    this.meshes.trunk = trunk;

    /* ---- Fenders / wheel arches (separate panels) ---- */
    const fz = [-halfL + p.wheelbase * 0.40, halfL - p.wheelbase * 0.40];
    const fenderMat = this.metallic ? MAT.carPaintMetallic(this.color) : MAT.carPaint(this.color);
    applyEnvMap(fenderMat);
    for (let side = -1; side <= 1; side += 2) {
      for (const z of fz) {
        const arch = new Mesh(new CylinderGeometry(0.48, 0.48, 0.85, 32), fenderMat);
        arch.rotation.z = Math.PI / 2;
        arch.position.set(side * (halfW + 0.02), h * 0.50, z);
        arch.castShadow = true; arch.receiveShadow = true;
        g.add(arch);
      }
    }

    /* ---- Roof ---- */
    const roofLen = (this.classType === 'sedan' || this.classType === 'suv') ? p.len * 0.42 : p.len * 0.35;
    const roof = new Mesh(new BoxGeometry(p.wid * 0.60, h * 0.28, roofLen), new MeshStandardMaterial({ color: 0x121212, roughness: 0.5, metalness: 0.1 }));
    roof.position.set(0, h * 0.80, 0);
    roof.castShadow = true; roof.receiveShadow = true;
    g.add(roof);

    /* ---- Pillars ---- */
    const pillarMat = new MeshStandardMaterial({ color: 0x161616, roughness: 0.7, metalness: 0.1 });
    const aPillar = new Mesh(new BoxGeometry(0.13, h * 0.42, p.len * 0.10), pillarMat);
    aPillar.position.set(0, h * 0.84, -halfL + p.len * 0.06);
    g.add(aPillar);
    const bPillar = new Mesh(new BoxGeometry(0.09, h * 0.42, 0.22), pillarMat);
    bPillar.position.set(0, h * 0.84, 0);
    g.add(bPillar);
    const cPillar = new Mesh(new BoxGeometry(0.13, h * 0.42, p.len * 0.10), pillarMat);
    cPillar.position.set(0, h * 0.84, halfL - p.len * 0.06);
    g.add(cPillar);

    /* ---- Glass ---- */
    // Windshield
    const wind = new Mesh(new BoxGeometry(p.wid * 0.70, h * 0.42, 0.10), glassMat);
    wind.position.set(0, h * 0.82, -halfL + p.len * 0.055);
    wind.rotation.x = -0.32;
    wind.castShadow = false; wind.receiveShadow = true;
    g.add(wind);
    // Rear window
    const rearW = new Mesh(new BoxGeometry(p.wid * 0.68, h * 0.38, 0.10), glassMat);
    rearW.position.set(0, h * 0.80, halfL - p.len * 0.05);
    rearW.rotation.x = 0.32;
    rearW.castShadow = false; rearW.receiveShadow = true;
    g.add(rearW);
    // Side windows
    const sideW = new Mesh(new BoxGeometry(0.09, h * 0.40, p.len * 0.52), glassMat);
    sideW.position.set(halfW - 0.045, h * 0.74, 0);
    sideW.castShadow = false; sideW.receiveShadow = true;
    g.add(sideW);
    const sideW2 = sideW.clone();
    sideW2.position.set(-halfW + 0.045, h * 0.74, 0);
    g.add(sideW2);

    /* ---- Grille (style-dependent) ---- */
    this._buildGrille(g, s, bodyMat, darkMat, chrome, halfL, halfW, h);

    /* ---- Bumpers ---- */
    const bumperF = new Mesh(new BoxGeometry(p.wid * 0.85, h * 0.26, p.len * 0.12), darkMat);
    bumperF.position.set(0, h * 0.14, -halfL + p.len * 0.06);
    bumperF.castShadow = true; bumperF.receiveShadow = true;
    g.add(bumperF);
    const bumperR = new Mesh(new BoxGeometry(p.wid * 0.85, h * 0.26, p.len * 0.12), darkMat);
    bumperR.position.set(0, h * 0.14, halfL - p.len * 0.06);
    bumperR.castShadow = true; bumperR.receiveShadow = true;
    g.add(bumperR);

    /* ---- Side skirts ---- */
    const skirt = new Mesh(new BoxGeometry(0.07, h * 0.16, p.len * 0.68), darkMat);
    skirt.position.set(halfW - 0.035, h * 0.20, 0);
    g.add(skirt);
    const skirt2 = skirt.clone();
    skirt2.position.set(-halfW + 0.035, h * 0.20, 0);
    g.add(skirt2);

    /* ---- Spoiler (style-dependent) ---- */
    this._buildSpoiler(g, s, darkMat, chrome, halfL, halfW, h, p);

    /* ---- Wheels (front & rear, left & right) ---- */
    const wheelPositions = [
      { x: -halfW + 0.12, z: -halfL + p.wheelbase * 0.40, front: true, side: -1 },
      { x:  halfW - 0.12, z: -halfL + p.wheelbase * 0.40, front: true, side: 1 },
      { x: -halfW + 0.12, z:  halfL - p.wheelbase * 0.40, front: false, side: -1 },
      { x:  halfW - 0.12, z:  halfL - p.wheelbase * 0.40, front: false, side: 1 },
    ];

    for (let i = 0; i < 4; i++) {
      const pos = wheelPositions[i];
      const wheel = buildWheel(p.wheelRad, s.rim, pos.side, pos.front, tireMat, rimMat, brakeMat, caliperMat, suspensionMat);
      wheel.position.set(pos.x, p.wheelRad + 0.08, pos.z);
      g.add(wheel);
      this.wheelMeshes.push({ group: wheel, index: i, front: pos.front, side: pos.side });
    }

    /* ---- Lights ---- */
    this._buildLights(g, s, halfL, halfW, h);

    /* ---- Interior ---- */
    this._buildInterior(g, p, h, halfL, halfW);

    /* ---- Side mirrors ---- */
    const mirrorMat = new MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.3 });
    for (let side = -1; side <= 1; side += 2) {
      const mirror = new Mesh(new BoxGeometry(0.06, 0.10, 0.14), mirrorMat);
      mirror.position.set(side * (halfW + 0.12), h * 0.72, -halfL + p.len * 0.18);
      mirror.castShadow = true; mirror.receiveShadow = true;
      g.add(mirror);
    }

    /* ---- Badge / emblem (small chrome) ---- */
    const emblem = new Mesh(new RingGeometry(0.07, 0.11, 32), chrome);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, h * 0.50, -halfL + p.len * 0.025);
    g.add(emblem);

    /* ---- Exhaust pipes (rear, below bumper) ---- */
    const exhaustMat = new MeshStandardMaterial({ color: 0x444444, roughness: 0.4, metalness: 0.8 });
    const hasDual = (this.classType === 'supercar' || this.classType === 'hypercar' || this.style.body === 'muscle');
    const exCount = hasDual ? 2 : 1;
    const exZ = halfL - p.len * 0.05;
    const exY = h * 0.10;
    for (let e = 0; e < exCount; e++) {
      const exX = sideSign(e, exCount) * (halfW - 0.30);
      const pipe = new Mesh(new CylinderGeometry(0.07, 0.07, 0.25, 16), exhaustMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(exX, exY, exZ);
      pipe.castShadow = true; pipe.receiveShadow = true;
      g.add(pipe);
    }

    /* ---- Shadows ---- */
    g.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    [wind, rearW, sideW, sideW2].forEach(m => { if (m) { m.castShadow = false; } });
  }

  /* ---------- grille by style ---------- */
  _buildGrille(g, s, bodyMat, darkMat, chrome, halfL, halfW, h) {
    const gz = -halfL + 0.03;
    const gyPos = h * 0.36;

    if (s.grille === 'kidney') {
      // BMW: two separated kidney grilles
      const k = new Shape();
      k.moveTo(-0.32, 0); k.lineTo(-0.09, 0); k.lineTo(-0.09, 0.60); k.lineTo(-0.32, 0.60);
      k.moveTo(0.09, 0); k.lineTo(0.32, 0); k.lineTo(0.32, 0.60); k.lineTo(0.09, 0.60);
      for (let side = -1; side <= 1; side += 2) {
        const gr = extrudePanel(k, 0.05, 0x0a0a0a, chrome, { x: 0, y: 0, z: Math.PI }, { x: side * 0.70, y: gyPos, z: gz });
        g.add(gr);
      }
    } else if (s.grille === 'panamericana') {
      // Mercedes vertical slats
      for (let i = 0; i < 9; i++) {
        const slat = new Mesh(new BoxGeometry(0.04, h * 0.20, 0.05), chrome);
        slat.position.set(-halfW + 0.08 + i * 0.12, h * 0.38, gz);
        g.add(slat);
      }
    } else if (s.grille === 'closed') {
      // EV: closed-off panel
      const panel = new Mesh(new BoxGeometry(p.wid * 0.48, h * 0.15, 0.04), bodyMat);
      panel.position.set(0, h * 0.38, gz);
      g.add(panel);
    } else if (s.grille === 'hex') {
      // Lamborghini hex
      const hex = new Shape();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        if (i === 0) hex.moveTo(Math.cos(a) * 0.28, Math.sin(a) * 0.28);
        else hex.lineTo(Math.cos(a) * 0.28, Math.sin(a) * 0.28);
      }
      const gr = extrudePanel(hex, 0.05, 0x0a0a0a, chrome, { x: 0, y: 0, z: Math.PI }, { x: 0, y: h * 0.38, z: gz });
      g.add(gr);
    } else if (s.grille === 'singleframe') {
      // Audi single frame
      const frame = new Shape();
      frame.moveTo(-0.32, 0); frame.lineTo(0.32, 0); frame.lineTo(0.32, 0.52); frame.lineTo(-0.32, 0.52);
      const gr = extrudePanel(frame, 0.05, 0x0a0a0a, chrome, { x: 0, y: 0, z: Math.PI }, { x: 0, y: h * 0.38, z: gz });
      g.add(gr);
    } else if (s.grille === 'horseshoe') {
      // Bugatti horseshoe
      const shoe = new Shape();
      shoe.moveTo(-0.32, 0.08); shoe.lineTo(-0.32, 0.50); shoe.lineTo(0, 0.60); shoe.lineTo(0.32, 0.50); shoe.lineTo(0.32, 0.08);
      const gr = extrudePanel(shoe, 0.05, 0x0a0a0a, chrome, { x: 0, y: 0, z: Math.PI }, { x: 0, y: h * 0.38, z: gz });
      g.add(gr);
    } else if (s.grille === 'pony') {
      // Ford pony: horizontal bars
      for (let i = 0; i < 6; i++) {
        const bar = new Mesh(new BoxGeometry(p.wid * 0.38, 0.035, 0.05), chrome);
        bar.position.set(0, h * 0.30 + i * 0.045, gz);
        g.add(bar);
      }
    } else if (s.grille === 'mesh') {
      // Toyota mesh
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 4; j++) {
          const m = new Mesh(new BoxGeometry(0.06, 0.06, 0.04), chrome);
          m.position.set(-0.18 + i * 0.11, h * 0.33 + j * 0.045, gz);
          g.add(m);
        }
      }
    } else if (s.grille === 'boxy') {
      // G-wagon
      const box = new Mesh(new BoxGeometry(p.wid * 0.48, h * 0.18, 0.05), chrome);
      box.position.set(0, h * 0.40, gz);
      g.add(box);
    } else if (s.grille === 'airintake') {
      // Porsche air intakes
      for (let side = -1; side <= 1; side += 2) {
        const intk = new Mesh(new BoxGeometry(0.18, h * 0.16, 0.05), darkMat);
        intk.position.set(side * 0.68, h * 0.36, gz);
        g.add(intk);
      }
    } else if (s.grille === 'doorintake') {
      // McLaren door intake hint
      const intk = new Mesh(new BoxGeometry(0.12, h * 0.14, 0.04), darkMat);
      intk.position.set(0, h * 0.36, gz);
      g.add(intk);
    } else if (s.grille === 'open') {
      // Koenigsegg open
      const open = new Mesh(new BoxGeometry(p.wid * 0.32, h * 0.12, 0.03), darkMat);
      open.position.set(0, h * 0.38, gz);
      g.add(open);
    } else if (s.grille === 'crosshair') {
      // Dodge crosshair
      const bar1 = new Mesh(new BoxGeometry(p.wid * 0.42, 0.05, 0.05), chrome);
      bar1.position.set(0, h * 0.36, gz);
      const bar2 = new Mesh(new BoxGeometry(0.05, h * 0.20, 0.05), chrome);
      bar2.position.set(0, h * 0.36, gz);
      g.add(bar1); g.add(bar2);
    } else {
      // default simple
      const gr = new Mesh(new BoxGeometry(p.wid * 0.38, h * 0.13, 0.05), chrome);
      gr.position.set(0, h * 0.38, gz);
      g.add(gr);
    }
  }

  /* ---------- spoiler by style ---------- */
  _buildSpoiler(g, s, darkMat, chrome, halfL, halfW, h, p) {
    if (s.spoiler === 'none') return;
    const z = halfL - p.len * 0.03;
    const y = h * 0.90;
    if (s.spoiler === 'lip') {
      const lip = new Mesh(new BoxGeometry(p.wid * 0.80, 0.07, p.len * 0.12), darkMat);
      lip.position.set(0, y + 0.03, z);
      g.add(lip);
    } else if (s.spoiler === 'duckbill') {
      const lip = new Mesh(new BoxGeometry(p.wid * 0.76, 0.05, p.len * 0.16), darkMat);
      lip.position.set(0, y + 0.01, z);
      g.add(lip);
    } else if (s.spoiler === 'wing') {
      const wing = new Mesh(new BoxGeometry(p.wid * 0.88, 0.05, p.len * 0.18), darkMat);
      wing.position.set(0, y + 0.20, z);
      g.add(wing);
      const sup = new Mesh(new BoxGeometry(0.09, h * 0.10, 0.10), darkMat);
      sup.position.set(0, y + 0.12, z);
      g.add(sup);
    } else if (s.spoiler === 'swan') {
      // Porsche swan neck
      const wing = new Mesh(new BoxGeometry(p.wid * 0.86, 0.04, p.len * 0.16), darkMat);
      wing.position.set(0, y + 0.24, z);
      g.add(wing);
      const neck = new Mesh(new BoxGeometry(0.05, h * 0.09, 0.12), chrome);
      neck.position.set(0, y + 0.16, z - 0.05);
      g.add(neck);
    } else if (s.spoiler === 'widebody') {
      const wing = new Mesh(new BoxGeometry(p.wid * 0.92, 0.06, p.len * 0.20), darkMat);
      wing.position.set(0, y + 0.22, z);
      g.add(wing);
    }
  }

  /* ---------- lights ---------- */
  _buildLights(g, s, halfL, halfW, h) {
    const hlY = h * 0.62;
    const hlZ = -halfL + 0.05;
    const tlZ = halfL - 0.05;
    const headMat = new MeshStandardMaterial({ color: 0xffddaa, emissive: 0xffddaa, emissiveIntensity: 0 });
    const tailMat = new MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 0 });

    const addLight = (x, y, z, mat, sx, sy, sz) => {
      const l = new Mesh(new BoxGeometry(sx, sy, sz), mat);
      l.position.set(x, y, z);
      l.castShadow = false; l.receiveShadow = true;
      g.add(l);
      return l;
    };

    // Headlights (style-dependent shape/size)
    if (s.headlight === 'round') {
      this.meshes.headL = addLight(-halfW + 0.26, hlY, hlZ, headMat, 0.30, 0.30, 0.10);
      this.meshes.headR = addLight(halfW - 0.26, hlY, hlZ, headMat, 0.30, 0.30, 0.10);
    } else if (s.headlight === 'narrow') {
      this.meshes.headL = addLight(-halfW + 0.30, hlY, hlZ, headMat, 0.24, 0.13, 0.10);
      this.meshes.headR = addLight(halfW - 0.30, hlY, hlZ, headMat, 0.24, 0.13, 0.10);
    } else if (s.headlight === 'ledbar') {
      this.meshes.headL = addLight(-halfW + 0.28, hlY, hlZ, headMat, 0.48, 0.05, 0.08);
      this.meshes.headR = addLight(halfW - 0.28, hlY, hlZ, headMat, 0.48, 0.05, 0.08);
    } else if (s.headlight === 'slit') {
      this.meshes.headL = addLight(-halfW + 0.32, hlY, hlZ, headMat, 0.52, 0.04, 0.08);
      this.meshes.headR = addLight(halfW - 0.32, hlY, hlZ, headMat, 0.52, 0.04, 0.08);
    } else if (s.headlight === 'boomerang') {
      this.meshes.headL = addLight(-halfW + 0.26, hlY, hlZ, headMat, 0.36, 0.14, 0.10);
      this.meshes.headR = addLight(halfW - 0.26, hlY, hlZ, headMat, 0.36, 0.14, 0.10);
    } else if (s.headlight === 'popups') {
      this.meshes.headL = addLight(-halfW + 0.24, hlY, hlZ, headMat, 0.32, 0.16, 0.10);
      this.meshes.headR = addLight(halfW - 0.24, hlY, hlZ, headMat, 0.32, 0.16, 0.10);
    } else if (s.headlight === 'y') {
      this.meshes.headL = addLight(-halfW + 0.26, hlY, hlZ, headMat, 0.32, 0.14, 0.10);
      this.meshes.headR = addLight(halfW - 0.26, hlY, hlZ, headMat, 0.32, 0.14, 0.10);
    } else {
      this.meshes.headL = addLight(-halfW + 0.26, hlY, hlZ, headMat, 0.34, 0.14, 0.10);
      this.meshes.headR = addLight(halfW - 0.26, hlY, hlZ, headMat, 0.34, 0.14, 0.10);
    }

    // Taillights
    if (s.headlight === 'round') {
      this.meshes.tailL = addLight(-halfW + 0.26, hlY, tlZ, tailMat, 0.30, 0.30, 0.10);
      this.meshes.tailR = addLight(halfW - 0.26, hlY, tlZ, tailMat, 0.30, 0.30, 0.10);
    } else {
      this.meshes.tailL = addLight(-halfW + 0.26, hlY, tlZ, tailMat, 0.36, 0.20, 0.10);
      this.meshes.tailR = addLight(halfW - 0.26, hlY, tlZ, tailMat, 0.36, 0.20, 0.10);
    }

    // Reverse lights
    const revMat = new MeshStandardMaterial({ color: 0xccffff, emissive: 0xccffff, emissiveIntensity: 0 });
    this.meshes.revL = addLight(-halfW + 0.30, hlY * 0.52, tlZ, revMat, 0.15, 0.10, 0.08);
    this.meshes.revR = addLight(halfW - 0.30, hlY * 0.52, tlZ, revMat, 0.15, 0.10, 0.08);
  }

  /* ---------- interior ---------- */
  _buildInterior(g, p, h, halfL, halfW) {
    const intMat = MAT.interior();
    const leather = MAT.leather();
    const gaugeMat = new MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0x00ff88, emissiveIntensity: 0.7 });

    // Dashboard
    const dash = new Mesh(new BoxGeometry(p.wid * 0.70, h * 0.28, p.len * 0.32), intMat);
    dash.position.set(0, h * 0.56, halfL - p.len * 0.11);
    dash.castShadow = true; dash.receiveShadow = true;
    g.add(dash);

    // Dash top (soft)
    const dashTop = new Mesh(new BoxGeometry(p.wid * 0.68, h * 0.07, p.len * 0.30), new MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95 }));
    dashTop.position.set(0, h * 0.72, halfL - p.len * 0.11);
    g.add(dashTop);

    // Center console
    const console = new Mesh(new BoxGeometry(p.wid * 0.20, h * 0.42, p.len * 0.20), intMat);
    console.position.set(0, h * 0.58, halfL - p.len * 0.27);
    g.add(console);

    // Gauge cluster (left + right)
    const gL = new Mesh(new RingGeometry(0.14, 0.175, 40), gaugeMat);
    gL.rotation.x = 0.42;
    gL.position.set(-halfW + 0.30, h * 0.68, halfL - p.len * 0.02);
    g.add(gL);
    const gR = new Mesh(new RingGeometry(0.14, 0.175, 40), gaugeMat);
    gR.rotation.x = 0.42;
    gR.position.set(halfW - 0.30, h * 0.68, halfL - p.len * 0.02);
    g.add(gR);
    this.meshes.gaugeL = gL;
    this.meshes.gaugeR = gR;

    // Steering wheel
    const sw = new Mesh(new TorusGeometry(0.32, 0.04, 24, 48), new MeshStandardMaterial({ color: 0x121212, metalness: 0.25, roughness: 0.55 }));
    sw.rotation.x = 0.32;
    sw.position.set(0, h * 0.62, halfL - p.len * 0.04);
    g.add(sw);
    this.meshes.steering = sw;
    const swTop = new Mesh(new TorusGeometry(0.27, 0.03, 18, 32), new MeshStandardMaterial({ color: 0x080808 }));
    swTop.rotation.x = 0.32;
    swTop.position.set(0, h * 0.62, halfL - p.len * 0.04);
    g.add(swTop);

    // Seats (front)
    for (let side = -1; side <= 1; side += 2) {
      const seat = new Mesh(new BoxGeometry(p.wid * 0.22, h * 0.42, p.len * 0.24), leather);
      seat.position.set(side * (halfW - 0.28), h * 0.58, halfL - p.len * 0.14);
      seat.rotation.y = side * 0.06;
      g.add(seat);
      const headR = new Mesh(new BoxGeometry(p.wid * 0.18, h * 0.18, 0.09), leather);
      headR.position.set(side * (halfW - 0.28), h * 0.94, halfL - p.len * 0.14);
      g.add(headR);
    }

    // Door panels
    const door = new Mesh(new BoxGeometry(0.07, h * 0.52, p.len * 0.48), intMat);
    door.position.set(halfW - 0.035, h * 0.58, 0);
    g.add(door);
    const door2 = door.clone();
    door2.position.set(-halfW + 0.035, h * 0.58, 0);
    g.add(door2);

    // Pedals
    const pedalMat = new MeshStandardMaterial({ color: 0x333333, metalness: 0.7, roughness: 0.3 });
    const accel = new Mesh(new BoxGeometry(0.08, 0.14, 0.20), pedalMat);
    accel.position.set(-halfW + 0.52, h * 0.28, halfL - p.len * 0.02);
    accel.rotation.x = 0.28;
    g.add(accel);
    const brake = new Mesh(new BoxGeometry(0.08, 0.14, 0.20), pedalMat);
    brake.position.set(-halfW + 0.40, h * 0.28, halfL - p.len * 0.02);
    brake.rotation.x = 0.28;
    g.add(brake);
  }

  /* ---------- public API ---------- */
  setColor(hex) {
    this.color = hex;
  }

  setLights(on) {
    const i = on ? 1 : 0;
    for (const k of ['headL', 'headR', 'tailL', 'tailR', 'revL', 'revR']) {
      if (this.meshes[k]) {
        this.meshes[k].material.emissiveIntensity = i;
      }
    }
  }

  setBrakeLights(on) {
    const i = on ? 1 : 0;
    if (this.meshes.tailL) this.meshes.tailL.material.emissiveIntensity = i;
    if (this.meshes.tailR) this.meshes.tailR.material.emissiveIntensity = i;
  }

  updateWheels(steer, rpmFactor) {
    for (const w of this.wheelMeshes) {
      if (w.front) {
        w.group.rotation.y = steer;
      }
      w.group.rotation.x += rpmFactor * 0.06;
      // Keep suspension sub-components rotating with the wheel assembly
      w.group.children.forEach(c => {
        if (c.userData && c.userData.isSuspension) c.rotation.x = w.group.rotation.x;
      });
    }
  }

  setSuspension(compressions) {
    for (let i = 0; i < 4 && i < this.wheelMeshes.length; i++) {
      this.wheelMeshes[i].group.position.y = this.p.wheelRad + 0.08 - compressions[i] * 0.24;
    }
  }

  setPosition(x, y, z) { this.group.position.set(x, y, z); }
  setRotation(y) { this.group.rotation.y = y; }
}

function sideSign(idx, count) {
  return count === 1 ? 0 : (idx === 0 ? -1 : 1);
}
