/* -------------------------------------------------------------------------- */
/* VehiclePhysics — Realistic 4-Wheel Car Simulation                          */
/*                                                                             */
/* Features:                                                                   */
/*   • Pacejka-like tire friction curve (slip → grip)                         */
/*   • Per-wheel suspension with load transfer (longitudinal + lateral)       */
/*   • Engine simulation with RPM-dependent torque curve                      */
/*   • Drivetrain: AWD / RWD / FWD / 4WD with differential bias               */
/*   • ABS / Traction Control / Stability Control                            */
/*   • Handbrake (rear-wheel lock)                                            */
/*   • Turbo / Nitro                                                          */
/*   • Gears with clutch-less shifting                                        */
/*   • Weight transfer affecting per-wheel grip                               */
/* -------------------------------------------------------------------------- */

import { Vector3, Quaternion } from './three/build/three.module.js';
import { CONFIG, VEHICLE_MODS, MOD_TYPES } from './config.js';
import { VEHICLE_PHYSICS } from './config.js';

const tmpV = new Vector3();
const tmpQ = new Quaternion();

/* -------------------------------------------------------------------------- */
/* Per-class drivetrain & gearing presets                                     */
/* -------------------------------------------------------------------------- */
const GEAR_PRESETS = {
  supercar:  { ratios: [-3.4, 1, 3.2, 2.3, 1.7, 1.3, 1.05], final: 3.73, maxRPM: 8200, idle: 900 },
  hypercar:  { ratios: [-2.9, 1, 3.4, 2.4, 1.8, 1.4, 1.1], final: 3.91, maxRPM: 8800, idle: 1000 },
  suv:       { ratios: [-4.0, 1, 2.5, 1.7, 1.2, 0.9, 0.72], final: 3.15, maxRPM: 6200, idle: 700 },
  truck:     { ratios: [-4.4, 1, 2.3, 1.5, 1.1, 0.8, 0.64], final: 2.95, maxRPM: 5800, idle: 650 },
  muscle:    { ratios: [-3.6, 1, 2.8, 2.0, 1.45, 1.1, 0.84], final: 3.42, maxRPM: 6800, idle: 750 },
  sedan:     { ratios: [-3.8, 1, 2.6, 1.8, 1.35, 1.05, 0.84], final: 3.23, maxRPM: 6600, idle: 750 },
  coupe:     { ratios: [-3.5, 1, 2.7, 1.9, 1.4, 1.08, 0.82], final: 3.42, maxRPM: 7000, idle: 800 }
};

const CLASS_MAP = {
  'Sports Coupe': 'coupe', 'Grand Tourer': 'coupe', 'Performance Wagon': 'coupe',
  'Super Sedan': 'sedan', 'Performance Sedan': 'sedan', 'Electric Sedan': 'sedan', 'Sports Sedan': 'sedan',
  'Supercar': 'supercar', 'Hypercar': 'hypercar',
  'SUV': 'suv', 'Truck': 'truck', 'Muscle': 'muscle', 'Wagon': 'coupe'
};

/* Pacejka-like tire curve: returns grip multiplier (0..1) for slip (0..1+) */
function tireGrip(slip) {
  // Peak grip around slip 0.10-0.15, then drops off
  const s = Math.abs(slip);
  if (s < 0.02) return s / 0.02; // linear rise
  if (s < 0.12) return 1.0 - (s - 0.02) * 0.1; // near peak
  if (s < 0.30) return 0.90 - (s - 0.12) * 0.55; // drop-off
  return 0.35; // sliding
}

/* -------------------------------------------------------------------------- */

export class VehiclePhysics {
  constructor(def, modTiers) {
    this.def = def;
    this.mass = def.mass;
    this.drivetrain = def.drivetrain;

    const presetKey = CLASS_MAP[def.class] || 'coupe';
    const preset = GEAR_PRESETS[presetKey];
    const tuning = VEHICLE_PHYSICS[def.id] || VEHICLE_PHYSICS.bmw_m3;

    // --- Apply modification bonuses ---
    modTiers = modTiers || {};
    const engineTier = modTiers.engine || 0;
    const tiresTier = modTiers.tires || 0;
    const suspTier = modTiers.suspension || 0;
    const brakeTier = modTiers.brakes || 0;
    const nitroTier = modTiers.nitro || 0;

    const engineMod = engineTier > 0 ? VEHICLE_MODS.engine.tiers[engineTier - 1] : null;
    const tiresMod = tiresTier > 0 ? VEHICLE_MODS.tires.tiers[tiresTier - 1] : null;
    const suspMod = suspTier > 0 ? VEHICLE_MODS.suspension.tiers[suspTier - 1] : null;
    const brakeMod = brakeTier > 0 ? VEHICLE_MODS.brakes.tiers[brakeTier - 1] : null;
    const nitroMod = nitroTier > 0 ? VEHICLE_MODS.nitro.tiers[nitroTier - 1] : null;

    this.modTiers = { engine: engineTier, tires: tiresTier, suspension: suspTier, brakes: brakeTier, nitro: nitroTier };

    this.position = new Vector3(0, 1, 0);
    this.velocity = new Vector3();
    this.rotation = new Quaternion();
    this.forward = new Vector3(0, 0, 1);
    this.right = new Vector3(1, 0, 0);
    this.up = new Vector3(0, 1, 0);
    this.angularVelocity = new Vector3();

    this.wheelRadius = def.mass > 2200 ? 0.41 : def.mass > 1800 ? 0.38 : 0.36;
    this.wheelWidth = 0.30;

    // Suspension (per-vehicle tuning)
    this.suspensionStiffness = tuning.suspension;
    this.suspensionDamping = tuning.damping;
    this.suspensionRestLength = 0.34;
    this.maxSuspensionTravel = 0.24;
    this.antiRoll = tuning.antiRoll;
    this.weightBias = tuning.weightBias; // front weight bias (0.5 = neutral)

    // Wheel state: [FL, FR, RL, RR]
    this.wheelForce = [0, 0, 0, 0];
    this.wheelBrake = [0, 0, 0, 0];
    this.slip = [0, 0, 0, 0];
    this.suspensionCompression = [0, 0, 0, 0];
    this.wheelLoad = [0.25, 0.25, 0.25, 0.25]; // load fraction per wheel
    this.wheelRotations = [0, 0, 0, 0];

    this.handbrake = 0;
    this.steering = 0;

    // Steering varies by class
    const steerBase = def.drivetrain === '4WD' || def.class === 'SUV' || def.class === 'Truck' ? 36 : 40;
    const classSteer = presetKey === 'supercar' || presetKey === 'hypercar' ? 46 :
                       presetKey === 'suv' || presetKey === 'truck' ? 32 : steerBase;
    this.maxSteering = classSteer;
    this.steerSpeed = classSteer > 40 ? 9 : 7;

    this.gear = 1;
    this.gears = preset.ratios;
    this.engineRPM = preset.idle;
    this.maxRPM = preset.maxRPM;
    this.idleRPM = preset.idle;

    this.torque = def.torque;
    this.power = def.power;
    this.turbo = 0;
    this.maxTurbo = (presetKey === 'supercar' || presetKey === 'hypercar') ? 0.50 :
                    (presetKey === 'suv' || presetKey === 'truck') ? 0.15 : 0.30;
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

    // Brake bias front (0.6 = 60% front)
    this.brakeBiasFront = 0.60;

    // Differential: 1.0 = open, higher = more lock (LSD)
    this.diffLock = this.drivetrain === 'AWD' ? 0.30 :
                    this.drivetrain === '4WD' ? 0.40 :
                    this.styleIsMuscle() ? 0.25 : 0.15;

    // --- Apply mod bonuses to base values ---
    if (engineMod) {
      this.torque *= engineMod.torqueMult;
      this.power *= engineMod.powerMult;
    }
    if (suspMod) {
      this.suspensionStiffness *= suspMod.stiffnessMult;
      this.antiRoll *= suspMod.antiRollMult;
    }
    if (brakeMod) {
      this.brakeBiasFront = Math.min(0.75, this.brakeBiasFront * 1.05); // slightly more front bias
    }
    if (nitroMod) {
      this.maxNitro = 100 * nitroMod.nitroMult;
    }
    // Tire grip applied in setSurface via this.tireGripMult
    this.tireGripMult = tiresMod ? tiresMod.gripMult : 1.0;
    this.brakeMult = brakeMod ? brakeMod.brakeMult : 1.0;
  }

  styleIsMuscle() { return this.def.class === 'Muscle'; }

  setSurface(type) {
    this.tireFriction = (CONFIG.turf[type] || CONFIG.turf.asphalt) * this.tireGripMult;
  }

  getSpeedKmh() {
    return this.speed * 3.6;
  }

  update(dt, inputs, surface) {
    this.setSurface(surface);
    const steeringInput = Math.max(-1, Math.min(1, inputs.steer || 0));
    const throttle = Math.max(0, Math.min(1, inputs.throttle || 0));
    const brake = Math.max(0, Math.min(1, inputs.brake || 0));
    const handbrake = inputs.handbrake ? 1 : 0;

    /* ---- Steering (speed-sensitive, with rate limit) ---- */
    const speedSens = Math.max(0.30, 1 - this.speed * 0.007);
    const targetSteer = steeringInput * this.maxSteering * (Math.PI / 180) * speedSens;
    const steerDiff = targetSteer - this.steering;
    const maxStep = dt * this.steerSpeed * (Math.PI / 180);
    this.steering += Math.max(-maxStep, Math.min(maxStep, steerDiff));

    /* ---- Gear shifting ---- */
    if (inputs.gearUp && this.gear < this.gears.length - 1) {
      this.gear++;
      inputs.gearUp = false;
      // brief throttle cut on upshift
      this.engineRPM *= 0.85;
    }
    if (inputs.gearDown && this.gear > 1) {
      this.gear--;
      inputs.gearDown = false;
    }
    const gearRatio = this.gears[this.gear];
    const absGearRatio = Math.abs(gearRatio);

    /* ---- Speed & local velocity ---- */
    const speed = this.velocity.length();
    this.speed = speed;
    const kmh = speed * 3.6;
    const forwardLocal = this.velocity.clone().dot(this.forward);
    const lateralLocal = this.velocity.clone().dot(this.right);

    /* ---- Engine RPM & torque ---- */
    const wheelRPM = (forwardLocal / this.wheelRadius) * (60 / (2 * Math.PI));
    const targetRPM = Math.abs(wheelRPM) * absGearRatio * this.finalDrive;
    // Engine inertia: RPM follows target with lag
    this.engineRPM += (Math.max(this.idleRPM, targetRPM) - this.engineRPM) * Math.min(1, dt * 12);
    this.engineRPM = Math.min(this.maxRPM, Math.max(this.idleRPM, this.engineRPM));

    const rpmNorm = (this.engineRPM - this.idleRPM) / (this.maxRPM - this.idleRPM);
    // Torque curve: rises to peak at ~0.6, falls toward redline
    const torqueCurve = Math.sin(rpmNorm * Math.PI) * 0.85 + 0.35;
    const driveTorque = this.torque * torqueCurve * (1 + this.turbo);

    /* ---- Turbo ---- */
    if (throttle > 0.50) this.turbo += dt * 3.0;
    else this.turbo -= dt * 2.2;
    this.turbo = Math.max(0, Math.min(this.maxTurbo, this.turbo));

    /* ---- Nitro ---- */
    if (inputs.nitro && this.nitro > 2 && throttle > 0.55) {
      this.nitro = Math.max(0, this.nitro - dt * 45);
    } else if (this.nitro < this.maxNitro) {
      this.nitro = Math.min(this.maxNitro, this.nitro + dt * 6);
    }

    /* ---- Weight transfer (longitudinal + lateral) ---- */
    const accelG = throttle * 0.7 - brake * 1.0;
    const longTransfer = accelG * 0.15; // load shift fraction
    const latG = this.steering * speed * 0.0012;
    const latTransfer = Math.abs(latG) * 0.12;

    // Per-wheel base load (front/rear bias, left/right equal)
    const baseLoad = [
      (1 - this.weightBias) * 0.5, // FL
      (1 - this.weightBias) * 0.5, // FR
      this.weightBias * 0.5,       // RL
      this.weightBias * 0.5        // RR
    ];

    // Apply longitudinal transfer (accel → rear, brake → front)
    const longAdj = longTransfer * 0.5;
    // Apply lateral transfer (corner → outside wheels)
    const latDir = latG > 0 ? 1 : -1; // turning right → left wheels loaded

    this.wheelLoad[0] = Math.max(0.05, baseLoad[0] - longAdj - latTransfer * latDir);
    this.wheelLoad[1] = Math.max(0.05, baseLoad[1] - longAdj + latTransfer * latDir);
    this.wheelLoad[2] = Math.max(0.05, baseLoad[2] + longAdj - latTransfer * latDir);
    this.wheelLoad[3] = Math.max(0.05, baseLoad[3] + longAdj + latTransfer * latDir);

    // Normalize loads to sum to 1
    const loadSum = this.wheelLoad.reduce((a, b) => a + b, 0);
    for (let w = 0; w < 4; w++) this.wheelLoad[w] /= loadSum;

    /* ---- Drivetrain ---- */
    const isAWD = this.drivetrain === 'AWD';
    const isFWD = this.drivetrain === 'FWD';
    const isRWD = this.drivetrain === 'RWD';
    const is4WD = this.drivetrain === '4WD';

    const driveWheels = [];
    if (isAWD) driveWheels.push(0, 1, 2, 3);
    else if (isFWD) driveWheels.push(0, 1);
    else driveWheels.push(2, 3); // RWD & 4WD → rear driven

    /* ---- Compute driving force per wheel ---- */
    const rpmNormClamped = Math.max(0, Math.min(1, rpmNorm));
    const baseForce = throttle * driveTorque * absGearRatio * this.finalDrive / this.wheelRadius;
    const nitroMult = (inputs.nitro && this.nitro > 2 && throttle > 0.55) ? 1.55 : 1.0;
    const totalDriveForce = baseForce * nitroMult;

    // Distribute force to driven wheels respecting available grip (Pacejka)
    let totalApplied = 0;
    for (const w of driveWheels) {
      const grip = this.tireFriction * this.mass * 9.81 * this.wheelLoad[w] * 0.95;
      const slipRatio = this.slip[w] || 0;
      const gripMult = tireGrip(slipRatio);
      const usableGrip = grip * gripMult;
      const share = totalDriveForce / driveWheels.length;
      const actual = Math.min(Math.abs(share), usableGrip) * (share >= 0 ? 1 : -1);
      this.wheelForce[w] = actual;
      totalApplied += actual;
    }
    // Undriven wheels get zero drive force
    for (let w = 0; w < 4; w++) {
      if (!driveWheels.includes(w)) this.wheelForce[w] = 0;
    }

    /* ---- Traction control (reduce power on driven-wheel slip) ---- */
    let tcFactor = 1.0;
    if (this.tractionControl && throttle > 0.2) {
      const driveSlip = driveWheels.reduce((s, w) => s + Math.abs(this.slip[w] || 0), 0) / driveWheels.length;
      if (driveSlip > 0.25) tcFactor = 0.40;
      else if (driveSlip > 0.15) tcFactor = 0.70;
    }
    for (const w of driveWheels) this.wheelForce[w] *= tcFactor;

    /* ---- Braking ---- */
    const brakeTorque = brake * 7500 * this.brakeMult;
    const handbrakeTorque = handbrake * 11000;
    const frontBias = this.brakeBiasFront;
    const rearBias = 1 - frontBias;

    for (let w = 0; w < 4; w++) {
      const isFront = w < 2;
      let b = brakeTorque * (isFront ? frontBias : rearBias) / 2;
      if (handbrake > 0 && !isFront) b += handbrakeTorque / 2;
      // ABS: prevent lockup on high slip
      if (this.abs && brake > 0.15) {
        const slip = Math.abs(this.slip[w] || 0);
        if (slip > 0.85) b *= 0.35;
        else if (slip > 0.70) b *= 0.65;
      }
      this.wheelBrake[w] = b;
    }

    /* ---- Apply forces to velocity ---- */
    const driveDir = this.forward.clone();
    let totalForce = 0;
    for (const w of driveWheels) totalForce += this.wheelForce[w];
    if (Math.abs(totalForce) > 0.01) {
      const acc = driveDir.multiplyScalar(totalForce * dt / this.mass);
      this.velocity.add(acc);
    }

    // Braking force (opposes forward motion)
    let totalBrake = 0;
    for (let w = 0; w < 4; w++) totalBrake += this.wheelBrake[w];
    if (Math.abs(forwardLocal) > 0.05 || totalBrake > 0) {
      const brakeDir = this.forward.clone().multiplyScalar(-Math.sign(forwardLocal) * totalBrake * dt / this.mass);
      this.velocity.add(brakeDir);
    }

    /* ---- Yaw: steering + differential + handbrake ---- */
    // Steering-induced yaw
    const steerForce = this.steering * speed * 1.5;
    const drivetrainYawMult = isAWD ? 0.65 : (isFWD ? 0.82 : 1.0);
    this.angularVelocity.y += steerForce * dt * drivetrainYawMult;

    // Handbrake: locks rear wheels → induces yaw toward steer direction
    if (handbrake > 0) {
      const yawKick = handbrake * steeringInput * 0.60 * dt * (isRWD || is4WD ? 1.3 : 0.7);
      this.angularVelocity.y += yawKick;
    }

    /* ---- Stability control (yaw damping) ---- */
    if (this.stabilityControl) {
      const yaw = this.angularVelocity.y;
      const limit = speed * 0.020 * (1 + this.antiRoll * 0.20);
      if (Math.abs(yaw) > limit) {
        this.angularVelocity.y *= 0.92;
      }
      this.angularVelocity.x *= 0.88;
      this.angularVelocity.z *= 0.88;
    }

    /* ---- Integrate rotation ---- */
    const yawChange = this.angularVelocity.y * dt;
    tmpQ.setFromAxisAngle(this.up, yawChange);
    this.forward.applyQuaternion(tmpQ);
    this.right.crossVectors(this.forward, this.up).normalize();

    /* ---- Integrate velocity ---- */
    this.position.add(this.velocity.clone().multiplyScalar(dt));

    /* ---- Drag ---- */
    const aero = presetKey === 'supercar' || presetKey === 'hypercar' ? 0.00020 :
                 presetKey === 'suv' || presetKey === 'truck' ? 0.00038 : 0.00028;
    const drag = this.forward.clone().multiplyScalar(-speed * speed * aero * dt);
    this.velocity.add(drag);

    /* ---- Rolling resistance ---- */
    const roll = this.forward.clone().multiplyScalar(-forwardLocal * 0.9 * dt);
    this.velocity.add(roll);

    /* ---- Lateral friction (cornering grip) ---- */
    const cornerStiff = this.tireFriction * this.mass * 9.81 * 1.10;
    const lateralForce = this.right.clone().multiplyScalar(-lateralLocal * cornerStiff * dt * 0.0010);
    this.velocity.add(lateralForce);

    /* ---- Compute slip per wheel (for traction control / audio / visuals) ---- */
    // Slip = combination of longitudinal (drive/brake) and lateral (cornering)
    const latSlip = Math.abs(lateralLocal) / (speed + 1);
    for (let w = 0; w < 4; w++) {
      const longSlip = Math.abs(this.wheelForce[w] || 0) / (this.tireFriction * this.mass * 9.81 * this.wheelLoad[w] + 0.01);
      this.slip[w] = Math.min(1.0, Math.sqrt(longSlip * longSlip + latSlip * latSlip));
    }

    /* ---- Wheel rotations ---- */
    for (let w = 0; w < 4; w++) {
      this.wheelRotations[w] += (forwardLocal / this.wheelRadius) * dt;
    }

    /* ---- Suspension compression (visual) ---- */
    for (let w = 0; w < 4; w++) {
      const loadFactor = this.wheelLoad[w] * 4; // 0..1
      const latContrib = Math.abs(lateralLocal) * 0.006;
      const longContrib = Math.abs(accelG) * 0.30;
      const steerContrib = Math.abs(this.steering) * 0.025;
      const target = Math.min(1, loadFactor * 0.5 + latContrib + longContrib + steerContrib);
      const rate = this.suspensionDamping / 40;
      this.suspensionCompression[w] += (target - this.suspensionCompression[w]) * dt * 6 * rate;
      this.suspensionCompression[w] = Math.max(0, Math.min(1, this.suspensionCompression[w]));
    }

    return {
      speed: kmh,
      forwardSpeed: forwardLocal,
      rpm: this.engineRPM,
      gear: this.gear,
      turbo: this.turbo,
      nitro: this.nitro,
      damage: this.damage,
      slip: this.slip,
      wheelLoad: this.wheelLoad,
      suspensionCompression: this.suspensionCompression
    };
  }
}
