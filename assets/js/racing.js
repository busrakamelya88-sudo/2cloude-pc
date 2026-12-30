/* -------------------------------------------------------------------------- */
/* Racing / Events System                                                     */
/*                                                                             */
/* Adds checkpoints, lap counting, race state, rewards and progression.        */
/* Weakest category (Gameplay, 3/10) — brought up to a playable minimum.      */
/* -------------------------------------------------------------------------- */

import { Vector3 } from './three/build/three.module.js';

export const RACE_EVENTS = [
  {
    id: 'city_sprint',
    name: 'City Sprint',
    region: 'city',
    laps: 1,
    reward: 2500,
    checkpoints: [
      { x: -700, z: -700 }, { x: -200, z: -900 }, { x: 400, z: -600 },
      { x: 700, z: -200 }, { x: 400, z: 200 }, { x: -200, z: 500 },
      { x: -700, z: 200 }, { x: -900, z: -400 }
    ]
  },
  {
    id: 'coastal_cruise',
    name: 'Coastal Cruise',
    region: 'coast',
    laps: 2,
    reward: 4000,
    checkpoints: [
      { x: 900, z: -500 }, { x: 1100, z: -100 }, { x: 900, z: 300 },
      { x: 600, z: 500 }, { x: 300, z: 400 }, { x: 500, z: 0 }
    ]
  },
  {
    id: 'desert_dash',
    name: 'Desert Dash',
    region: 'desert',
    laps: 2,
    reward: 3500,
    checkpoints: [
      { x: 300, z: 900 }, { x: 700, z: 900 }, { x: 900, z: 600 },
      { x: 800, z: 200 }, { x: 500, z: 100 }, { x: 200, z: 300 }
    ]
  },
  {
    id: 'forest_loop',
    name: 'Forest Loop',
    region: 'forest',
    laps: 3,
    reward: 3000,
    checkpoints: [
      { x: -900, z: 900 }, { x: -600, z: 1100 }, { x: -400, z: 800 },
      { x: -600, z: 600 }, { x: -900, z: 700 }, { x: -1100, z: 900 }
    ]
  },
  {
    id: 'mountain_climb',
    name: 'Mountain Climb',
    region: 'mountain',
    laps: 1,
    reward: 5000,
    checkpoints: [
      { x: 0, z: -1300 }, { x: 300, z: -1400 }, { x: 500, z: -1100 },
      { x: 300, z: -800 }, { x: 0, z: -900 }, { x: -300, z: -1100 }
    ]
  },
  {
    id: 'snow_slam',
    name: 'Snow Slam',
    region: 'snow',
    laps: 2,
    reward: 4500,
    checkpoints: [
      { x: 1300, z: 300 }, { x: 1500, z: 600 }, { x: 1300, z: 900 },
      { x: 1000, z: 800 }, { x: 1100, z: 400 }, { x: 1300, z: 200 }
    ]
  },
  {
    id: 'circuit_classic',
    name: 'Circuit Classic',
    region: 'racing',
    laps: 3,
    reward: 6000,
    checkpoints: [
      { x: 400, z: 100 }, { x: 100, z: 400 }, { x: -400, z: 300 },
      { x: -500, z: -100 }, { x: -200, z: -500 }, { x: 300, z: -400 }
    ]
  }
];

const CHECKPOINT_RADIUS = 28;

export class Racing {
  constructor() {
    this.events = RACE_EVENTS;
    this.activeRace = null;
    this.currentCheckpointIndex = 0;
    this.currentLap = 1;
    this.checkpointsPassed = 0;
    this.raceStartTime = 0;
    this.raceFinished = false;
    this.position = 1;
    this.totalLaps = 1;
    this.onFinish = null;
    this.onCheckpoint = null;
    this.onLap = null;
  }

  /* Start a race event by id. Returns the event def or null. */
  startRace(eventId) {
    const ev = this.events.find(e => e.id === eventId);
    if (!ev) return null;
    this.activeRace = ev;
    this.totalLaps = ev.laps;
    this.currentLap = 1;
    this.currentCheckpointIndex = 0;
    this.checkpointsPassed = 0;
    this.raceFinished = false;
    this.position = 1;
    this.raceStartTime = performance.now();
    return ev;
  }

  /* Get the current target checkpoint. */
  getCurrentCheckpoint() {
    if (!this.activeRace) return null;
    return this.activeRace.checkpoints[this.currentCheckpointIndex];
  }

  /* Get progress: checkpoints passed this lap / total checkpoints. */
  getProgress() {
    if (!this.activeRace) return 0;
    const total = this.activeRace.checkpoints.length;
    const done = (this.currentLap - 1) * total + this.checkpointsPassed;
    const all = this.totalLaps * total;
    return Math.min(1, done / all);
  }

  /* Get time elapsed in seconds. */
  getElapsed() {
    if (!this.raceStartTime) return 0;
    return (performance.now() - this.raceStartTime) / 1000;
  }

  /* Register a checkpoint pass. Call from main loop when car near checkpoint. */
  passCheckpoint(cp) {
    if (!this.activeRace || this.raceFinished) return false;
    const target = this.getCurrentCheckpoint();
    if (!target) return false;
    const dx = cp.x - target.x;
    const dz = cp.z - target.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > CHECKPOINT_RADIUS) return false;

    this.checkpointsPassed++;
    this.currentCheckpointIndex++;

    const total = this.activeRace.checkpoints.length;
    if (this.currentCheckpointIndex >= total) {
      // Lap complete
      this.currentCheckpointIndex = 0;
      this.currentLap++;
      if (this.onLap) this.onLap(this.currentLap, this.totalLaps);
      if (this.currentLap > this.totalLaps) {
        this.finishRace();
      }
    }
    if (this.onCheckpoint) this.onCheckpoint(this.currentCheckpointIndex, total);
    return true;
  }

  finishRace() {
    this.raceFinished = true;
    const reward = this.activeRace ? this.activeRace.reward : 0;
    if (this.onFinish) this.onFinish(reward, this.getElapsed(), this.position);
    return reward;
  }

  isRacing() { return !!this.activeRace && !this.raceFinished; }
  getReward() { return this.activeRace ? this.activeRace.reward : 0; }

  /* List events for the UI. */
  getEvents() { return this.events; }
}

export const racing = new Racing();
