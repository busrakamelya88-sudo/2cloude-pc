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

  createEngine(id, def) {
    if (!this.initialized) return null;
    const ctx = this.ctx;
    const car = { id, playing: false };
    // Oscillators for engine tone
    car.osc1 = ctx.createOscillator();
    car.osc1.type = 'sawtooth';
    car.osc2 = ctx.createOscillator();
    car.osc2.type = 'square';
    car.osc3 = ctx.createOscillator();
    car.osc3.type = 'triangle';
    // Detune for richness
    car.osc1.detune.value = 0;
    car.osc2.detune.value = 7;
    car.osc3.detune.value = -12;
    // Gains
    car.gain1 = ctx.createGain(); car.gain1.gain.value = 0.18;
    car.gain2 = ctx.createGain(); car.gain2.gain.value = 0.12;
    car.gain3 = ctx.createGain(); car.gain3.gain.value = 0.08;
    car.master = ctx.createGain(); car.master.gain.value = 0;
    // Lowpass for muffled idle
    car.filter = ctx.createBiquadFilter();
    car.filter.type = 'lowpass';
    car.filter.frequency.value = 900;
    car.filter.Q.value = 1;
    // Turbo whistle
    car.turbo = ctx.createOscillator();
    car.turbo.type = 'sine';
    car.turbo.frequency.value = 2200;
    car.turboGain = ctx.createGain(); car.turboGain.gain.value = 0;
    // Connect
    car.osc1.connect(car.gain1); car.osc2.connect(car.gain2); car.osc3.connect(car.gain3);
    car.gain1.connect(car.master); car.gain2.connect(car.master); car.gain3.connect(car.master);
    car.master.connect(car.filter); car.filter.connect(car.carGainNode || this.carGain);
    car.turbo.connect(car.turboGain); car.turboGain.connect(this.carGain);
    car.carGainNode = this.carGain;
    car.osc1.start(); car.osc2.start(); car.osc3.start(); car.turbo.start();
    this.engineSounds.set(id, car);
    return car;
  }

  updateEngine(car, rpm, load, gear, turbo, speed) {
    if (!car || this.muted) return;
    const idle = 800, redline = 7000;
    const rpmNorm = Math.max(0, Math.min(1, (rpm - idle) / (redline - idle)));
    // Base pitch scales with RPM (roughly octave per doubling)
    const baseFreq = 60 + rpmNorm * 360;
    car.osc1.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.05);
    car.osc2.frequency.setTargetAtTime(baseFreq * 1.5, this.ctx.currentTime, 0.05);
    car.osc3.frequency.setTargetAtTime(baseFreq * 2, this.ctx.currentTime, 0.05);
    // Gain scales with load and RPM
    const gain = Math.min(1, 0.25 + rpmNorm * 0.9 + load * 0.4);
    car.master.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.08);
    // Filter opens at high RPM
    car.filter.frequency.setTargetAtTime(900 + rpmNorm * 3200, this.ctx.currentTime, 0.1);
    // Turbo whistle
    const tg = Math.min(1, Math.max(0, turbo)) * 0.15;
    car.turboGain.gain.setTargetAtTime(tg, this.ctx.currentTime, 0.1);
    car.turbo.frequency.setTargetAtTime(2200 + rpmNorm * 2600, this.ctx.currentTime, 0.1);
  }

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

export const audio = new AudioEngine();
