export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.listener = null;
    this.initialized = false;
    this.muted = false;
    this.engineSounds = new Map();
    this.ambience = null;
    this.envGain = null;
    this.carGain = null;
    this.tireNoise = null;
    this.tireNoiseGain = null;
  }

  async init() {
    if (this.initialized) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();
    await this.ctx.resume();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.7;
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -24;
    this.compressor.knee.value = 30;
    this.compressor.ratio.value = 12;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.25;
    this.envGain = this.ctx.createGain();
    this.envGain.gain.value = 0.35;
    this.carGain = this.ctx.createGain();
    this.carGain.gain.value = 0.9;
    this.master.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);
    this.envGain.connect(this.compressor);
    this.carGain.connect(this.compressor);
    this.listener = this.ctx.listener;
    this.initialized = true;
    this.startAmbience();
    this.startTireNoise();
  }

  setListener(position, forward, up) {
    if (!this.listener || this.muted) return;
    const l = this.listener;
    l.positionX.setValueAtTime(position.x, this.ctx.currentTime);
    l.positionY.setValueAtTime(position.y, this.ctx.currentTime);
    l.positionZ.setValueAtTime(position.z, this.ctx.currentTime);
    l.forwardX.setValueAtTime(forward.x, this.ctx.currentTime);
    l.forwardY.setValueAtTime(forward.y, this.ctx.currentTime);
    l.forwardZ.setValueAtTime(forward.z, this.ctx.currentTime);
    l.upX.setValueAtTime(up.x, this.ctx.currentTime);
    l.upY.setValueAtTime(up.y, this.ctx.currentTime);
    l.upZ.setValueAtTime(up.z, this.ctx.currentTime);
  }

  /* ------------------------------------------------------------------ */
  /* Engine synthesis — per-class profiles with harmonics               */
  /* ------------------------------------------------------------------ */

  createEngine(id, def) {
    if (!this.initialized) return null;
    const ctx = this.ctx;
    const car = { id, playing: false };

    // Engine profile by class
    const cls = def.class || 'Sports Coupe';
    const profile = ENGINE_PROFILES[cls] || ENGINE_PROFILES['Sports Coupe'];

    // Base idle RPM from def if available
    const idleRPM = def.idleRPM || profile.idleRPM;
    const redlineRPM = def.redlineRPM || profile.redlineRPM;

    // Fundamental frequency = (RPM / 60) * (cylinders / 2) for 4-stroke
    // Each cylinder fires every 2 revolutions
    const fireRatePerRPM = profile.cylinders / 120; // Hz per RPM

    // Oscillators: fundamental + harmonics
    car.osc1 = ctx.createOscillator(); car.osc1.type = 'sawtooth';
    car.osc2 = ctx.createOscillator(); car.osc2.type = 'square';
    car.osc3 = ctx.createOscillator(); car.osc3.type = 'triangle';
    car.osc4 = ctx.createOscillator(); car.osc4.type = 'sine';
    // Detune for richness / roughness
    car.osc1.detune.value = 0;
    car.osc2.detune.value = profile.detune2;
    car.osc3.detune.value = profile.detune3;
    car.osc4.detune.value = 0;
    // Gains (harmonic weighting)
    car.gain1 = ctx.createGain(); car.gain1.gain.value = profile.gain1;
    car.gain2 = ctx.createGain(); car.gain2.gain.value = profile.gain2;
    car.gain3 = ctx.createGain(); car.gain3.gain.value = profile.gain3;
    car.gain4 = ctx.createGain(); car.gain4.gain.value = profile.gain4;
    car.master = ctx.createGain(); car.master.gain.value = 0;
    // Lowpass for muffled idle, opens at high RPM
    car.filter = ctx.createBiquadFilter();
    car.filter.type = 'lowpass';
    car.filter.frequency.value = profile.filterIdle;
    car.filter.Q.value = 1.2;
    // Turbo whistle
    car.turbo = ctx.createOscillator(); car.turbo.type = 'sine';
    car.turbo.frequency.value = 2200;
    car.turboGain = ctx.createGain(); car.turboGain.gain.value = 0;
    // Intake whine (higher frequency)
    car.intake = ctx.createOscillator(); car.intake.type = 'sine';
    car.intake.frequency.value = 800;
    car.intakeGain = ctx.createGain(); car.intakeGain.gain.value = 0;
    // Connect
    car.osc1.connect(car.gain1); car.osc2.connect(car.gain2);
    car.osc3.connect(car.gain3); car.osc4.connect(car.gain4);
    car.gain1.connect(car.master); car.gain2.connect(car.master);
    car.gain3.connect(car.master); car.gain4.connect(car.master);
    car.master.connect(car.filter); car.filter.connect(car.carGainNode || this.carGain);
    car.turbo.connect(car.turboGain); car.turboGain.connect(this.carGain);
    car.intake.connect(car.intakeGain); car.intakeGain.connect(this.carGain);
    car.carGainNode = this.carGain;
    car.osc1.start(); car.osc2.start(); car.osc3.start(); car.osc4.start();
    car.turbo.start(); car.intake.start();
    // Store profile data for update
    car.profile = profile;
    car.idleRPM = idleRPM;
    car.redlineRPM = redlineRPM;
    car.fireRatePerRPM = fireRatePerRPM;
    this.engineSounds.set(id, car);
    return car;
  }

  updateEngine(car, rpm, load, gear, turbo, speed) {
    if (!car || this.muted) return;
    const { profile, idleRPM, redlineRPM, fireRatePerRPM } = car;
    const rpmNorm = Math.max(0, Math.min(1, (rpm - idleRPM) / (redlineRPM - idleRPM)));
    // Fundamental: crankshaft * cylinders/2 (4-stroke fire events)
    const baseFreq = idleRPM * fireRatePerRPM + rpmNorm * ((redlineRPM - idleRPM) * fireRatePerRPM);
    // Harmonics at 2x, 3x, 4x
    car.osc1.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.04);
    car.osc2.frequency.setTargetAtTime(baseFreq * 1.5, this.ctx.currentTime, 0.04);
    car.osc3.frequency.setTargetAtTime(baseFreq * 2, this.ctx.currentTime, 0.04);
    car.osc4.frequency.setTargetAtTime(baseFreq * 3, this.ctx.currentTime, 0.04);
    // Gain scales with load and RPM
    const gain = Math.min(1, profile.idleGain + rpmNorm * profile.loadGain + load * 0.35);
    car.master.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.08);
    // Filter opens at high RPM
    car.filter.frequency.setTargetAtTime(profile.filterIdle + rpmNorm * (profile.filterOpen - profile.filterIdle), this.ctx.currentTime, 0.1);
    // Turbo whistle
    const tg = Math.min(1, Math.max(0, turbo)) * profile.turboGain;
    car.turboGain.gain.setTargetAtTime(tg, this.ctx.currentTime, 0.1);
    car.turbo.frequency.setTargetAtTime(2200 + rpmNorm * 2600, this.ctx.currentTime, 0.1);
    // Intake whine
    const ig = Math.min(1, Math.max(0, load)) * profile.intakeGain;
    car.intakeGain.gain.setTargetAtTime(ig, this.ctx.currentTime, 0.1);
    car.intake.frequency.setTargetAtTime(800 + rpmNorm * 1200, this.ctx.currentTime, 0.1);
  }

  /* ------------------------------------------------------------------ */
  /* Tire / road noise                                                  */
  /* ------------------------------------------------------------------ */

  startTireNoise() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Band-limited-ish noise via cumulative sum (pink-ish)
      data[i] = (Math.random() * 2 - 1) * 0.5 + (i > 0 ? data[i - 1] * 0.5 : 0);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    noise.connect(g); g.connect(this.carGain);
    noise.start();
    this.tireNoise = noise;
    this.tireNoiseGain = g;
  }

  updateTireNoise(speed, slip, surface) {
    if (!this.tireNoise || this.muted) return;
    const spdNorm = Math.min(1, speed / 150);
    // Base road roar scales with speed
    const base = 0.015 + spdNorm * 0.05;
    // Slip adds screech
    const screech = Math.max(0, slip - 0.2) * 0.08;
    const surfaceMult = surface === 'wetAsphalt' ? 1.2 : surface === 'snow' ? 0.5 : surface === 'sand' ? 1.1 : 1.0;
    this.tireNoiseGain.gain.setTargetAtTime((base + screech) * surfaceMult, this.ctx.currentTime, 0.1);
  }

  /* ------------------------------------------------------------------ */

  playSqueal(amount) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1800 + Math.random() * 600, this.ctx.currentTime);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06 * amount, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(); osc.stop(this.ctx.currentTime + 0.25);
  }

  playCollision(impact) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80 + impact * 40, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12 * Math.min(1, impact / 40), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(); osc.stop(t + 0.4);
    // noise burst
    const bufferSize = this.ctx.sampleRate * 0.2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.08 * Math.min(1, impact / 40), t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    noise.connect(ng); ng.connect(this.ctx.destination);
    noise.start(t);
  }

  /* Mechanical gear-shift clunk. Called on gear up/down. */
  playGearShift() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120 + Math.random() * 80, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(); osc.stop(t + 0.12);
    // secondary click
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(400, t);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.05, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc2.connect(g2); g2.connect(this.ctx.destination);
    osc2.start(); osc2.stop(t + 0.08);
  }

  /* Exhaust backfire/pop on deceleration or gear shift. */
  playExhaustPop() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150 + Math.random() * 100, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(); osc.stop(t + 0.15);
    const bufferSize = this.ctx.sampleRate * 0.08;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.06, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    noise.connect(ng); ng.connect(this.ctx.destination);
    noise.start(t);
  }

  /* Nitro whoosh / boost surge. */
  playNitro() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400, t);
    osc.frequency.exponentialRampToValueAtTime(2200, t + 0.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.04, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(); osc.stop(t + 0.9);
    // noise whoosh
    const bufferSize = this.ctx.sampleRate * 0.9;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.05, t);
    ng.gain.linearRampToValueAtTime(0.15, t + 0.6);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    noise.connect(ng); ng.connect(this.ctx.destination);
    noise.start(t);
  }

  startAmbience() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const wind = ctx.createOscillator();
    wind.type = 'sine';
    wind.frequency.value = 0.15;
    const wg = ctx.createGain();
    wg.gain.value = 0.05;
    wind.connect(wg); wg.connect(this.envGain);
    wind.start();
    this.ambience = { wind, wg };
  }

  setAmbience(speed, weather) {
    if (!this.ambience || this.muted) return;
    const spdNorm = Math.min(1, speed / 120);
    this.ambience.wg.gain.setTargetAtTime(0.04 + spdNorm * 0.08, this.ctx.currentTime, 0.2);
    const weatherGain = weather === 'rain' || weather === 'storm' ? 0.12 : 0.05;
    this.envGain.gain.setTargetAtTime(weatherGain, this.ctx.currentTime, 0.5);
  }

  setMaster(volume) {
    if (!this.master) return;
    this.master.gain.value = volume;
  }

  mute(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.7;
  }
}

/* ------------------------------------------------------------------ */
/* Per-class engine profiles                                          */
/* ------------------------------------------------------------------ */
const ENGINE_PROFILES = {
  'Sports Coupe':   { cylinders: 4,  idleRPM: 800,  redlineRPM: 7000, detune2: 7,  detune3: -12, gain1: 0.18, gain2: 0.12, gain3: 0.08, gain4: 0.05, filterIdle: 900,  filterOpen: 4200, idleGain: 0.25, loadGain: 0.9,  turboGain: 0.15, intakeGain: 0.10 },
  'Grand Tourer':   { cylinders: 6,  idleRPM: 750,  redlineRPM: 6800, detune2: 5,  detune3: -8,  gain1: 0.20, gain2: 0.14, gain3: 0.09, gain4: 0.06, filterIdle: 1000, filterOpen: 4500, idleGain: 0.28, loadGain: 0.92, turboGain: 0.12, intakeGain: 0.08 },
  'Performance Wagon': { cylinders: 4, idleRPM: 800, redlineRPM: 6500, detune2: 8, detune3: -10, gain1: 0.17, gain2: 0.11, gain3: 0.07, gain4: 0.04, filterIdle: 850,  filterOpen: 4000, idleGain: 0.25, loadGain: 0.88, turboGain: 0.18, intakeGain: 0.12 },
  'Super Sedan':    { cylinders: 6,  idleRPM: 700,  redlineRPM: 6600, detune2: 6,  detune3: -9,  gain1: 0.19, gain2: 0.13, gain3: 0.08, gain4: 0.05, filterIdle: 950,  filterOpen: 4300, idleGain: 0.27, loadGain: 0.90, turboGain: 0.14, intakeGain: 0.09 },
  'Performance Sedan': { cylinders: 4, idleRPM: 800, redlineRPM: 6800, detune2: 7, detune3: -11, gain1: 0.18, gain2: 0.12, gain3: 0.08, gain4: 0.05, filterIdle: 900,  filterOpen: 4200, idleGain: 0.26, loadGain: 0.89, turboGain: 0.16, intakeGain: 0.10 },
  'Electric Sedan': { cylinders: 1,  idleRPM: 0,    redlineRPM: 12000, detune2: 0, detune3: 0,   gain1: 0.10, gain2: 0.05, gain3: 0.03, gain4: 0.02, filterIdle: 600,  filterOpen: 3500, idleGain: 0.15, loadGain: 0.70, turboGain: 0.05, intakeGain: 0.03 },
  'Sports Sedan':   { cylinders: 4,  idleRPM: 800,  redlineRPM: 6900, detune2: 6,  detune3: -10, gain1: 0.18, gain2: 0.12, gain3: 0.08, gain4: 0.05, filterIdle: 900,  filterOpen: 4200, idleGain: 0.26, loadGain: 0.89, turboGain: 0.16, intakeGain: 0.10 },
  'Supercar':       { cylinders: 8,  idleRPM: 900,  redlineRPM: 8200, detune2: 3,  detune3: -6,  gain1: 0.22, gain2: 0.16, gain3: 0.10, gain4: 0.07, filterIdle: 1100, filterOpen: 5000, idleGain: 0.30, loadGain: 0.95, turboGain: 0.18, intakeGain: 0.12 },
  'Hypercar':       { cylinders: 12, idleRPM: 1000, redlineRPM: 8800, detune2: 2,  detune3: -4,  gain1: 0.24, gain2: 0.18, gain3: 0.11, gain4: 0.08, filterIdle: 1200, filterOpen: 5500, idleGain: 0.32, loadGain: 0.98, turboGain: 0.20, intakeGain: 0.14 },
  'SUV':            { cylinders: 4,  idleRPM: 700,  redlineRPM: 5800, detune2: 9,  detune3: -14, gain1: 0.16, gain2: 0.10, gain3: 0.06, gain4: 0.03, filterIdle: 800,  filterOpen: 3500, idleGain: 0.22, loadGain: 0.85, turboGain: 0.10, intakeGain: 0.08 },
  'Truck':          { cylinders: 8,  idleRPM: 650,  redlineRPM: 5200, detune2: 10, detune3: -15, gain1: 0.20, gain2: 0.15, gain3: 0.09, gain4: 0.05, filterIdle: 700,  filterOpen: 3200, idleGain: 0.24, loadGain: 0.82, turboGain: 0.12, intakeGain: 0.06 },
  'Muscle':         { cylinders: 8,  idleRPM: 750,  redlineRPM: 6200, detune2: 4,  detune3: -7,  gain1: 0.22, gain2: 0.17, gain3: 0.10, gain4: 0.06, filterIdle: 1000, filterOpen: 4800, idleGain: 0.30, loadGain: 0.94, turboGain: 0.20, intakeGain: 0.10 },
  'Wagon':          { cylinders: 4,  idleRPM: 800,  redlineRPM: 6200, detune2: 8, detune3: -11, gain1: 0.17, gain2: 0.11, gain3: 0.07, gain4: 0.04, filterIdle: 850,  filterOpen: 3900, idleGain: 0.25, loadGain: 0.87, turboGain: 0.15, intakeGain: 0.10 },
};

export const audio = new AudioEngine();