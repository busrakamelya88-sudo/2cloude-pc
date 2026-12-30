import { Vector3, Quaternion } from './three/build/three.module.js';
import { CONFIG } from './config.js';
import { VEHICLE_PHYSICS } from './config.js';

const tmpV = new Vector3();
const tmpQ = new Quaternion();

/* -------------------------------------------------------------------------- */
/* Per-class drivetrain & gearing presets                                     */
/* -------------------------------------------------------------------------- */
const GEAR_PRESETS = {
  supercar:  { ratios: [-3.2, 1, 2.9, 2.1, 1.5, 1.15, 0.92], final: 3.73, maxRPM: 8200, idle: 900 },
  hypercar:  { ratios: [-2.8, 1, 3.2, 2.3, 1.7, 1.3, 1.0], final: 3.91, maxRPM: 8500, idle: 1000 },
  suv:       { ratios: [-3.8, 1, 2.4, 1.6, 1.1, 0.85, 0.68], final: 3.15, maxRPM: 6200, idle: 700 },
  truck:     { ratios: [-4.2, 1, 2.2, 1.4, 1.0, 0.75, 0.60], final: 2.95, maxRPM: 5800, idle: 650 },
  muscle:    { ratios: [-3.5, 1, 2.7, 1.9, 1.35, 1.0, 0.80], final: 3.42, maxRPM: 6800, idle: 750 },
  sedan:     { ratios: [-3.6, 1, 2.5, 1.7, 1.25, 1.0, 0.82], final: 3.23, maxRPM: 6600, idle: 750 },
  coupe:     { ratios: [-3.4, 1, 2.6, 1.8, 1.3, 1.0, 0.80], final: 3.42, maxRPM: 7000, idle: 800 }
};

const CLASS_MAP = {
  'Sports Coupe': 'coupe', 'Grand Tourer': 'coupe', 'Performance Wagon': 'coupe',
  'Super Sedan': 'sedan', 'Performance Sedan': 'sedan', 'Electric Sedan': 'sedan', 'Sports Sedan': 'sedan',
  'Supercar': 'supercar', 'Hypercar': 'hypercar',
  'SUV': 'suv', 'Truck': 'truck', 'Muscle': 'muscle', 'Wagon': 'coupe'
};

export class VehiclePhysics {
  constructor(def) {
    this.def = def;
    this.mass = def.mass;
    this.drivetrain = def.drivetrain;

    const presetKey = CLASS_MAP[def.class] || 'coupe';
    const preset = GEAR_PRESETS[presetKey];
    const tuning = VEHICLE_PHYSICS[def.id] || VEHICLE_PHYSICS.bmw_m3;

    this.position = new Vector3(0, 1, 0);
    this.velocity = new Vector3();
    this.rotation = new Quaternion();
    this.forward = new Vector3(0, 0, 1);
    this.right = new Vector3(1, 0, 0);
    this.up = new Vector3(0, 1, 0);
    this.angularVelocity = new Vector3();

    this.wheelRadius = def.torque ? (this._guessWheelRadius(def) || 0.36) : 0.36;
    this.wheelWidth = 0.28;

    // Suspension (per-vehicle tuning)
    this.suspensionStiffness = tuning.suspension;
    this.suspensionDamping = tuning.damping;
    this.suspensionRestLength = 0.32;
    this.maxSuspensionTravel = 0.22;
    this.antiRoll = tuning.antiRoll;
    this.weightBias = tuning.weightBias; // front weight bias (0.5 = neutral)

    this.wheelForce = 0;
    this.brakeForce = 0;
    this.handbrake = 0;
    this.steering = 0;

    // Steering varies by class (SUVs slower/wider, supercars sharper)
    const steerBase = def.drivetrain === '4WD' || def.class === 'SUV' || def.class === 'Truck' ? 36 : 40;
    const classSteer = presetKey === 'supercar' || presetKey === 'hypercar' ? 44 : presetKey === 'suv' || presetKey === 'truck' ? 34 : steerBase;
    this.maxSteering = classSteer;

    this.gear = 1;
    this.gears = preset.ratios;
    this.engineRPM = preset.idle;
    this.maxRPM = preset.maxRPM;
    this.idleRPM = preset.idle;

    this.torque = def.torque;
    this.power = def.power;
    this.turbo = 0;
    // Turbo response: supercars/hypercars spool faster & higher
    this.maxTurbo = (presetKey === 'supercar' || presetKey === 'hypercar') ? 0.45 :
                    (presetKey === 'suv' || presetKey === 'truck') ? 0.18 : 0.30;
    this.nitro = 0;
    this.maxNitro = 100;
    this.speed = 0;
    this.finalDrive = preset.final;

    this.tireFriction = CONFIG.turf.asphalt;
    this.abs = true;
    this.tractionControl = true;
    this.stabilityControl = true;
    this.damage = 0;
    this.maxDamage = 100;
    this.wheelRotations = [0, 0, 0, 0];
    this.suspensionCompression = [0, 0, 0, 0];
    this.slip = [0, 0, 0, 0];

    // Brake bias (front-heavy for most, rear-biased for some drift cars)
    this.brakeBiasFront = 0.60;
  }

  _guessWheelRadius(def) {
    // Heuristic: bigger/heavier vehicles get larger wheels
    if (def.mass > 2200) return 0.41;
    if (def.mass > 1800) return 0.38;
    return 0.35;
  }

  setSurface(type) {
    this.tireFriction = CONFIG.turf[type] || CONFIG.turf.asphalt;
  }

  getSpeedKmh() {
    return this.speed * 3.6;
  }

  update(dt, inputs, surface) {
    this.setSurface(surface);
    const steeringInput = inputs.steer || 0;
    const throttle = Math.max(0, inputs.throttle || 0);
    const brake = Math.max(0, inputs.brake || 0);
    const handbrake = inputs.handbrake ? 1 : 0;

    // ---- Steering (speed-sensitive) ----
    const speedSens = Math.max(0.35, 1 - this.speed * 0.006);
    const targetSteer = steeringInput * this.maxSteering * (Math.PI / 180) * speedSens;
    this.steering += (targetSteer - this.steering) * Math.min(1, dt * 7);

    // ---- Gears ----
    if (inputs.gearUp && this.gear < this.gears.length - 1) {
      this.gear++;
      inputs.gearUp = false;
    }
    if (inputs.gearDown && this.gear > 1) {
      this.gear--;
      inputs.gearDown = false;
    }
    const gearRatio = this.gears[this.gear];

    // ---- Speed ----
    const speed = this.velocity.length();
    this.speed = speed;
    const kmh = speed * 3.6;
    const forwardLocal = this.velocity.clone().dot(this.forward);

    // ---- Engine RPM ----
    const wheelRPM = (forwardLocal / this.wheelRadius) * (60 / (2 * Math.PI));
    const targetRPM = Math.abs(wheelRPM) * Math.abs(gearRatio) * this.finalDrive;
    this.engineRPM += (Math.max(this.idleRPM, targetRPM) - this.engineRPM) * Math.min(1, dt * 10);
    this.engineRPM = Math.min(this.maxRPM, Math.max(this.idleRPM, this.engineRPM));

    // ---- Turbo (builds with load, decays off-throttle) ----
    if (throttle > 0.45) this.turbo += dt * 2.5;
    else this.turbo -= dt * 1.8;
    this.turbo = Math.max(0, Math.min(this.maxTurbo, this.turbo));

    // ---- Driving force ----
    const rpmNorm = (this.engineRPM - this.idleRPM) / (this.maxRPM - this.idleRPM);
    const torqueCurve = Math.sin(rpmNorm * Math.PI) * 0.9 + 0.3;
    const driveTorque = this.torque * torqueCurve * (1 + this.turbo);
    let force = throttle * driveTorque * Math.abs(gearRatio) * this.finalDrive / this.wheelRadius;

    // ---- Nitro ----
    if (inputs.nitro && this.nitro > 0 && throttle > 0.5) {
      force *= 1.55;
      this.nitro = Math.max(0, this.nitro - dt * 35);
    } else if (this.nitro < this.maxNitro) {
      this.nitro = Math.min(this.maxNitro, this.nitro + dt * 7);
    }

    // ---- Drivetrain bias ----
    const isAWD = this.drivetrain === 'AWD';
    const isFWD = this.drivetrain === 'FWD';
    const isRWD = this.drivetrain === 'RWD' || this.drivetrain === '4WD';

    const driveWheels = [];
    if (isAWD) driveWheels.push(0, 1, 2, 3);
    else if (isFWD) driveWheels.push(0, 1);
    else driveWheels.push(2, 3);

    const forcePerWheel = force / driveWheels.length;
    const brakePerWheel = (brake * 6500) / 4;

    // Handbrake adds rear braking
    if (handbrake > 0) {
      // rear wheels only get extra brake
    }

    // ---- Traction control (limits driven-wheel slip) ----
    let tcFactor = 1.0;
    if (this.tractionControl) {
      const avgSlip = (this.slip[0] + this.slip[1] + this.slip[2] + this.slip[3]) / 4;
      if (avgSlip > 0.65) tcFactor = 0.45;
      else if (avgSlip > 0.45) tcFactor = 0.75;
    }

    // ---- Weight transfer (longitudinal + lateral) ----
    const accelG = throttle * 0.6 - brake * 0.8;
    const longTransfer = accelG * this.mass * 0.0006; // shifts front/rear
    const latTransfer = Math.abs(this.steering) * speed * 0.0004;

    // ---- Apply drive force at contact patches ----
    for (const w of driveWheels) {
      const slip = this.slip[w] || 0;
      const grip = this.tireFriction * this.mass * 9.81 * 0.28 * (1 - Math.abs(slip) * 0.55) * tcFactor;
      const actualForce = Math.min(Math.abs(forcePerWheel), grip) * (forcePerWheel >= 0 ? 1 : -1);
      const f = this.forward.clone().multiplyScalar(actualForce);
      this.velocity.add(f.multiplyScalar(dt / this.mass));
    }

    // ---- Braking ----
    let braking = brake * 6500;
    if (handbrake > 0) braking += handbrake * 9500;
    if ((forwardLocal < 0 && throttle > 0) || (forwardLocal > 0 && brake > 0)) braking *= 1.25;

    const brakeDir = this.forward.clone().multiplyScalar(-Math.sign(forwardLocal) * Math.min(Math.abs(forwardLocal), braking) * dt / this.mass);
    if (Math.abs(forwardLocal) > 0.1 || brake > 0 || handbrake > 0) this.velocity.add(brakeDir);

    // Handbrake primarily locks rear wheels -> induced yaw
    if (handbrake > 0) {
      const yawKick = handbrake * steeringInput * 0.55 * dt * (isRWD ? 1.2 : 0.6);
      this.angularVelocity.y += yawKick;
    }

    // ---- Steering-induced yaw ----
    const steerForce = this.steering * speed * 1.4;
    const drivetrainYawMult = isAWD ? 0.68 : (isFWD ? 0.85 : 1.0);
    this.angularVelocity.y += steerForce * dt * drivetrainYawMult;

    // ---- Anti-roll / stability control ----
    if (this.stabilityControl) {
      const yaw = this.angularVelocity.y;
      const limit = speed * 0.018 * (1 + this.antiRoll * 0.25);
      if (Math.abs(yaw) > limit) {
        this.angularVelocity.y *= 0.94;
      }
      // Roll resistance from anti-roll bar
      this.angularVelocity.x *= 0.90;
      this.angularVelocity.z *= 0.90;
    }

    // ---- Integrate rotation ----
    const yawChange = this.angularVelocity.y * dt;
    tmpQ.setFromAxisAngle(this.up, yawChange);
    this.forward.applyQuaternion(tmpQ);
    this.right.crossVectors(this.forward, this.up).normalize();

    // ---- Integrate velocity ----
    this.position.add(this.velocity.clone().multiplyScalar(dt));

    // ---- Drag (aero: supercars slipperier) ----
    const aero = presetKey === 'supercar' || presetKey === 'hypercar' ? 0.00022 : 0.00030;
    const drag = this.forward.clone().multiplyScalar(-speed * speed * aero * dt);
    this.velocity.add(drag);

    // ---- Lateral friction (cornering grip) ----
    const lateralVel = this.velocity.clone().dot(this.right);
    const cornerStiff = this.tireFriction * this.mass * 9.81 * 1.15;
    const lateralForce = this.right.clone().multiplyScalar(-lateralVel * cornerStiff * dt * 0.0009);
    this.velocity.add(lateralForce);

    // ---- Wheel rotations ----
    for (let w = 0; w < 4; w++) {
      this.wheelRotations[w] += (forwardLocal / this.wheelRadius) * dt;
    }

    // ---- Suspension compression (visual) ----
    for (let w = 0; w < 4; w++) {
      const target = Math.abs(lateralVel) * 0.008 + Math.abs(longTransfer) * 0.5 + Math.abs(this.steering) * 0.02;
      const rate = this.suspensionDamping / 50;
      this.suspensionCompression[w] += (target - this.suspensionCompression[w]) * dt * 6 * rate;
      this.suspensionCompression[w] = Math.max(0, Math.min(1, this.suspensionCompression[w]));
    }

    // ---- Slip ----
    for (let w = 0; w < 4; w++) {
      this.slip[w] = Math.min(1, Math.abs(lateralVel) / (speed + 1));
    }

    return { speed: kmh, rpm: this.engineRPM, gear: this.gear, turbo: this.turbo, nitro: this.nitro, damage: this.damage };
  }
}
