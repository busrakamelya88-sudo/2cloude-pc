import {
  Mesh, MeshStandardMaterial, Group, BoxGeometry, CylinderGeometry,
  TorusGeometry, SphereGeometry, RingGeometry, ConeGeometry,
  Vector3, Color
} from './three/build/three.module.js';
import { MAT, applyEnvMap } from './materials.js';

// ---------------------------------------------------------------------------
// Vehicle proportions by class (meters). Realistic, differentiated.
// ---------------------------------------------------------------------------
const PROPORTIONS = {
  coupe:    { len: 4.55, wid: 1.90, hgt: 1.30, wheelRad: 0.36, track: 1.62, wheelbase: 2.75 },
  sedan:    { len: 4.85, wid: 1.90, hgt: 1.45, wheelRad: 0.36, track: 1.62, wheelbase: 2.85 },
  supercar: { len: 4.70, wid: 2.00, hgt: 1.18, wheelRad: 0.38, track: 1.72, wheelbase: 2.65 },
  hypercar: { len: 4.85, wid: 2.05, hgt: 1.15, wheelRad: 0.39, track: 1.78, wheelbase: 2.70 },
  suv:      { len: 4.95, wid: 2.00, hgt: 1.70, wheelRad: 0.40, track: 1.70, wheelbase: 2.90 },
  truck:    { len: 5.50, wid: 2.05, hgt: 1.85, wheelRad: 0.42, track: 1.72, wheelbase: 3.10 },
  muscle:   { len: 4.80, wid: 1.95, hgt: 1.35, wheelRad: 0.37, track: 1.66, wheelbase: 2.80 },
};

export class Vehicle {
  constructor(def) {
    this.def = def;
    this.group = new Group();
    this.color = def.color || 0xff0000;
    this.metallic = def.metallic || false;
    const CLASS_MAP = {
      'Sports Coupe': 'coupe', 'Grand Tourer': 'coupe', 'Performance Wagon': 'coupe',
      'Super Sedan': 'sedan', 'Performance Sedan': 'sedan', 'Electric Sedan': 'sedan', 'Sports Sedan': 'sedan',
      'Supercar': 'supercar', 'Hypercar': 'hypercar',
      'SUV': 'suv', 'Truck': 'truck', 'Muscle': 'muscle'
    };
    this.classType = def.classType || CLASS_MAP[def.class] || 'coupe';
    this.p = PROPORTIONS[this.classType] || PROPORTIONS.coupe;
    this.meshes = {};
    this.wheelMeshes = [];
    this.build();
    this.setColor(this.color);
  }

  /* ---------- geometry helpers ---------- */

  _matPaint() {
    const m = this.metallic ? MAT.carPaintMetallic(this.color) : MAT.carPaint(this.color);
    applyEnvMap(m);
    return m;
  }

  _wheelArch(x, z, side) {
    // fender bulge over wheel
    const arch = new Mesh(
      new CylinderGeometry(0.42, 0.42, 0.75, 16),
      this._matPaint()
    );
    arch.rotation.z = Math.PI / 2;
    arch.position.set(side * 1.02, 0.82, z);
    arch.castShadow = true; arch.receiveShadow = true;
    return arch;
  }

  build() {
    const g = this.group;
    const p = this.p;
    const halfL = p.len / 2;
    const halfW = p.wid / 2;
    const h = p.hgt;

    const bodyMat = this._matPaint();
    const darkMat = new MeshStandardMaterial({ color: 0x111111, roughness: 0.6, metalness: 0.2 });
    const chrome = new MeshStandardMaterial({ color: 0xbbbbbb, roughness: 0.15, metalness: 0.95 });
    applyEnvMap(chrome);

    /* ---------- Chassis / main body ---------- */
    const cabin = new Mesh(new BoxGeometry(p.wid * 0.82, h * 0.62, p.len * 0.5), bodyMat);
    cabin.position.set(0, h * 0.5, 0);
    cabin.castShadow = true; cabin.receiveShadow = true;
    g.add(cabin);

    // Hood (sloped front)
    const hood = new Mesh(new BoxGeometry(p.wid * 0.78, h * 0.34, p.len * 0.34), bodyMat);
    hood.position.set(0, h * 0.42, -halfL + p.len * 0.17);
    hood.castShadow = true; hood.receiveShadow = true;
    g.add(hood);
    this.meshes.hood = hood;

    // Trunk
    const trunk = new Mesh(new BoxGeometry(p.wid * 0.78, h * 0.34, p.len * 0.30), bodyMat);
    trunk.position.set(0, h * 0.42, halfL - p.len * 0.15);
    trunk.castShadow = true; trunk.receiveShadow = true;
    g.add(trunk);
    this.meshes.trunk = trunk;

    // Front bumper
    const bumperF = new Mesh(new BoxGeometry(p.wid * 0.86, h * 0.30, p.len * 0.10), darkMat);
    bumperF.position.set(0, h * 0.18, -halfL + p.len * 0.05);
    bumperF.castShadow = true; bumperF.receiveShadow = true;
    g.add(bumperF);

    // Rear bumper
    const bumperR = new Mesh(new BoxGeometry(p.wid * 0.86, h * 0.30, p.len * 0.10), darkMat);
    bumperR.position.set(0, h * 0.18, halfL - p.len * 0.05);
    bumperR.castShadow = true; bumperR.receiveShadow = true;
    g.add(bumperR);

    /* ---------- Roof ---------- */
    const roof = new Mesh(new BoxGeometry(p.wid * 0.62, h * 0.30, p.len * 0.42), new MeshStandardMaterial({ color: 0x121212, roughness: 0.5, metalness: 0.1 }));
    roof.position.set(0, h * 0.82, 0);
    roof.castShadow = true; roof.receiveShadow = true;
    g.add(roof);

    /* ---------- Glass ---------- */
    const glassMat = MAT.tintedGlass();
    applyEnvMap(glassMat);

    // Windshield
    const wind = new Mesh(new BoxGeometry(p.wid * 0.72, h * 0.42, 0.14), glassMat);
    wind.position.set(0, h * 0.78, -halfL + p.len * 0.08);
    wind.rotation.x = -0.28;
    wind.castShadow = false; wind.receiveShadow = true;
    g.add(wind);

    // Rear window
    const rearW = new Mesh(new BoxGeometry(p.wid * 0.70, h * 0.38, 0.14), glassMat);
    rearW.position.set(0, h * 0.72, halfL - p.len * 0.07);
    rearW.rotation.x = 0.28;
    rearW.castShadow = false; rearW.receiveShadow = true;
    g.add(rearW);

    // Side windows
    const sideW = new Mesh(new BoxGeometry(0.12, h * 0.40, p.len * 0.52), glassMat);
    sideW.position.set(halfW - 0.06, h * 0.70, 0);
    sideW.castShadow = false; sideW.receiveShadow = true;
    g.add(sideW);
    const sideW2 = sideW.clone();
    sideW2.position.set(-halfW + 0.06, h * 0.70, 0);
    g.add(sideW2);

    /* ---------- Wheel arches / fenders ---------- */
    const fz = [-halfL + p.wheelbase * 0.5, halfL - p.wheelbase * 0.5];
    for (let s = -1; s <= 1; s += 2) {
      for (const z of fz) {
        g.add(this._wheelArch(s * 1.0, z, s));
      }
    }

    /* ---------- Wheels ---------- */
    const wheelMat = MAT.tire();
    const rimMat = MAT.rim();
    const brakeMat = MAT.brake();

    const wheelPositions = [
      { x: -halfW + 0.12, z: -halfL + p.wheelbase * 0.45 },
      { x:  halfW - 0.12, z: -halfL + p.wheelbase * 0.45 },
      { x: -halfW + 0.12, z:  halfL - p.wheelbase * 0.45 },
      { x:  halfW - 0.12, z:  halfL - p.wheelbase * 0.45 },
    ];

    for (let i = 0; i < 4; i++) {
      const wg = new Group();
      const pos = wheelPositions[i];
      const isFront = i < 2;

      // Tire (treaded)
      const tire = new Mesh(new CylinderGeometry(p.wheelRad, p.wheelRad, 0.34, 32), wheelMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true; tire.receiveShadow = true;
      wg.add(tire);

      // Rim (multi-spoke via ring + inner cylinder)
      const rimHub = new Mesh(new CylinderGeometry(p.wheelRad * 0.30, p.wheelRad * 0.30, 0.36, 24), rimMat);
      rimHub.rotation.z = Math.PI / 2;
      wg.add(rimHub);

      // Spokes (5 spokes) in a sub-group that rotates with the wheel
      const spokeGrp = new Group();
      for (let s = 0; s < 5; s++) {
        const spoke = new Mesh(new BoxGeometry(0.045, p.wheelRad * 0.60, 0.36), rimMat);
        spoke.position.set(Math.cos((s / 5) * Math.PI * 2) * (p.wheelRad * 0.42), Math.sin((s / 5) * Math.PI * 2) * (p.wheelRad * 0.42), 0);
        spokeGrp.add(spoke);
      }
      spokeGrp.rotation.z = Math.PI / 2;
      wg.add(spokeGrp);

      // Brake disc (visible behind spokes)
      const disc = new Mesh(new CylinderGeometry(p.wheelRad * 0.66, p.wheelRad * 0.66, 0.07, 32), new MeshStandardMaterial({ color: 0x777777, metalness: 0.6, roughness: 0.4 }));
      disc.rotation.z = Math.PI / 2;
      wg.add(disc);

      // Caliper
      const cal = new Mesh(new BoxGeometry(0.10, p.wheelRad * 0.42, 0.10), brakeMat);
      cal.rotation.z = Math.PI / 2;
      cal.position.set(0, 0, p.wheelRad * 0.68);
      wg.add(cal);

      wg.position.set(pos.x, p.wheelRad + 0.06, pos.z);
      g.add(wg);
      this.wheelMeshes.push({ group: wg, tire, rim: rimHub, spokeGrp, index: i, isFront });
    }

    /* ---------- Lights ---------- */
    const headMat = new MeshStandardMaterial({ color: 0xffddaa, emissive: 0xffddaa, emissiveIntensity: 0 });
    const tailMat = new MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 0 });
    const reverseMat = new MeshStandardMaterial({ color: 0xccffff, emissive: 0xccffff, emissiveIntensity: 0 });

    const hlY = h * 0.62;
    const hlZ = -halfL + 0.09;
    const tlZ = halfL - 0.09;

    this.meshes.headL = this._light(-halfW + 0.22, hlY, hlZ, headMat);
    this.meshes.headR = this._light( halfW - 0.22, hlY, hlZ, headMat);
    this.meshes.tailL = this._light(-halfW + 0.22, hlY, tlZ, tailMat);
    this.meshes.tailR = this._light( halfW - 0.22, hlY, tlZ, tailMat);
    this.meshes.revL = this._light(-halfW + 0.28, hlY * 0.6, tlZ, reverseMat);
    this.meshes.revR = this._light( halfW - 0.28, hlY * 0.6, tlZ, reverseMat);

    /* ---------- Grille ---------- */
    const grille = new Mesh(new BoxGeometry(p.wid * 0.42, h * 0.16, 0.06), chrome);
    grille.position.set(0, h * 0.36, -halfL + 0.04);
    g.add(grille);

    /* ---------- Side mirrors ---------- */
    const mirror = new Mesh(new BoxGeometry(0.10, 0.10, 0.18), darkMat);
    mirror.position.set(halfW - 0.15, h * 0.72, -halfL + p.wheelbase * 0.4);
    g.add(mirror);
    const mirror2 = mirror.clone();
    mirror2.position.set(-halfW + 0.15, h * 0.72, -halfL + p.wheelbase * 0.4);
    g.add(mirror2);

    /* ---------- Interior (cockpit view) ---------- */
    const intMat = MAT.interior();
    const dash = new Mesh(new BoxGeometry(p.wid * 0.72, h * 0.28, p.len * 0.28), intMat);
    dash.position.set(0, h * 0.55, halfL - p.len * 0.10);
    g.add(dash);

    const dashTop = new Mesh(new BoxGeometry(p.wid * 0.70, h * 0.06, p.len * 0.26), new MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.9 }));
    dashTop.position.set(0, h * 0.70, halfL - p.len * 0.10);
    g.add(dashTop);

    // Gauge cluster
    const gauge = new Mesh(new RingGeometry(0.14, 0.17, 32), new MeshStandardMaterial({ color: 0x222222, emissive: 0x00ff88, emissiveIntensity: 0.5 }));
    gauge.rotation.x = 0.4;
    gauge.position.set(-halfW + 0.30, h * 0.66, halfL - p.len * 0.02);
    g.add(gauge);

    // Steering wheel
    const sw = new Mesh(new TorusGeometry(0.30, 0.035, 16, 36), new MeshStandardMaterial({ color: 0x141414, metalness: 0.2, roughness: 0.6 }));
    sw.rotation.x = 0.35;
    sw.rotation.z = 0.15;
    sw.position.set(0, h * 0.62, halfL - p.len * 0.035);
    g.add(sw);
    const swTop = new Mesh(new TorusGeometry(0.26, 0.025, 12, 24), new MeshStandardMaterial({ color: 0x0a0a0a }));
    swTop.rotation.x = 0.35;
    swTop.position.set(0, h * 0.62, halfL - p.len * 0.035);
    g.add(swTop);

    // Seats
    const seatMat = MAT.leather();
    for (let s = -1; s <= 1; s += 2) {
      const seat = new Mesh(new BoxGeometry(p.wid * 0.22, h * 0.42, p.len * 0.20), seatMat);
      seat.position.set(s * (halfW - 0.28), h * 0.55, halfL - p.len * 0.14);
      seat.rotation.y = s * 0.1;
      g.add(seat);
      const headR = new Mesh(new BoxGeometry(p.wid * 0.18, h * 0.18, 0.10), seatMat);
      headR.position.set(s * (halfW - 0.28), h * 0.92, halfL - p.len * 0.14);
      g.add(headR);
    }

    /* ---------- Shadows ---------- */
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    // Glass shouldn't cast strong shadows
    [wind, rearW, sideW, sideW2].forEach(m => { m.castShadow = false; });
  }

  _light(x, y, z, mat) {
    const l = new Mesh(new BoxGeometry(0.30, 0.14, 0.10), mat);
    l.position.set(x, y, z);
    l.castShadow = false; l.receiveShadow = true;
    this.group.add(l);
    return l;
  }

  setColor(hex) {
    this.color = hex;
    const m = this._matPaint();
    // Re-apply paint to body-like meshes: find by name is hard; instead store refs
  }

  setLights(on) {
    const i = on ? 1 : 0;
    for (const k of ['headL','headR','tailL','tailR','revL','revR']) {
      if (this.meshes[k]) {
        this.meshes[k].material.emissiveIntensity = i;
      }
    }
  }

  updateWheels(steer, rpmFactor) {
    for (const w of this.wheelMeshes) {
      if (w.isFront) {
        w.group.rotation.y = steer;
      }
      w.group.rotation.x += rpmFactor * 0.05;
      // rotate spokes with wheel
      if (w.spokeGrp) w.spokeGrp.rotation.x = w.group.rotation.x;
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
