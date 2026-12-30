import {
  Mesh, MeshStandardMaterial, Group, BoxGeometry, CylinderGeometry,
  TorusGeometry, SphereGeometry, RingGeometry, Vector3, Color
} from './three/build/three.module.js';

const CHASSIS = 0x111318;
const GLASS = 0x8bb8d8;
const RIM = 0x222222;
const TIRE = 0x111111;
const BRAKE = 0xef5350;

export class Vehicle {
  constructor(def) {
    this.def = def;
    this.group = new Group();
    this.color = def.color || 0xff0000;
    this.meshes = {};
    this.wheelMeshes = [];
    this.build();
  }

  build() {
    const g = this.group;
    // Body
    const body = new Mesh(new BoxGeometry(2.0, 1.1, 4.4), new MeshStandardMaterial({ color: this.color, metalness: 0.35, roughness: 0.25 }));
    body.position.y = 0.95;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body); this.meshes.body = body;

    // Roof
    const roof = new Mesh(new BoxGeometry(1.5, 0.5, 2.2), new MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.2, roughness: 0.4 }));
    roof.position.set(0, 1.6, 0);
    roof.castShadow = true; roof.receiveShadow = true;
    g.add(roof);

    // Hood
    const hood = new Mesh(new BoxGeometry(1.7, 0.35, 1.5), new MeshStandardMaterial({ color: this.color, metalness: 0.35, roughness: 0.25 }));
    hood.position.set(0, 1.35, -1.55);
    hood.castShadow = true; hood.receiveShadow = true;
    g.add(hood);

    // Windows
    const glassMat = new MeshStandardMaterial({ color: GLASS, transparent: true, opacity: 0.55, metalness: 0, roughness: 0.1 });
    const win = new Mesh(new BoxGeometry(1.35, 0.75, 1.9), glassMat);
    win.position.set(0, 1.7, 0.1);
    win.castShadow = false; win.receiveShadow = true;
    g.add(win); this.meshes.windows = win;

    // Wheels
    const wheelMat = new MeshStandardMaterial({ color: TIRE, roughness: 0.9, metalness: 0.1 });
    const rimMat = new MeshStandardMaterial({ color: RIM, metalness: 0.8, roughness: 0.2 });
    const brakeMat = new MeshStandardMaterial({ color: BRAKE, metalness: 0.4, roughness: 0.5 });
    const positions = [
      { x: -1.15, z: -1.5 }, { x: 1.15, z: -1.5 },
      { x: -1.15, z: 1.5 }, { x: 1.15, z: 1.5 }
    ];
    for (let i = 0; i < 4; i++) {
      const wg = new Group();
      const tire = new Mesh(new CylinderGeometry(0.36, 0.36, 0.3, 24), wheelMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true; tire.receiveShadow = true;
      const rim = new Mesh(new CylinderGeometry(0.22, 0.22, 0.34, 16), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.castShadow = true;
      const brake = new Mesh(new CylinderGeometry(0.26, 0.26, 0.12, 16), brakeMat);
      brake.rotation.z = Math.PI / 2;
      wg.add(tire); wg.add(rim); wg.add(brake);
      wg.position.set(positions[i].x, 0.6, positions[i].z);
      g.add(wg);
      this.wheelMeshes.push({ group: wg, tire, rim, index: i });
    }

    // Lights
    const lightMat = new MeshStandardMaterial({ color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 0 });
    const headL = new Mesh(new BoxGeometry(0.35, 0.18, 0.12), lightMat);
    headL.position.set(-0.95, 1.15, -2.12);
    const headR = new Mesh(new BoxGeometry(0.35, 0.18, 0.12), lightMat);
    headR.position.set(0.95, 1.15, -2.12);
    const tailMat = new MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0 });
    const tailL = new Mesh(new BoxGeometry(0.35, 0.18, 0.12), tailMat);
    tailL.position.set(-0.95, 1.15, 2.12);
    const tailR = new Mesh(new BoxGeometry(0.35, 0.18, 0.12), tailMat);
    tailR.position.set(0.95, 1.15, 2.12);
    g.add(headL); g.add(headR); g.add(tailL); g.add(tailR);
    this.meshes.headL = headL; this.meshes.headR = headR;
    this.meshes.tailL = tailL; this.meshes.tailR = tailR;

    // Interior (cockpit view)
    const dash = new Mesh(new BoxGeometry(1.6, 0.35, 0.9), new MeshStandardMaterial({ color: 0x111111 }));
    dash.position.set(0, 1.35, 0.85);
    g.add(dash);
    const wheelInt = new Mesh(new TorusGeometry(0.32, 0.04, 8, 24), new MeshStandardMaterial({ color: 0x1a1a1a }));
    wheelInt.rotation.x = Math.PI / 2;
    wheelInt.position.set(0, 1.45, 1.25);
    g.add(wheelInt);
    const seatL = new Mesh(new BoxGeometry(0.5, 0.6, 0.7), new MeshStandardMaterial({ color: 0x0a0a0a }));
    seatL.position.set(-0.55, 1.3, 1.3);
    const seatR = new Mesh(new BoxGeometry(0.5, 0.6, 0.7), new MeshStandardMaterial({ color: 0x0a0a0a }));
    seatR.position.set(0.55, 1.3, 1.3);
    g.add(seatL); g.add(seatR);
  }

  setColor(hex) {
    this.color = hex;
    this.meshes.body.material.color.setHex(hex);
    this.meshes.hood.material.color.setHex(hex);
  }

  setLights(on) {
    const i = on ? 1 : 0;
    this.meshes.headL.material.emissiveIntensity = i;
    this.meshes.headR.material.emissiveIntensity = i;
    this.meshes.tailL.material.emissiveIntensity = i;
    this.meshes.tailR.material.emissiveIntensity = i;
  }

  updateWheels(steer, rpmFactor) {
    for (const w of this.wheelMeshes) {
      // steering on front wheels
      if (w.index < 2) {
        w.group.rotation.y = steer;
      }
      // rotation
      w.group.rotation.x += rpmFactor * 0.05;
    }
  }

  setSuspension(compressions) {
    for (let i = 0; i < 4 && i < this.wheelMeshes.length; i++) {
      this.wheelMeshes[i].group.position.y = 0.6 - compressions[i] * 0.22;
    }
  }

  setPosition(x, y, z) { this.group.position.set(x, y, z); }
  setRotation(y) { this.group.rotation.y = y; }
  lookAtTarget(target) { this.group.lookAt(target); }
}
