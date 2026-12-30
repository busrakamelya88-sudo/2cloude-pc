import { Vector3, Quaternion } from './three/build/three.module.js';
import { CONFIG } from './config.js';

const tmpV = new Vector3();
const tmpQ = new Quaternion();

export class VehiclePhysics {
  constructor(def) {
    this.def = def;
    this.mass = def.mass;
    this.drivetrain = def.drivetrain;
    this.position = new Vector3(0, 1, 0);
    this.velocity = new Vector3();
    this.rotation = new Quaternion();
    this.forward = new Vector3(0, 0, 1);
    this.right = new Vector3(1, 0, 0);
    this.up = new Vector3(0, 1, 0);
    this.angularVelocity = new Vector3();
    this.wheelRadius = 0.34;
    this.wheelWidth = 0.28;
    this.suspensionStiffness = 35;
    this.suspensionDamping = 4.5;
    this.suspensionRestLength = 0.32;
    this.maxSuspensionTravel = 0.22;
    this.wheelForce = 0;
    this.brakeForce = 0;
    this.handbrake = 0;
    this.steering = 0;
    this.maxSteering = def.drivetrain === '4WD' || def.class === 'SUV' || def.class === 'Truck' ? 38 : 42;
    this.gear = 1;
    this.gears = [-4, 0, 10, 15, 21, 27, 33];
    this.engineRPM = 800;
    this.maxRPM = 7000;
    this.idleRPM = 800;
    this.torque = def.torque;
    this.power = def.power;
    this.turbo = 0;
    this.maxTurbo = def.drivetrain === 'AWD' ? 0.35 : 0.25;
    this.nitro = 0;
    this.maxNitro = 100;
    this.speed = 0;
    this.gearRatios = [-3.5, 1, 2.6, 1.8, 1.3, 1.0, 0.8];
    this.finalDrive = 3.42;
    this.tireFriction = CONFIG.turf.asphalt;
    this.abs = true;
    this.tractionControl = true;
    this.stabilityControl = true;
    this.damage = 0;
    this.maxDamage = 100;
    this.wheelRotations = [0, 0, 0, 0];
    this.suspensionCompression = [0, 0, 0, 0];
    this.slip = [0, 0, 0, 0];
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

    // Steering
    const targetSteer = steeringInput * this.maxSteering * (Math.PI / 180);
    this.steering += (targetSteer - this.steering) * Math.min(1, dt * 6);

    // Gears
    if (inputs.gearUp && this.gear < this.gears.length - 1) {
      this.gear++;
      inputs.gearUp = false;
    }
    if (inputs.gearDown && this.gear > 1) {
      this.gear--;
      inputs.gearDown = false;
    }
    const gearRatio = this.gears[this.gear];

    // Speed
    const speed = this.velocity.length();
    this.speed = speed;
    const kmh = speed * 3.6;
    const forwardLocal = this.velocity.clone().dot(this.forward);

    // Engine RPM
    const wheelRPM = (forwardLocal / this.wheelRadius) * (60 / (2 * Math.PI));
    const targetRPM = Math.abs(wheelRPM) * gearRatio * this.finalDrive;
    this.engineRPM += (Math.max(this.idleRPM, targetRPM) - this.engineRPM) * Math.min(1, dt * 12);
    this.engineRPM = Math.min(this.maxRPM, Math.max(this.idleRPM, this.engineRPM));

    // Turbo
    if (throttle > 0.5) this.turbo += dt * 2;
    else this.turbo -= dt * 1.5;
    this.turbo = Math.max(0, Math.min(this.maxTurbo, this.turbo));

    // Driving force
    const rpmNorm = (this.engineRPM - this.idleRPM) / (this.maxRPM - this.idleRPM);
    const torqueCurve = Math.sin(rpmNorm * Math.PI) * 0.9 + 0.3;
    const driveTorque = this.torque * torqueCurve * (1 + this.turbo);
    let force = throttle * driveTorque * gearRatio * this.finalDrive / this.wheelRadius;

    // Nitro
    if (inputs.nitro && this.nitro > 0 && throttle > 0.5) {
      force *= 1.5;
      this.nitro = Math.max(0, this.nitro - dt * 30);
    } else if (this.nitro < this.maxNitro) {
      this.nitro = Math.min(this.maxNitro, this.nitro + dt * 6);
    }

    // Drivetrain bias
    const isAWD = this.drivetrain === 'AWD';
    const isFWD = this.drivetrain === 'FWD';
    const isRWD = this.drivetrain === 'RWD' || this.drivetrain === '4WD';

    // Brake
    let braking = brake * 6000;
    if (handbrake > 0) braking += handbrake * 9000;
    if ((forwardLocal < 0 && throttle > 0) || (forwardLocal > 0 && brake > 0)) braking *= 1.2;

    // Apply forces at wheels (simplified 4-wheel)
    const driveWheels = [];
    if (isAWD) driveWheels.push(0,1,2,3);
    else if (isFWD) driveWheels.push(0,1);
    else driveWheels.push(2,3);

    const forcePerWheel = force / driveWheels.length;
    const brakePerWheel = braking / 4;

    // Suspension & weight transfer (simplified)
    const weightTransfer = forwardLocal * 0.0005;

    for (const w of driveWheels) {
      const slip = this.slip[w] || 0;
      const tractionLimit = this.tireFriction * this.mass * 9.81 * 0.3 * (1 - Math.abs(slip) * 0.5);
      const actualForce = Math.min(Math.abs(forcePerWheel), tractionLimit) * (forcePerWheel >= 0 ? 1 : -1);
      // Apply force along forward
      const f = this.forward.clone().multiplyScalar(actualForce);
      this.velocity.add(f.multiplyScalar(dt / this.mass));
    }

    // Apply braking
    const brakeForce = this.forward.clone().multiplyScalar(-Math.sign(forwardLocal) * Math.min(Math.abs(forwardLocal), braking) * dt / this.mass);
    if (Math.abs(forwardLocal) > 0.1 || brake > 0) this.velocity.add(brakeForce);

    // Handbrake affects rear wheels -> yaw
    if (handbrake > 0) {
      const yawBrake = this.forward.clone().multiplyScalar(-handbrake * 3000 * dt / this.mass);
      this.velocity.add(yawBrake);
      this.angularVelocity.y += handbrake * steeringInput * 0.5 * dt;
    }

    // Steering / yaw
    const steerForce = this.steering * speed * 1.5;
    this.angularVelocity.y += steerForce * dt * (isAWD ? 0.7 : 1.0);

    // Stability control
    if (this.stabilityControl) {
      const yaw = this.angularVelocity.y;
      if (Math.abs(yaw) > speed * 0.02) {
        this.angularVelocity.y *= 0.96;
      }
    }

    // Integrate rotation
    const yawChange = this.angularVelocity.y * dt;
    tmpQ.setFromAxisAngle(this.up, yawChange);
    this.forward.applyQuaternion(tmpQ);
    this.right.crossVectors(this.forward, this.up).normalize();

    // Integrate velocity
    this.position.add(this.velocity.clone().multiplyScalar(dt));

    // Drag
    const drag = this.forward.clone().multiplyScalar(-speed * speed * 0.0003 * dt);
    this.velocity.add(drag);

    // Lateral friction (grip)
    const lateralVel = this.velocity.clone().dot(this.right);
    const lateralForce = this.right.clone().multiplyScalar(-lateralVel * this.mass * this.tireFriction * dt * 1.2);
    this.velocity.add(lateralForce);

    // Wheel rotations
    for (let w = 0; w < 4; w++) {
      this.wheelRotations[w] += (forwardLocal / this.wheelRadius) * dt;
    }

    // Suspension compression (visual)
    for (let w = 0; w < 4; w++) {
      const target = Math.abs(lateralVel) * 0.01 + Math.abs(weightTransfer);
      this.suspensionCompression[w] += (target - this.suspensionCompression[w]) * dt * 6;
    }

    // Slip
    for (let w = 0; w < 4; w++) {
      this.slip[w] = Math.min(1, Math.abs(lateralVel) / (speed + 1));
    }

    // Damage (simple)
    return { speed: kmh, rpm: this.engineRPM, gear: this.gear, turbo: this.turbo, nitro: this.nitro, damage: this.damage };
  }
}
