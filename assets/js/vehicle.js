import {
  Mesh, MeshStandardMaterial, Group, BoxGeometry, CylinderGeometry,
  TorusGeometry, SphereGeometry, RingGeometry, ConeGeometry,
  LatheGeometry, Shape, ExtrudeGeometry, Vector3, Color
} from './three/build/three.module.js';
import { MAT, applyEnvMap } from './materials.js';
import { VEHICLE_STYLES, VEHICLE_PHYSICS } from './config.js';

/* -------------------------------------------------------------------------- */
/* Geometry helpers — reusable curved / panel primitives                      */
/* -------------------------------------------------------------------------- */

// A smooth curved panel (fender / hood / roof) built from a lathe profile.
function lathePanel(points, radiusSegs = 16, color, matOverride, rotation = { x: 0, y: 0, z: 0 }) {
  const geo = new LatheGeometry(points, radiusSegs, 0, Math.PI * 2);
  const mat = matOverride || MAT.carPaint(color || 0xffffff);
  const m = new Mesh(geo, mat);
  m.rotation.set(rotation.x, rotation.y, rotation.z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// An extruded flat panel (grille, lip spoiler, side skirt).
function extrudePanel(shape, depth, color, matOverride, rotation = { x: 0, y: 0, z: 0 }, position = { x: 0, y: 0, z: 0 }) {
  const geo = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  const mat = matOverride || new MeshStandardMaterial({ color: color || 0x111111, roughness: 0.6, metalness: 0.2 });
  const m = new Mesh(geo, mat);
  m.rotation.set(rotation.x, rotation.y, rotation.z);
  m.position.set(position.x, position.y, position.z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// A multi-spoke wheel rim.
function buildRim(wheelRad, style, rimMat) {
  const grp = new Group();
  const hubRad = wheelRad * 0.28;
  const innerRad = wheelRad * 0.45;
  const outerRad = wheelRad * 0.80;

  // Center hub
  const hub = new Mesh(new CylinderGeometry(hubRad, hubRad, 0.34, 24), rimMat);
  hub.rotation.z = Math.PI / 2;
  grp.add(hub);

  if (style === 'steel') {
    // Steel wheel with 5 simple slots
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.05, wheelRad * 0.55, 0.36), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.52), Math.sin(ang) * (wheelRad * 0.52), 0);
      grp.add(spoke);
    }
  } else if (style === 'f1') {
    // F1-style: 5 wide carbon blades
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const blade = new Mesh(new BoxGeometry(0.035, wheelRad * 0.62, 0.34), rimMat);
      blade.position.set(Math.cos(ang) * (wheelRad * 0.50), Math.sin(ang) * (wheelRad * 0.50), 0);
      grp.add(blade);
    }
  } else if (style === 'aero') {
    // Aero: 10 thin spokes
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.025, wheelRad * 0.68, 0.34), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.55), Math.sin(ang) * (wheelRad * 0.55), 0);
      grp.add(spoke);
    }
  } else if (style === 'centernut') {
    // Porsche center-lock: 5 wide spokes + center nut
    const nut = new Mesh(new CylinderGeometry(hubRad * 0.55, hubRad * 0.55, 0.14, 24), rimMat);
    nut.rotation.z = Math.PI / 2;
    grp.add(nut);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.06, wheelRad * 0.60, 0.36), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.50), Math.sin(ang) * (wheelRad * 0.50), 0);
      grp.add(spoke);
    }
  } else if (style === 'vspoke') {
    // BMW V-spoke: 5 double spokes
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      for (let d = 0; d < 2; d++) {
        const a = ang + (d - 0.5) * 0.08;
        const spoke = new Mesh(new BoxGeometry(0.04, wheelRad * 0.62, 0.36), rimMat);
        spoke.position.set(Math.cos(a) * (wheelRad * 0.50), Math.sin(a) * (wheelRad * 0.50), 0);
        grp.add(spoke);
      }
    }
  } else {
    // Default multispoke: 10 spokes
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      const spoke = new Mesh(new BoxGeometry(0.04, wheelRad * 0.62, 0.36), rimMat);
      spoke.position.set(Math.cos(ang) * (wheelRad * 0.50), Math.sin(ang) * (wheelRad * 0.50), 0);
      grp.add(spoke);
    }
  }

  // Outer lip / rim edge
  const lip = new Mesh(new CylinderGeometry(outerRad, outerRad, 0.10, 32), rimMat);
  lip.rotation.z = Math.PI / 2;
  grp.add(lip);

  grp.rotation.z = Math.PI / 2;
  return grp;
}

// Build a complete wheel assembly: tire + rim + brake disc + caliper + lug nuts + suspension.
function buildWheel(p, style, side, front, tireMat, rimMat, brakeMat, caliperMat, suspensionMat) {
  const wg = new Group();
  const wheelRad = p.wheelRad;
  const width = 0.34;

  // ---------- Tire with tread ----------
  const tireGeo = new CylinderGeometry(wheelRad, wheelRad, width, 40);
  // Displace vertices radially to create tread blocks
  const pos = tireGeo.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // radial distance from center in x-z (cylinder is along Y after rotation; here along Y)
    const r = Math.sqrt(v.x * v.x + v.z * v.z);
    const tread = Math.sin(v.x * 40 + v.z * 40) * 0.018;
    const scale = 1 + tread;
    pos.setXYZ(i, v.x * scale, v.y, v.z * scale);
  }
  tireGeo.computeVertexNormals();
  const tire = new Mesh(tireGeo, tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true; tire.receiveShadow = true;
  wg.add(tire);

  // ---------- Brake disc ----------
  const discRad = wheelRad * 0.70;
  const disc = new Mesh(new CylinderGeometry(discRad, discRad, 0.07, 32), new MeshStandardMaterial({ color: 0x777777, metalness: 0.6, roughness: 0.4 }));
  disc.rotation.z = Math.PI / 2;
  wg.add(disc);

  // ---------- Brake caliper ----------
  const cal = new Mesh(new BoxGeometry(0.10, wheelRad * 0.40, 0.10), caliperMat);
  cal.rotation.z = Math.PI / 2;
  cal.position.set(0, 0, discRad + 0.04);
  wg.add(cal);

  // ---------- Rim ----------
  const rim = buildRim(wheelRad, style, rimMat);
  wg.add(rim);

  // ---------- Lug nuts ----------
  const lugMat = new MeshStandardMaterial({ color: 0xbbbbbb, metalness: 0.9, roughness: 0.2 });
  for (let s = 0; s < 5; s++) {
    const ang = (s / 5) * Math.PI * 2;
    const lug = new Mesh(new CylinderGeometry(0.03, 0.03, 0.10, 8), lugMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(Math.cos(ang) * (wheelRad * 0.55), Math.sin(ang) * (wheelRad * 0.55), 0);
    wg.add(lug);
  }

  // ---------- Suspension (visible) ----------
  // Upper control arm
  const uca = new Mesh(new BoxGeometry(0.05, 0.05, wheelRad * 0.55), suspensionMat);
  uca.position.set(0, wheelRad + 0.18, 0);
  uca.rotation.z = Math.PI / 2;
  wg.add(uca);
  // Lower control arm
  const lca = new Mesh(new BoxGeometry(0.05, 0.05, wheelRad * 0.62), suspensionMat);
  lca.position.set(0, wheelRad - 0.12, 0);
  lca.rotation.z = Math.PI / 2;
  wg.add(lca);
  // Coil spring
  const spring = new Mesh(new CylinderGeometry(0.055, 0.055, wheelRad * 0.75, 16), suspensionMat);
  spring.rotation.z = Math.PI / 2;
  spring.position.set(0, wheelRad, 0);
  wg.add(spring);
  // Damper
  const damper = new Mesh(new CylinderGeometry(0.035, 0.035, wheelRad * 0.80, 12), new MeshStandardMaterial({ color: 0x1a1a1a }));
  damper.rotation.z = Math.PI / 2;
  damper.position.set(0.07, wheelRad, 0);
  wg.add(damper);

  wg.position.y = wheelRad + 0.06;
  wg.userData = { side, front, wheelRad };
  return wg;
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

    // Proportions by class
    const CLASS_MAP = {
      'Sports Coupe': 'coupe', 'Grand Tourer': 'coupe', 'Performance Wagon': 'coupe',
      'Super Sedan': 'sedan', 'Performance Sedan': 'sedan', 'Electric Sedan': 'sedan', 'Sports Sedan': 'sedan',
      'Supercar': 'supercar', 'Hypercar': 'hypercar',
      'SUV': 'suv', 'Truck': 'truck', 'Muscle': 'muscle', 'Wagon': 'coupe'
    };
    const PROPORTIONS = {
      coupe:    { len: 4.55, wid: 1.90, hgt: 1.30, wheelRad: 0.36, track: 1.62, wheelbase: 2.75 },
      sedan:    { len: 4.85, wid: 1.90, hgt: 1.45, wheelRad: 0.36, track: 1.62, wheelbase: 2.85 },
      supercar: { len: 4.70, wid: 2.00, hgt: 1.18, wheelRad: 0.38, track: 1.72, wheelbase: 2.65 },
      hypercar: { len: 4.85, wid: 2.05, hgt: 1.15, wheelRad: 0.39, track: 1.78, wheelbase: 2.70 },
      suv:      { len: 4.95, wid: 2.00, hgt: 1.70, wheelRad: 0.40, track: 1.70, wheelbase: 2.90 },
      truck:    { len: 5.50, wid: 2.05, hgt: 1.85, wheelRad: 0.42, track: 1.72, wheelbase: 3.10 },
      muscle:   { len: 4.80, wid: 1.95, hgt: 1.35, wheelRad: 0.37, track: 1.66, wheelbase: 2.80 }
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
    const darkMat = new MeshStandardMaterial({ color: 0x111111, roughness: 0.6, metalness: 0.2 });
    const chrome = new MeshStandardMaterial({ color: 0xbbbbbb, roughness: 0.15, metalness: 0.95 });
    applyEnvMap(chrome);
    const glassMat = MAT.tintedGlass();
    applyEnvMap(glassMat);

    /* ---- Chassis floor ---- */
    const floor = new Mesh(new BoxGeometry(p.wid * 0.85, 0.18, p.len * 0.80), darkMat);
    floor.position.set(0, 0.10, 0);
    floor.castShadow = true; floor.receiveShadow = true;
    g.add(floor);

    /* ---- Passenger cabin (main volume) ---- */
    const cabin = new Mesh(new BoxGeometry(p.wid * 0.82, h * 0.60, p.len * 0.50), bodyMat);
    cabin.position.set(0, h * 0.52, 0);
    cabin.castShadow = true; cabin.receiveShadow = true;
    g.add(cabin);

    /* ---- Hood (sloped, class-dependent) ---- */
    const hoodLen = this.classType === 'supercar' || this.classType === 'hypercar' ? p.len * 0.38 : p.len * 0.32;
    const hood = new Mesh(new BoxGeometry(p.wid * 0.80, h * 0.32, hoodLen), bodyMat);
    hood.position.set(0, h * 0.44, -halfL + hoodLen * 0.52);
    if (this.classType === 'supercar' || this.classType === 'hypercar') hood.rotation.x = -0.12;
    hood.castShadow = true; hood.receiveShadow = true;
    g.add(hood);
    this.meshes.hood = hood;

    /* ---- Trunk ---- */
    const trunkLen = this.classType === 'supercar' || this.classType === 'hypercar' ? p.len * 0.22 : p.len * 0.28;
    const trunk = new Mesh(new BoxGeometry(p.wid * 0.80, h * 0.32, trunkLen), bodyMat);
    trunk.position.set(0, h * 0.44, halfL - trunkLen * 0.52);
    trunk.castShadow = true; trunk.receiveShadow = true;
    g.add(trunk);
    this.meshes.trunk = trunk;

    /* ---- Fenders / wheel arches (separate panels) ---- */
    const fz = [-halfL + p.wheelbase * 0.42, halfL - p.wheelbase * 0.42];
    for (let side = -1; side <= 1; side += 2) {
      for (const z of fz) {
        const arch = new Mesh(new CylinderGeometry(0.44, 0.44, 0.80, 16), bodyMat);
        arch.rotation.z = Math.PI / 2;
        arch.position.set(side * 1.05, h * 0.52, z);
        arch.castShadow = true; arch.receiveShadow = true;
        g.add(arch);
      }
    }

    /* ---- Roof ---- */
    const roofLen = this.classType === 'sedan' || this.classType === 'suv' ? p.len * 0.45 : p.len * 0.38;
    const roof = new Mesh(new BoxGeometry(p.wid * 0.62, h * 0.30, roofLen), new MeshStandardMaterial({ color: 0x121212, roughness: 0.5, metalness: 0.1 }));
    roof.position.set(0, h * 0.82, 0);
    roof.castShadow = true; roof.receiveShadow = true;
    g.add(roof);

    /* ---- Pillars ---- */
    const pillarMat = new MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.1 });
    const aPillar = new Mesh(new BoxGeometry(0.14, h * 0.45, p.len * 0.10), pillarMat);
    aPillar.position.set(0, h * 0.85, -halfL + p.len * 0.06);
    g.add(aPillar);
    const bPillar = new Mesh(new BoxGeometry(0.10, h * 0.45, 0.25), pillarMat);
    bPillar.position.set(0, h * 0.85, 0);
    g.add(bPillar);
    const cPillar = new Mesh(new BoxGeometry(0.14, h * 0.45, p.len * 0.10), pillarMat);
    cPillar.position.set(0, h * 0.85, halfL - p.len * 0.06);
    g.add(cPillar);

    /* ---- Glass ---- */
    // Windshield
    const wind = new Mesh(new BoxGeometry(p.wid * 0.72, h * 0.44, 0.12), glassMat);
    wind.position.set(0, h * 0.82, -halfL + p.len * 0.06);
    wind.rotation.x = -0.30;
    wind.castShadow = false; wind.receiveShadow = true;
    g.add(wind);
    // Rear window
    const rearW = new Mesh(new BoxGeometry(p.wid * 0.70, h * 0.40, 0.12), glassMat);
    rearW.position.set(0, h * 0.80, halfL - p.len * 0.05);
    rearW.rotation.x = 0.30;
    rearW.castShadow = false; rearW.receiveShadow = true;
    g.add(rearW);
    // Side windows
    const sideW = new Mesh(new BoxGeometry(0.10, h * 0.42, p.len * 0.55), glassMat);
    sideW.position.set(halfW - 0.05, h * 0.75, 0);
    sideW.castShadow = false; sideW.receiveShadow = true;
    g.add(sideW);
    const sideW2 = sideW.clone();
    sideW2.position.set(-halfW + 0.05, h * 0.75, 0);
    g.add(sideW2);

    /* ---- Grille (style-dependent) ---- */
    this._buildGrille(g, s, bodyMat, darkMat, chrome, halfL, halfW, h);

    /* ---- Bumpers ---- */
    const bumperF = new Mesh(new BoxGeometry(p.wid * 0.88, h * 0.28, p.len * 0.11), darkMat);
    bumperF.position.set(0, h * 0.16, -halfL + p.len * 0.055);
    bumperF.castShadow = true; bumperF.receiveShadow = true;
    g.add(bumperF);
    const bumperR = new Mesh(new BoxGeometry(p.wid * 0.88, h * 0.28, p.len * 0.11), darkMat);
    bumperR.position.set(0, h * 0.16, halfL - p.len * 0.055);
    bumperR.castShadow = true; bumperR.receiveShadow = true;
    g.add(bumperR);

    /* ---- Side skirts ---- */
    const skirt = new Mesh(new BoxGeometry(0.08, h * 0.18, p.len * 0.70), darkMat);
    skirt.position.set(halfW - 0.04, h * 0.22, 0);
    g.add(skirt);
    const skirt2 = skirt.clone();
    skirt2.position.set(-halfW + 0.04, h * 0.22, 0);
    g.add(skirt2);

    /* ---- Spoiler (style-dependent) ---- */
    this._buildSpoiler(g, s, darkMat, chrome, halfL, halfW, h, p);

    /* ---- Wheels (front & rear, left & right) ---- */
    const tireMat = MAT.tire();
    const rimMat = MAT.rim();
    const brakeMat = MAT.brake();
    const caliperMat = new MeshStandardMaterial({ color: 0xb71c1c, metalness: 0.5, roughness: 0.4 });
    const suspensionMat = new MeshStandardMaterial({ color: 0x444444, roughness: 0.6, metalness: 0.4 });

    const wheelPositions = [
      { x: -halfW + 0.14, z: -halfL + p.wheelbase * 0.42, front: true, side: -1 },
      { x:  halfW - 0.14, z: -halfL + p.wheelbase * 0.42, front: true, side: 1 },
      { x: -halfW + 0.14, z:  halfL - p.wheelbase * 0.42, front: false, side: -1 },
      { x:  halfW - 0.14, z:  halfL - p.wheelbase * 0.42, front: false, side: 1 },
    ];

    for (let i = 0; i < 4; i++) {
      const pos = wheelPositions[i];
      const wheel = buildWheel(p, s.rim, pos.side, pos.front, tireMat, rimMat, brakeMat, caliperMat, suspensionMat);
      wheel.position.set(pos.x, p.wheelRad + 0.06, pos.z);
      g.add(wheel);
      this.wheelMeshes.push({ group: wheel, index: i, front: pos.front, side: pos.side });
    }

    /* ---- Lights ---- */
    this._buildLights(g, s, halfL, halfW, h);

    /* ---- Interior ---- */
    this._buildInterior(g, p, h, halfL, halfW);

    /* ---- Badge / emblem (small chrome) ---- */
    const emblem = new Mesh(new RingGeometry(0.08, 0.12, 24), chrome);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, h * 0.52, -halfL + p.len * 0.025);
    g.add(emblem);

    /* ---- Shadows ---- */
    g.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    [wind, rearW, sideW, sideW2].forEach(m => { if (m) { m.castShadow = false; } });
  }

  /* ---------- grille by style ---------- */
  _buildGrille(g, s, bodyMat, darkMat, chrome, halfL, halfW, h) {
    const gx = p => p.wid * 0.42;
    const gy = p => p.hgt * 0.16;
    const gz = -halfL + 0.04;
    const gyPos = h * 0.38;

    if (s.grille === 'kidney') {
      // BMW: two separated kidney grilles
      const k = new Shape();
      k.moveTo(-0.35, 0); k.lineTo(-0.10, 0); k.lineTo(-0.10, 0.55); k.lineTo(-0.35, 0.55);
      k.moveTo(0.10, 0); k.lineTo(0.35, 0); k.lineTo(0.35, 0.55); k.lineTo(0.10, 0.55);
      for (let side = -1; side <= 1; side += 2) {
        const gr = extrudePanel(k, 0.06, 0x111111, chrome, { x: 0, y: 0, z: Math.PI }, { x: side * 0.72, y: gyPos, z: gz });
        g.add(gr);
      }
    } else if (s.grille === 'panamericana') {
      // Mercedes vertical slats
      for (let i = 0; i < 7; i++) {
        const slat = new Mesh(new BoxGeometry(0.05, h * 0.18, 0.06), chrome);
        slat.position.set(-halfW + 0.10 + i * 0.14, h * 0.38, gz);
        g.add(slat);
      }
    } else if (s.grille === 'closed') {
      // EV: closed-off panel
      const panel = new Mesh(new BoxGeometry(p.wid * 0.45, h * 0.16, 0.05), bodyMat);
      panel.position.set(0, h * 0.38, gz);
      g.add(panel);
    } else if (s.grille === 'hex') {
      // Lamborghini hex
      const hex = new Shape();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        if (i === 0) hex.moveTo(Math.cos(a) * 0.30, Math.sin(a) * 0.30);
        else hex.lineTo(Math.cos(a) * 0.30, Math.sin(a) * 0.30);
      }
      const gr = extrudePanel(hex, 0.06, 0x111111, chrome, { x: 0, y: 0, z: Math.PI }, { x: 0, y: h * 0.38, z: gz });
      g.add(gr);
    } else if (s.grille === 'singleframe') {
      // Audi single frame
      const frame = new Shape();
      frame.moveTo(-0.35, 0); frame.lineTo(0.35, 0); frame.lineTo(0.35, 0.50); frame.lineTo(-0.35, 0.50);
      const gr = extrudePanel(frame, 0.06, 0x111111, chrome, { x: 0, y: 0, z: Math.PI }, { x: 0, y: h * 0.38, z: gz });
      g.add(gr);
    } else if (s.grille === 'horseshoe') {
      // Bugatti horseshoe
      const shoe = new Shape();
      shoe.moveTo(-0.35, 0.10); shoe.lineTo(-0.35, 0.50); shoe.lineTo(0, 0.60); shoe.lineTo(0.35, 0.50); shoe.lineTo(0.35, 0.10);
      const gr = extrudePanel(shoe, 0.06, 0x111111, chrome, { x: 0, y: 0, z: Math.PI }, { x: 0, y: h * 0.38, z: gz });
      g.add(gr);
    } else if (s.grille === 'pony') {
      // Ford pony: horizontal bars
      for (let i = 0; i < 5; i++) {
        const bar = new Mesh(new BoxGeometry(p.wid * 0.40, 0.04, 0.06), chrome);
        bar.position.set(0, h * 0.32 + i * 0.05, gz);
        g.add(bar);
      }
    } else if (s.grille === 'mesh') {
      // Toyota mesh
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 3; j++) {
          const m = new Mesh(new BoxGeometry(0.07, 0.07, 0.05), chrome);
          m.position.set(-0.16 + i * 0.11, h * 0.34 + j * 0.05, gz);
          g.add(m);
        }
      }
    } else if (s.grille === 'boxy') {
      // G-wagon
      const box = new Mesh(new BoxGeometry(p.wid * 0.50, h * 0.20, 0.06), chrome);
      box.position.set(0, h * 0.40, gz);
      g.add(box);
    } else if (s.grille === 'airintake') {
      // Porsche air intakes
      for (let side = -1; side <= 1; side += 2) {
        const intk = new Mesh(new BoxGeometry(0.16, h * 0.14, 0.06), darkMat);
        intk.position.set(side * 0.70, h * 0.36, gz);
        g.add(intk);
      }
    } else if (s.grille === 'doorintake') {
      // McLaren door intake hint
      const intk = new Mesh(new BoxGeometry(0.10, h * 0.12, 0.05), darkMat);
      intk.position.set(0, h * 0.36, gz);
      g.add(intk);
    } else if (s.grille === 'open') {
      // Koenigsegg open
      const open = new Mesh(new BoxGeometry(p.wid * 0.35, h * 0.14, 0.04), darkMat);
      open.position.set(0, h * 0.38, gz);
      g.add(open);
    } else if (s.grille === 'crosshair') {
      // Dodge crosshair
      const bar1 = new Mesh(new BoxGeometry(p.wid * 0.45, 0.06, 0.06), chrome);
      bar1.position.set(0, h * 0.36, gz);
      const bar2 = new Mesh(new BoxGeometry(0.06, h * 0.18, 0.06), chrome);
      bar2.position.set(0, h * 0.36, gz);
      g.add(bar1); g.add(bar2);
    } else {
      // default simple
      const gr = new Mesh(new BoxGeometry(p.wid * 0.40, h * 0.14, 0.06), chrome);
      gr.position.set(0, h * 0.38, gz);
      g.add(gr);
    }
  }

  /* ---------- spoiler by style ---------- */
  _buildSpoiler(g, s, darkMat, chrome, halfL, halfW, h, p) {
    if (s.spoiler === 'none') return;
    const z = halfL - p.len * 0.04;
    const y = h * 0.92;
    if (s.spoiler === 'lip') {
      const lip = new Mesh(new BoxGeometry(p.wid * 0.82, 0.08, p.len * 0.10), darkMat);
      lip.position.set(0, y + 0.04, z);
      g.add(lip);
    } else if (s.spoiler === 'duckbill') {
      const lip = new Mesh(new BoxGeometry(p.wid * 0.78, 0.06, p.len * 0.14), darkMat);
      lip.position.set(0, y + 0.02, z);
      g.add(lip);
    } else if (s.spoiler === 'wing') {
      const wing = new Mesh(new BoxGeometry(p.wid * 0.90, 0.06, p.len * 0.16), darkMat);
      wing.position.set(0, y + 0.18, z);
      g.add(wing);
      const sup = new Mesh(new BoxGeometry(0.10, h * 0.12, 0.10), darkMat);
      sup.position.set(0, y + 0.10, z);
      g.add(sup);
    } else if (s.spoiler === 'swan') {
      // Porsche swan neck
      const wing = new Mesh(new BoxGeometry(p.wid * 0.88, 0.05, p.len * 0.14), darkMat);
      wing.position.set(0, y + 0.22, z);
      g.add(wing);
      const neck = new Mesh(new BoxGeometry(0.06, h * 0.10, 0.12), chrome);
      neck.position.set(0, y + 0.14, z - 0.06);
      g.add(neck);
    } else if (s.spoiler === 'widebody') {
      const wing = new Mesh(new BoxGeometry(p.wid * 0.95, 0.07, p.len * 0.18), darkMat);
      wing.position.set(0, y + 0.20, z);
      g.add(wing);
    }
  }

  /* ---------- lights ---------- */
  _buildLights(g, s, halfL, halfW, h) {
    const hlY = h * 0.64;
    const hlZ = -halfL + 0.07;
    const tlZ = halfL - 0.07;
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
      this.meshes.headL = addLight(-halfW + 0.24, hlY, hlZ, headMat, 0.28, 0.28, 0.10);
      this.meshes.headR = addLight(halfW - 0.24, hlY, hlZ, headMat, 0.28, 0.28, 0.10);
    } else if (s.headlight === 'narrow') {
      this.meshes.headL = addLight(-halfW + 0.30, hlY, hlZ, headMat, 0.22, 0.14, 0.10);
      this.meshes.headR = addLight(halfW - 0.30, hlY, hlZ, headMat, 0.22, 0.14, 0.10);
    } else if (s.headlight === 'ledbar') {
      this.meshes.headL = addLight(-halfW + 0.28, hlY, hlZ, headMat, 0.45, 0.06, 0.08);
      this.meshes.headR = addLight(halfW - 0.28, hlY, hlZ, headMat, 0.45, 0.06, 0.08);
    } else if (s.headlight === 'slit') {
      this.meshes.headL = addLight(-halfW + 0.32, hlY, hlZ, headMat, 0.50, 0.05, 0.08);
      this.meshes.headR = addLight(halfW - 0.32, hlY, hlZ, headMat, 0.50, 0.05, 0.08);
    } else if (s.headlight === 'boomerang') {
      this.meshes.headL = addLight(-halfW + 0.26, hlY, hlZ, headMat, 0.34, 0.16, 0.10);
      this.meshes.headR = addLight(halfW - 0.26, hlY, hlZ, headMat, 0.34, 0.16, 0.10);
    } else if (s.headlight === 'popups') {
      this.meshes.headL = addLight(-halfW + 0.24, hlY, hlZ, headMat, 0.30, 0.18, 0.10);
      this.meshes.headR = addLight(halfW - 0.24, hlY, hlZ, headMat, 0.30, 0.18, 0.10);
    } else if (s.headlight === 'y') {
      // Lamborghini Y-shape (approximated with two bars)
      this.meshes.headL = addLight(-halfW + 0.26, hlY, hlZ, headMat, 0.30, 0.16, 0.10);
      this.meshes.headR = addLight(halfW - 0.26, hlY, hlZ, headMat, 0.30, 0.16, 0.10);
    } else {
      // slim default
      this.meshes.headL = addLight(-halfW + 0.26, hlY, hlZ, headMat, 0.32, 0.16, 0.10);
      this.meshes.headR = addLight(halfW - 0.26, hlY, hlZ, headMat, 0.32, 0.16, 0.10);
    }

    // Taillights
    if (s.headlight === 'round') {
      this.meshes.tailL = addLight(-halfW + 0.24, hlY, tlZ, tailMat, 0.28, 0.28, 0.10);
      this.meshes.tailR = addLight(halfW - 0.24, hlY, tlZ, tailMat, 0.28, 0.28, 0.10);
    } else {
      this.meshes.tailL = addLight(-halfW + 0.26, hlY, tlZ, tailMat, 0.34, 0.20, 0.10);
      this.meshes.tailR = addLight(halfW - 0.26, hlY, tlZ, tailMat, 0.34, 0.20, 0.10);
    }

    // Reverse lights
    const revMat = new MeshStandardMaterial({ color: 0xccffff, emissive: 0xccffff, emissiveIntensity: 0 });
    this.meshes.revL = addLight(-halfW + 0.30, hlY * 0.55, tlZ, revMat, 0.14, 0.10, 0.08);
    this.meshes.revR = addLight(halfW - 0.30, hlY * 0.55, tlZ, revMat, 0.14, 0.10, 0.08);
  }

  /* ---------- interior ---------- */
  _buildInterior(g, p, h, halfL, halfW) {
    const intMat = MAT.interior();
    const leather = MAT.leather();
    const gaugeMat = new MeshStandardMaterial({ color: 0x222222, emissive: 0x00ff88, emissiveIntensity: 0.6 });

    // Dashboard
    const dash = new Mesh(new BoxGeometry(p.wid * 0.72, h * 0.30, p.len * 0.30), intMat);
    dash.position.set(0, h * 0.58, halfL - p.len * 0.10);
    dash.castShadow = true; dash.receiveShadow = true;
    g.add(dash);

    // Dash top (soft)
    const dashTop = new Mesh(new BoxGeometry(p.wid * 0.70, h * 0.08, p.len * 0.28), new MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.9 }));
    dashTop.position.set(0, h * 0.74, halfL - p.len * 0.10);
    g.add(dashTop);

    // Center console
    const console = new Mesh(new BoxGeometry(p.wid * 0.22, h * 0.45, p.len * 0.18), intMat);
    console.position.set(0, h * 0.60, halfL - p.len * 0.26);
    g.add(console);

    // Gauge cluster (left + right)
    const gL = new Mesh(new RingGeometry(0.15, 0.185, 32), gaugeMat);
    gL.rotation.x = 0.45;
    gL.position.set(-halfW + 0.32, h * 0.70, halfL - p.len * 0.02);
    g.add(gL);
    const gR = new Mesh(new RingGeometry(0.15, 0.185, 32), gaugeMat);
    gR.rotation.x = 0.45;
    gR.position.set(halfW - 0.32, h * 0.70, halfL - p.len * 0.02);
    g.add(gR);
    this.meshes.gaugeL = gL;
    this.meshes.gaugeR = gR;

    // Steering wheel
    const sw = new Mesh(new TorusGeometry(0.30, 0.035, 16, 36), new MeshStandardMaterial({ color: 0x141414, metalness: 0.2, roughness: 0.6 }));
    sw.rotation.x = 0.35;
    sw.position.set(0, h * 0.64, halfL - p.len * 0.035);
    g.add(sw);
    this.meshes.steering = sw;
    const swTop = new Mesh(new TorusGeometry(0.255, 0.025, 12, 24), new MeshStandardMaterial({ color: 0x0a0a0a }));
    swTop.rotation.x = 0.35;
    swTop.position.set(0, h * 0.64, halfL - p.len * 0.035);
    g.add(swTop);

    // Seats (front)
    for (let side = -1; side <= 1; side += 2) {
      const seat = new Mesh(new BoxGeometry(p.wid * 0.24, h * 0.44, p.len * 0.22), leather);
      seat.position.set(side * (halfW - 0.30), h * 0.60, halfL - p.len * 0.12);
      seat.rotation.y = side * 0.08;
      g.add(seat);
      const headR = new Mesh(new BoxGeometry(p.wid * 0.20, h * 0.20, 0.10), leather);
      headR.position.set(side * (halfW - 0.30), h * 0.96, halfL - p.len * 0.12);
      g.add(headR);
    }

    // Door panels
    const door = new Mesh(new BoxGeometry(0.08, h * 0.55, p.len * 0.45), intMat);
    door.position.set(halfW - 0.04, h * 0.60, 0);
    g.add(door);
    const door2 = door.clone();
    door2.position.set(-halfW + 0.04, h * 0.60, 0);
    g.add(door2);

    // Pedals
    const pedalMat = new MeshStandardMaterial({ color: 0x333333, metalness: 0.7, roughness: 0.3 });
    const accel = new Mesh(new BoxGeometry(0.08, 0.12, 0.18), pedalMat);
    accel.position.set(-halfW + 0.55, h * 0.30, halfL - p.len * 0.02);
    accel.rotation.x = 0.3;
    g.add(accel);
    const brake = new Mesh(new BoxGeometry(0.08, 0.12, 0.18), pedalMat);
    brake.position.set(-halfW + 0.42, h * 0.30, halfL - p.len * 0.02);
    brake.rotation.x = 0.3;
    g.add(brake);
  }

  /* ---------- public API ---------- */
  setColor(hex) {
    this.color = hex;
    // Rebuild paint material references is complex; stored meshes keep old material.
    // For runtime color changes we would need material refs; here color is set at construction.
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
      w.group.rotation.x += rpmFactor * 0.05;
      // Keep suspension sub-components rotating with the wheel assembly
      w.group.children.forEach(c => {
        if (c.userData && c.userData.isSuspension) c.rotation.x = w.group.rotation.x;
      });
    }
  }

  setSuspension(compressions) {
    for (let i = 0; i < 4 && i < this.wheelMeshes.length; i++) {
      this.wheelMeshes[i].group.position.y = this.p.wheelRad + 0.06 - compressions[i] * 0.22;
    }
  }

  setPosition(x, y, z) { this.group.position.set(x, y, z); }
  setRotation(y) { this.group.rotation.y = y; }
}
