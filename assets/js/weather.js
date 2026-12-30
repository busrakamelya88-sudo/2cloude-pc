/* -------------------------------------------------------------------------- */
/* Weather System                                                             */
/*                                                                             */
/* Manages weather state (clear, rain, heavy rain, snow, fog, storm) and       */
/* renders particles (rain drops / snow flakes) as a single BufferGeometry.    */
/* Weather also affects lighting (fog density, sky tint) and is exposed so     */
/* the physics system can reduce grip on wet/snowy surfaces.                   */
/* -------------------------------------------------------------------------- */

import * as THREE from './three/build/three.module.js';

export const WEATHER_TYPES = ['clear', 'rain', 'heavy_rain', 'snow', 'fog', 'storm'];

const _v = new THREE.Vector3();

export class WeatherSystem {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    // State
    this.type = 'clear';
    this.intensity = 0;          // 0..1 within current type
    this.targetType = 'clear';
    this.targetIntensity = 0;
    this.transition = 0;         // 0..1 transition progress
    this.transitionSpeed = 0.02;

    // Wetness level: ramps up when raining, down when clear (persistent wet roads)
    this.wetLevel = 0;
    this.wetDryRate = 0.15;      // per second

    // Lightning (storm only)
    this.lightning = false;
    this.lightningTimer = 0;
    this.lightningInterval = 0;
    this.lightningFlash = 0;

    // Particle system (rain + snow share one geometry)
    this.particleCount = 4000;
    this.particles = null;
    this.particleMesh = null;
    this._initParticles();

    // Fog
    this.fog = scene.fog;
  }

  _initParticles() {
    const count = this.particleCount;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const types = new Float32Array(count); // 0=rain, 1=snow

    const spread = 900;
    const half = spread / 2;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spread;
      positions[i * 3 + 1] = Math.random() * 600 - 100; // -100 to 500
      positions[i * 3 + 2] = (Math.random() - 0.5) * spread;

      velocities[i * 3] = 0;
      velocities[i * 3 + 1] = -(15 + Math.random() * 25); // fall speed
      velocities[i * 3 + 2] = 0;

      types[i] = Math.random() < 0.5 ? 0 : 1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    geo.setAttribute('type', new THREE.BufferAttribute(types, 1));

    // Rain/snow material: points
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.15,
      transparent: true,
      opacity: 0,
      sizeAttenuation: true,
      depthWrite: false
    });

    const mesh = new THREE.Points(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    this.particles = geo;
    this.particleMesh = mesh;
    this._positions = positions;
    this._velocities = velocities;
    this._types = types;
    this._count = count;
  }

  /* Set target weather type; transition happens over time. */
  setWeather(type, intensity = 1) {
    if (!WEATHER_TYPES.includes(type)) type = 'clear';
    this.targetType = type;
    this.targetIntensity = Math.max(0, Math.min(1, intensity));
  }

  /* Get current weather type (after transition). */
  getType() { return this.type; }
  getIntensity() { return this.intensity; }

  /* Update weather state and particles. Call each frame with dt. */
  update(dt, cameraPosition) {
    // Transition weather type
    if (this.type !== this.targetType || this.intensity !== this.targetIntensity) {
      this.transition += dt * this.transitionSpeed;
      if (this.transition >= 1) {
        this.type = this.targetType;
        this.intensity = this.targetIntensity;
        this.transition = 0;
      } else {
        // Lerp intensity
        this.intensity = this.intensity + (this.targetIntensity - this.intensity) * this.transition;
      }
    }

    // Wetness: ramps up when raining/snowing, slowly dries when clear
    const raining = this.type === 'rain' || this.type === 'heavy_rain' || this.type === 'storm';
    const snowing = this.type === 'snow';
    const targetWet = (raining || snowing) ? this.intensity : 0;
    if (targetWet > this.wetLevel) {
      this.wetLevel += dt * this.wetDryRate * 2;
    } else {
      this.wetLevel -= dt * this.wetDryRate;
    }
    this.wetLevel = Math.max(0, Math.min(1, this.wetLevel));

    // Lightning (storm only)
    this.lightning = false;
    if (this.type === 'storm' && this.intensity > 0.4) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightning = true;
        this.lightningFlash = 0.6 + Math.random() * 0.4;
        this.lightningTimer = 3 + Math.random() * 6;
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash -= dt * 3;
      if (this.lightningFlash < 0) this.lightningFlash = 0;
    }

    // Update particle visibility & opacity based on weather
    const active = this.type === 'rain' || this.type === 'heavy_rain' || this.type === 'storm' || this.type === 'snow';
    const opacity = active ? (this.intensity * 0.5) : 0;
    this.particleMesh.material.opacity = opacity;
    this.particleMesh.visible = active && this.intensity > 0.02;

    if (this.particleMesh.visible) {
      this._updateParticles(dt, cameraPosition);
    }

    // Update scene fog based on weather
    if (this.fog) {
      let density = 0.00035;
      if (this.type === 'fog') density = 0.0009 + this.intensity * 0.001;
      else if (this.type === 'rain' || this.type === 'heavy_rain') density = 0.0005 + this.intensity * 0.0004;
      else if (this.type === 'snow') density = 0.00055 + this.intensity * 0.0005;
      else if (this.type === 'storm') density = 0.0006 + this.intensity * 0.0004;
      this.fog.density = density;
    }
  }

  _updateParticles(dt, camPos) {
    const positions = this._positions;
    const velocities = this._velocities;
    const types = this._types;
    const count = this._count;

    // Move camera-following: particles are reset when they fall below camera
    const cx = camPos.x;
    const cz = camPos.z;
    const cy = camPos.y + 400; // spawn above camera

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 1] += velocities[i * 3 + 1] * dt * 60;

      // Wind drift
      if (this.type === 'storm' || this.type === 'heavy_rain') {
        positions[i * 3] += Math.sin(Date.now() * 0.002 + i) * 0.02;
      }

      // Reset when fallen too low
      if (positions[i * 3 + 1] < cy - 700) {
        positions[i * 3 + 1] = cy + 100;
        positions[i * 3] = (Math.random() - 0.5) * 900 + cx;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 900 + cz;
      }
    }

    this.particles.attributes.position.needsUpdate = true;
  }

  /* Returns a surface friction modifier for the current weather. */
  surfaceFrictionModifier(surfaceBase) {
    let mod = 1.0;
    if (this.type === 'rain' || this.type === 'heavy_rain') mod *= 0.75;
    if (this.type === 'snow') mod *= 0.55;
    if (this.type === 'storm') mod *= 0.60;
    if (this.type === 'fog') mod *= 0.90;
    return surfaceBase * mod;
  }

  /* Returns current wetness level (0..1) — persists after rain stops. */
  getWetLevel() { return this.wetLevel; }

  /* Returns lightning flash intensity (0..1) — nonzero during a flash. */
  getLightningFlash() { return this.lightningFlash; }

  /* Is lightning currently flashing? */
  isLightning() { return this.lightning; }

  /* Returns sky/ambient color tint for current weather. */
  skyTint(baseHex) {
    let r = (baseHex >> 16) & 0xff;
    let g = (baseHex >> 8) & 0xff;
    let b = baseHex & 0xff;

    if (this.type === 'rain' || this.type === 'heavy_rain') {
      r = Math.floor(r * 0.75); g = Math.floor(g * 0.8); b = Math.floor(b * 0.85);
    } else if (this.type === 'snow') {
      r = Math.min(255, Math.floor(r * 1.1)); g = Math.min(255, Math.floor(g * 1.15)); b = Math.min(255, Math.floor(b * 1.2));
    } else if (this.type === 'storm') {
      r = Math.floor(r * 0.5); g = Math.floor(g * 0.55); b = Math.floor(b * 0.6);
    } else if (this.type === 'fog') {
      r = Math.floor(r * 0.85); g = Math.floor(g * 0.9); b = Math.floor(b * 0.95);
    }
    return (r << 16) | (g << 8) | b;
  }

  dispose() {
    if (this.particleMesh) this.scene.remove(this.particleMesh);
    if (this.particles) {
      this.particles.dispose();
    }
  }
}
