import { Vector3, Quaternion } from './three/build/three.module.js';

const CAMERA_MODES = ['chase', 'close', 'hood', 'bumper', 'cockpit'];
const _v = new Vector3();
const _q = new Quaternion();

export class CameraSystem {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.modeIndex = 0;
    this.mode = CAMERA_MODES[this.modeIndex];
    this.target = new Vector3();
    this.offset = new Vector3(0, 2.2, -6);
    this.lookOffset = new Vector3(0, 1.2, 0);
    this.smooth = 5;
    this.shake = 0;
    this.shakeTime = 0;
    this.fov = 55;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.pointerLocked = false;
    this.yaw = 0;
    this.pitch = 0;
  }

  nextMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    this.mode = CAMERA_MODES[this.modeIndex];
    return this.mode;
  }

  getMode() { return this.mode; }

  shakeCamera(intensity, duration) {
    this.shake = intensity;
    this.shakeTime = duration;
  }

  update(dt, vehicle) {
    const pos = vehicle.position;
    const forward = vehicle.forward;
    const right = vehicle.right;
    const up = vehicle.up;
    const speed = vehicle.speed;
    const braking = vehicle.brakeForce > 0;
    const steering = Math.abs(vehicle.steering);

    let offset = this.offset.clone();
    let look = this.lookOffset.clone();

    // Mode-specific offsets
    if (this.mode === 'close') offset.set(0, 1.6, -3.2);
    else if (this.mode === 'hood') offset.set(0, 1.4, -1.6);
    else if (this.mode === 'bumper') offset.set(0, 1.0, -2.6);
    else if (this.mode === 'cockpit') offset.set(0, 1.35, 1.0);
    else offset.set(0, 2.2, -6);

    // Dynamic: lower at speed, pitch back on accel, forward on brake
    const accel = vehicle.wheelForce > 0 ? 1 : braking ? -1 : 0;
    offset.y += accel * 0.25;
    offset.z += accel * 0.8;
    offset.z -= speed * 0.015; // further back at speed

    // World-space offset
    const worldOffset = _v.copy(forward).multiplyScalar(offset.z)
      .addScaledVector(right, offset.x)
      .addScaledVector(up, offset.y);

    // Target camera position
    const targetPos = _v.copy(pos).add(worldOffset);
    // Smooth
    this.camera.position.lerp(targetPos, Math.min(1, dt * this.smooth));

    // Look target
    const lookWorld = _v.copy(forward).multiplyScalar(12 + speed * 0.15)
      .addScaledVector(up, look.y);
    const lookTarget = _v.copy(pos).add(lookWorld);
    this.camera.lookAt(lookTarget);

    // Roll from steering
    const roll = steering * 0.15 * (vehicle.steering > 0 ? -1 : 1);
    _q.setFromEuler(0, 0, roll);
    // Apply small roll by rotating around forward
    const camUp = _v.set(0, 1, 0);
    this.camera.up.lerp(camUp, dt * 4);

    // Shake
    if (this.shake > 0 && this.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * this.shake;
      const sy = (Math.random() - 0.5) * this.shake;
      this.camera.position.x += sx;
      this.camera.position.y += sy;
      this.shakeTime -= dt;
      if (this.shakeTime <= 0) this.shake = 0;
    }

    this.camera.updateMatrixWorld();
  }

  getPosition() { return this.camera.position; }
  getForward() {
    const f = new Vector3();
    this.camera.getWorldDirection(f);
    return f;
  }
}
