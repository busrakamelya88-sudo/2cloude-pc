import * as THREE from './three/build/three.module.js';
import { EffectComposer } from './three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './three/addons/postprocessing/UnrealBloomPass.js';
import { CONFIG, VEHICLES, DEFAULT_VEHICLE_ID, STARTING_CREDITS } from './config.js';
import { audio } from './audio.js';
import { VehiclePhysics } from './physics.js';
import { World } from './world.js';
import { WeatherSystem } from './weather.js';
import { Vehicle } from './vehicle.js';
import { CameraSystem } from './camera.js';
import { ui } from './ui.js';
import { save } from './save.js';
import { REGIONS } from './regions.js';
import { racing } from './racing.js';

let renderer, scene, camera, composer, bloomPass;
let clock, delta = 0;
let world, weatherSys, playerPhys, playerVisual, cameraSys;
let headlightL, headlightR;
let checkpointMeshes = [];
let isRacing = false;
let lastGear = 1;
let lastThrottle = 0;
let lastRpm = 0;
let input = { throttle: 0, brake: 0, steer: 0, handbrake: false, gearUp: false, gearDown: false, nitro: false };
let gameState = 'menu';
let lastTime = 0;
let accumulated = 0;
let surface = 'asphalt';
let timeOfDay = 0.45;
let dirLight, ambientLight, hemiLight, fillLight;

function initThree() {
  const container = document.getElementById('game-container');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111a22);
  scene.fog = new THREE.FogExp2(0x111a22, 0.00035);

  camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.3, 2000);
  camera.position.set(0, 3, -8);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  // Lights
  ambientLight = new THREE.AmbientLight(0x404055, 0.4);
  scene.add(ambientLight);
  dirLight = new THREE.DirectionalLight(0xffffff, 1.6);
  dirLight.position.set(200, 300, 100);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 50;
  dirLight.shadow.camera.far = 1500;
  dirLight.shadow.camera.left = -800;
  dirLight.shadow.camera.right = 800;
  dirLight.shadow.camera.top = 800;
  dirLight.shadow.camera.bottom = -800;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.02;
  scene.add(dirLight);
  // Fill light from opposite side for softer shadows
  fillLight = new THREE.DirectionalLight(0x4a5a7a, 0.35);
  fillLight.position.set(-200, 150, -100);
  fillLight.castShadow = false;
  scene.add(fillLight);
  hemiLight = new THREE.HemisphereLight(0x88aadd, 0x222244, 0.5);
  scene.add(hemiLight);

  // Composer + bloom
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.85, 0.45, 0.9);
  composer.addPass(bloomPass);

  window.addEventListener('resize', onResize);
}

function onResize() {
  const container = document.getElementById('game-container');
  const w = container.clientWidth, h = container.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
}

function spawnPlayer() {
  const def = VEHICLES.find(v => v.id === save.get('selected')) || VEHICLES.find(v => v.id === DEFAULT_VEHICLE_ID);
  const phys = new VehiclePhysics(def, save.getModTiersFor(def.id));
  const visual = new Vehicle(def);
  // Spawn near origin on road
  phys.position.set(0, 1.2, 0);
  visual.setPosition(0, 1.2, 0);
  scene.add(visual.group);
  playerPhys = phys;
  playerVisual = visual;
  cameraSys = new CameraSystem(camera, renderer.domElement);

  // Weather system
  weatherSys = new WeatherSystem(scene, camera);

  // Headlights (spot lights attached to car)
  headlightL = new THREE.SpotLight(0xffeeb2, 3);
  headlightL.position.set(0, 1.1, 0);
  headlightL.target.position.set(0, 0, -1);
  headlightL.angle = Math.PI / 6;
  headlightL.penumbra = 0.4;
  headlightR = new THREE.SpotLight(0xffeeb2, 3);
  headlightR.position.set(0, 1.1, 0);
  headlightR.target.position.set(0, 0, -1);
  headlightR.angle = Math.PI / 6;
  headlightR.penumbra = 0.4;
  for (const hl of [headlightL, headlightR]) {
    hl.decay = 2; hl.distance = 120; hl.castShadow = true;
    hl.shadow.mapSize.width = 512; hl.shadow.mapSize.height = 512;
    scene.add(hl); scene.add(hl.target);
  }
  ui.setCredits(save.get('credits'));
  return { phys, visual };
}

function createCheckpointVisuals(cps) {
  checkpointMeshes.forEach(m => scene.remove(m));
  checkpointMeshes = [];
  const ringGeo = new THREE.RingGeometry(20, 24, 32);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  for (const cp of cps) {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(cp.x, 0.5, cp.z);
    ring.castShadow = false; ring.receiveShadow = false;
    scene.add(ring);
    checkpointMeshes.push(ring);
    // height marker
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 6, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
    marker.position.set(cp.x, 3.5, cp.z);
    scene.add(marker);
    checkpointMeshes.push(marker);
  }
}

function clearCheckpointVisuals() {
  checkpointMeshes.forEach(m => scene.remove(m));
  checkpointMeshes = [];
}

function startRace(eventId) {
  const ev = racing.startRace(eventId);
  if (!ev) return;
  racing.onFinish = (reward, elapsed, position) => {
    if (reward > 0) {
      save.addCredits(reward);
      save.complete(ev.id);
      ui.setCredits(save.get('credits'));
      ui.showRaceResult(reward, elapsed, position);
    }
  };
  racing.onLap = (lap, total) => {
    if (lap > total) racing.finishRace();
  };
  isRacing = true;
  createCheckpointVisuals(ev.checkpoints);
  ui.showHud();
  ui.showRaceHud();
  ui.setRaceEvent(ev.name);
}

function finishCurrentRace() {
  const reward = racing.finishRace();
  if (reward > 0) {
    save.addCredits(reward);
    ui.setCredits(save.get('credits'));
  }
  isRacing = false;
  clearCheckpointVisuals();
}

function showEventsMenu() {
  const list = document.getElementById('events-list');
  list.innerHTML = '';
  const evts = racing.getEvents();
  evts.forEach(ev => {
    const done = save.data.completed && save.data.completed.includes(ev.id);
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.textContent = (done ? '[DONE] ' : '') + ev.name + '  ·  ' + ev.reward + ' cr';
    btn.onclick = () => {
      document.getElementById('events-menu').classList.add('hidden');
      startRace(ev.id);
      ui.setRaceEvent(ev.name);
    };
    list.appendChild(btn);
  });
  document.getElementById('events-menu').classList.remove('hidden');
  document.getElementById('main-menu').classList.add('hidden');
  document.getElementById('events-back').onclick = () => {
    document.getElementById('events-menu').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
  };
}

function showGarage() {
  const owned = save.data.owned || [];
  const selected = save.get('selected');
  ui.showGarage(VEHICLES, owned, selected,
    (vid) => { save.select(vid); ui.hideGarage(); ui.showMenu(); },
    () => { ui.hideGarage(); ui.showMenu(); },
    save
  );
  document.getElementById('garage-back').onclick = () => { ui.hideGarage(); ui.showMenu(); };
}

function updateLighting() {
  // Day/night cycle with smooth sinusoidal curves
  const t = timeOfDay;
  const angle = t * Math.PI * 2;
  const sunX = Math.sin(angle) * 400;
  const sunY = Math.cos(angle) * 400;
  dirLight.position.set(sunX, sunY, 150);

  // Smooth day/night: peak sun at t=0.5, night at t=0 and t=1
  const sunHeight = Math.sin(Math.PI * t); // 1 at noon, 0 at midnight
  const night = t > 0.65 || t < 0.25;
  const duskDawn = !night && sunHeight < 0.3;

  // Region-based base colors blended at player position
  let baseSky = night ? 0x050710 : 0x8bb8d8;
  let baseFog = night ? 0x050710 : 0x111a22;
  let baseAmbient = night ? 0x10101a : 0x505560;
  let baseHemi = night ? 0x1a2a44 : 0x88aadd;
  let baseSun = night ? 0x4466aa : 0xffffff;
  let baseSunInt = night ? 0.02 : (1.4 * Math.pow(sunHeight, 0.5));
  let baseAmbInt = night ? 0.10 : (0.5 * Math.pow(sunHeight, 0.3));
  let baseHemiInt = night ? 0.20 : (0.6 * Math.pow(sunHeight, 0.4));

  if (world && world.regionAt) {
    const reg = world.regionAt(playerPhys.position.x, playerPhys.position.z);
    if (reg) {
      const r = REGIONS[reg.id];
      if (r) {
        baseSky = night ? 0x050710 : r.sunlight;
        baseFog = r.fogColor;
        baseAmbient = r.ambient;
        baseHemi = night ? 0x1a2a44 : 0x88aadd;
        baseSun = night ? 0x4466aa : r.sunlight;
      }
    }
  }

  // Apply weather tint
  if (weatherSys) {
    baseSky = weatherSys.skyTint(baseSky);
  }

  scene.background.lerpColors(scene.background, new THREE.Color(baseSky), 0.03);
  scene.fog.color.lerpColors(scene.fog.color, new THREE.Color(baseFog), 0.03);

  // Fog density from region + weather
  let fogDensity = 0.00035;
  if (world && world.regionAt) {
    const reg = world.regionAt(playerPhys.position.x, playerPhys.position.z);
    if (reg && REGIONS[reg.id]) fogDensity = REGIONS[reg.id].fogDensity;
  }
  if (weatherSys) {
    // Weather handled inside weatherSys.update which sets fog directly
  }
  scene.fog.density = fogDensity;

  // Let weather system update fog/particles (must run before lighting uses wet level)
  if (weatherSys) weatherSys.update(CONFIG.fixedTimeStep, camera.position);

  const wet = weatherSys ? weatherSys.getWetLevel() : 0;
  const lightning = weatherSys ? weatherSys.getLightningFlash() : 0;

  // Wet roads darken the scene slightly
  const wetDarken = 1.0 - wet * 0.15;
  baseSunInt *= wetDarken;
  baseAmbInt *= wetDarken;
  baseHemiInt *= wetDarken;

  // Lightning flash: brief brightening
  if (lightning > 0) {
    baseSunInt += lightning * 2.0;
    baseAmbInt += lightning * 0.5;
    baseHemiInt += lightning * 0.5;
    // Lightning tint: cool white-blue
    const lt = lightning * 0.3;
    baseSun = 0xffffff;
    baseHemi = 0xaaaaee;
    baseAmbient = 0x2a2a44;
  }

  ambientLight.intensity = baseAmbInt;
  hemiLight.intensity = baseHemiInt;
  dirLight.intensity = baseSunInt;
  dirLight.color.setHex(baseSun);
  hemiLight.color.setHex(baseHemi);
  ambientLight.color.setHex(baseAmbient);

  // Fill light: brighter at night, off at noon
  fillLight.intensity = night ? 0.45 : (duskDawn ? 0.20 : 0.05);

  // Bloom: stronger at night for headlight glow
  if (bloomPass) {
    bloomPass.strength = night ? 1.4 : (duskDawn ? 1.0 : 0.85);
    bloomPass.threshold = night ? 0.35 : (duskDawn ? 0.45 : 0.55);
  }

  const raining = weatherSys && (weatherSys.getType() === 'rain' || weatherSys.getType() === 'heavy_rain' || weatherSys.getType() === 'storm');
  playerVisual.setLights(night || raining);
  if (headlightL) headlightL.intensity = (night || raining) ? 2 : 0.5;
  if (headlightR) headlightR.intensity = (night || raining) ? 2 : 0.5;
}

function handleInput() {
  input.throttle = 0; input.brake = 0; input.steer = 0;
  if (gameState !== 'play') return;
  // Gamepad
  const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  if (gp) {
    input.steer = gp.axes[0] || 0;
    input.throttle = gp.buttons[5] && gp.buttons[5].pressed ? 1 : 0;
    input.brake = gp.buttons[4] && gp.buttons[4].pressed ? 1 : 0;
    input.handbrake = gp.buttons[1] && gp.buttons[1].pressed;
    input.nitro = gp.buttons[2] && gp.buttons[2].pressed;
  }
  if (input.map) {
    input.throttle = input.map.get('w') ? 1 : input.throttle;
    input.brake = input.map.get('s') ? 1 : input.brake;
    input.steer = (input.map.get('a') ? -1 : 0) + (input.map.get('d') ? 1 : 0) || input.steer;
    input.handbrake = input.map.get(' ') || input.handbrake;
    input.nitro = input.map.get('ShiftLeft') || input.map.get('ShiftRight') || input.nitro;
  }
}

function setupInput() {
  const map = new Map();
  const down = (e) => {
    if (gameState === 'menu') return;
    map.set(e.code, true);
    input.map = map;
    if (e.code === 'KeyC') cameraSys.nextMode();
    if (e.code === 'KeyR') resetVehicle();
    if (e.code === 'Escape') { ui.togglePause(gameState !== 'paused'); gameState = gameState === 'play' ? 'paused' : 'play'; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.gearUp = true;
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') input.gearDown = true;
  };
  const up = (e) => { map.set(e.code, false); };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
}

function resetVehicle() {
  if (!playerPhys) return;
  playerPhys.position.set(0, 1.2, 0);
  playerPhys.velocity.set(0, 0, 0);
  playerPhys.angularVelocity.set(0, 0, 0);
  playerPhys.engineRPM = 800;
  playerPhys.gear = 1;
  playerVisual.setPosition(0, 1.2, 0);
  cameraSys.shakeCamera(0.4, 0.3);
}

function audioLoop() {
  if (!playerPhys || !playerVisual || !audio.initialized) return;
  const eng = audio.engineSounds.get(playerPhys.def.id);
  if (!eng) return;
  const kmh = playerPhys.getSpeedKmh();
  const wtype = weatherSys ? weatherSys.getType() : 'clear';
  const anyDrive = playerPhys.wheelForce.some(f => Math.abs(f) > 10);
  const maxSlip = playerPhys.slip ? Math.max(...playerPhys.slip.map(Math.abs)) : 0;
  audio.updateEngine(eng, playerPhys.engineRPM, anyDrive ? 1 : 0, playerPhys.gear, playerPhys.turbo, kmh);
  audio.updateTireNoise(kmh, maxSlip, surface);
  audio.setAmbience(kmh, wtype);
}

function loop(time) {
  delta = (time - lastTime) / 1000;
  lastTime = time;
  if (delta > 0.1) delta = 0.1;
  accumulated += delta;
  handleInput();

  if (gameState === 'play') {
    while (accumulated >= CONFIG.fixedTimeStep) {
      timeOfDay = (timeOfDay + CONFIG.fixedTimeStep * 0.02) % 1;
      // Determine surface with weather friction modifier (applied BEFORE physics step)
      let surf = 'asphalt';
      if (weatherSys) {
        const reg = world.regionAt(playerPhys.position.x, playerPhys.position.z);
        if (reg) {
          if (reg.id === 'snow') surf = 'snow';
          else if (reg.id === 'desert') surf = 'sand';
          else if (reg.id === 'forest') surf = 'grass';
          else if (reg.id === 'coast' && Math.random() < 0.01) surf = 'sand';
        }
        if (weatherSys.getType() === 'rain' || weatherSys.getType() === 'heavy_rain' || weatherSys.getType() === 'storm') {
          if (surf === 'asphalt') surf = 'wetAsphalt';
        }
        if (weatherSys.getType() === 'snow') surf = 'snow';
      }
      // Set base friction from surface, then apply weather modifier
      playerPhys.setSurface(surf);
      if (weatherSys) {
        playerPhys.tireFriction = weatherSys.surfaceFrictionModifier(playerPhys.tireFriction);
      }
      const res = playerPhys.update(CONFIG.fixedTimeStep, input, surf);
      accumulated -= CONFIG.fixedTimeStep;
      // Sync mesh heading to physics forward vector
      const heading = Math.atan2(playerPhys.forward.x, playerPhys.forward.z);
      playerVisual.group.rotation.y = heading;
      playerVisual.setPosition(playerPhys.position.x, playerPhys.position.y, playerPhys.position.z);
      // Headlights: front corners, aimed forward
      if (headlightL && headlightR) {
        const hp = playerPhys.position.clone();
        const lift = new THREE.Vector3(0, 1.1, 0);
        const left = hp.clone().addScaledVector(playerPhys.right, -0.95).addScaledVector(playerPhys.forward, -1.7).add(lift);
        const rig = hp.clone().addScaledVector(playerPhys.right, 0.95).addScaledVector(playerPhys.forward, -1.7).add(lift);
        headlightL.position.copy(left);
        headlightR.position.copy(rig);
        const tgt = hp.clone().addScaledVector(playerPhys.forward, 45).add(lift);
        headlightL.target.position.copy(tgt);
        headlightR.target.position.copy(tgt);
        headlightL.target.updateMatrixWorld();
        headlightR.target.updateMatrixWorld();
      }
      playerVisual.updateWheels(playerPhys.steering, res.forwardSpeed / 60);
      playerVisual.setSuspension(playerPhys.suspensionCompression);
      // Brake lights
      if (input.brake > 0.15 || input.handbrake) playerVisual.setBrakeLights(true);
      else playerVisual.setBrakeLights(false);
      cameraSys.update(CONFIG.fixedTimeStep, playerPhys);
      world.update(CONFIG.fixedTimeStep, playerPhys.position);
      updateLighting();
      audioLoop();
      ui.setSpeed(res.speed);
      ui.setRpm(res.rpm);
      ui.setGear(res.gear);
      ui.setNitro(res.nitro);
      ui.setDamage(res.damage);

      // --- Audio events: gear shift, exhaust pop, nitro, tire screech ---
      if (res.gear !== lastGear && res.gear >= 1) {
        audio.playGearShift();
        // occasional exhaust pop on shift
        if (Math.random() < 0.35) audio.playExhaustPop();
        lastGear = res.gear;
      }
      // Exhaust pop on hard deceleration (off throttle, high RPM)
      if (input.throttle === 0 && input.brake > 0.3 && lastRpm > 5500 && Math.random() < 0.15) {
        audio.playExhaustPop();
      }
      // Nitro whoosh
      if (input.nitro && res.nitro > 0 && Math.random() < 0.02) {
        audio.playNitro();
      }
      // Tire screech on slip
      const maxSlip = playerPhys.slip ? Math.max(...playerPhys.slip.map(Math.abs)) : 0;
      if (maxSlip > 0.25) {
        audio.playSqueal(Math.min(1, maxSlip));
      }
      lastThrottle = input.throttle;
      lastRpm = res.rpm;

      // Race checkpoint + HUD
      if (isRacing) {
        const cp = racing.getCurrentCheckpoint();
        if (cp) {
          racing.passCheckpoint(playerPhys.position);
          if (racing.raceFinished) {
            finishCurrentRace();
          } else {
            const prog = racing.getProgress();
            const elapsed = racing.getElapsed();
            ui.setRaceInfo(prog, elapsed, racing.currentLap, racing.totalLaps, racing.position);
            ui.setRaceCheckpoint(racing.currentCheckpointIndex + 1, racing.activeRace.checkpoints.length);
            ui.setRaceEvent(racing.activeRace.name);
          }
        }
      } else {
        ui.hideRaceHud();
        ui.setRaceInfo(0, 0, 1, 1, 1);
      }
    }
  } else if (gameState === 'menu') {
    cameraSys.update(delta, { position: new THREE.Vector3(0, 5, -12), forward: new THREE.Vector3(0, 0, 1), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0), speed: 0, brakeForce: 0, steering: 0, wheelForce: 0, suspensionCompression: [0,0,0,0] });
  }

  composer.render();
  requestAnimationFrame(loop);
}

function startGame() {
  save.load();
  if (!playerPhys) spawnPlayer();
  gameState = 'play';
  ui.showHud();
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
}

function init() {
  initThree();
  spawnPlayer();
  world = new World(scene, weatherSys);
  world.init();
  world.spawnTraffic(24);
  setupInput();
  ui.bind({
    onPlay: startGame,
    onContinue: startGame,
    onGarage: () => { showGarage(); },
    onSettings: () => { ui.showMenu(); },
    onEvents: () => { showEventsMenu(); },
    onExit: () => { ui.showMenu(); },
    onResultContinue: () => { ui.hideRaceResult(); ui.showMenu(); },
    onGarageBack: () => { ui.hideGarage(); ui.showMenu(); },
    onGarageSelect: (vid) => { save.select(vid); ui.hideGarage(); ui.showMenu(); }
  });
  document.getElementById('resume-btn').onclick = () => { gameState = 'play'; ui.togglePause(false); };
  ui.showMenu();
  audio.init().then(() => {
    try { const c = audio.createEngine(DEFAULT_VEHICLE_ID, VEHICLES.find(v=>v.id===DEFAULT_VEHICLE_ID)); } catch(e){}
  });
  requestAnimationFrame(loop);
}

document.addEventListener('DOMContentLoaded', init);
