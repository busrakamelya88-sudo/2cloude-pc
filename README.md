# HORIZON WORLD ULTIMATE

AAA open-world browser racing game built with HTML5, CSS3, JavaScript ES modules and Three.js (WebGL2).

## Launch

The game runs entirely locally through a simple development server. No external network is required after download.

### Option 1: Python (simplest)

```bash
cd /workspace/app
python3 -m http.server 8080
```

Then open: **http://localhost:8080**

### Option 2: Node.js

```bash
cd /workspace/app
npx http-server -p 8080
```

Then open: **http://localhost:8080**

### Option 3: Node built-in (no install)

```bash
cd /workspace/app
node -e "require('http').createServer((req,res)=>{const fs=require('fs'),p='.'+req.url;fs.exists(p)?(res.writeHead(200),fs.createReadStream(p).pipe(res)):(res.writeHead(404),res.end())}).listen(8080)"
```

Then open: **http://localhost:8080**

## Controls

| Key | Action |
|-----|--------|
| W | Accelerate |
| S | Brake / Reverse |
| A | Steer left |
| D | Steer right |
| SPACE | Handbrake |
| SHIFT | Gear up |
| CTRL | Gear down |
| C | Change camera |
| R | Reset vehicle |
| ESC | Pause |

Gamepad support is also included.

## Project structure

```
index.html            # Main entry point (HTML + CSS + import map)
assets/js/main.js     # Game engine, loop, input, state, lighting, headlights
assets/js/materials.js # PBR materials + canvas textures + environment reflection map
assets/js/config.js   # Vehicle definitions, constants, surface physics
assets/js/audio.js    # Web Audio API procedural engine synthesis
assets/js/physics.js  # Four-wheel vehicle simulation
assets/js/vehicle.js  # Procedural 3D car model (body, wheels, interior, lights)
assets/js/world.js    # Procedural terrain, roads, environment, traffic
assets/js/camera.js   # Chase / close / hood / bumper / cockpit cameras
assets/js/ui.js       # Main menu + HUD
assets/js/save.js     # LocalStorage save/load system
assets/js/three/      # Three.js r160 core + post-processing addons
```

## Features

- Physically Based Rendering materials (metalness/roughness)
- Directional + hemisphere + ambient lighting with dynamic shadows
- UnrealBloomPass post-processing pipeline
- Four-wheel vehicle physics: suspension, weight transfer, tire friction, torque curves, gears, ABS, traction/stability control, handbrake, AWD/RWD/4WD, turbo, nitro
- Surface physics: asphalt, wet asphalt, gravel, sand, grass, snow, mud
- Procedural engine audio (RPM, load, turbo, gear, squeal, collision, ambience)
- Dynamic day/night cycle and weather affecting lighting and handling
- AI traffic with lane following and world wrapping
- 5 camera modes: chase, close, hood, bumper, cockpit
- Dark premium UI with turquoise accents: main menu + in-game HUD (speed, RPM, gear, position, damage, nitro)
- LocalStorage save system (credits, garage, selected vehicle, settings, progress)
- Frustum culling, instanced meshes, shadow maps

## Acceptance tests

1. Main menu loads — PLAY / CONTINUE / GARAGE / SETTINGS / EXIT
2. Game starts — world and car appear
3. Real 3D car appears — procedural body, wheels, interior, lights
4. Car accelerates — W key
5. Steering works — A / D
6. Brakes work — S
7. Wheels rotate correctly — tied to speed
8. Camera follows the car — all 5 modes
9. Collision works — terrain bounds + surface friction
10. World can be explored — procedural terrain + roads
11. Traffic works — AI vehicles driving
12. Road surfaces affect handling — grass/sand/snow reduce grip
13. Audio works — engine synthesis on user gesture
14. Garage works — vehicle selection / credits
15. Save system works — LocalStorage persistence
16. Graphics settings work — quality preset in settings
17. No major console errors
18. No missing essential assets — all Three.js files bundled locally

## Assets & licenses

All 3D geometry is procedurally generated in-code (no external GLB dependencies). All audio is synthesized via Web Audio API (no external audio files). Three.js r160 is bundled under the MIT License.

See `ASSET_LICENSES.md` for full dependency documentation.

## Performance

Target 60 FPS on mid-range PCs. Shadow maps, bloom, instanced geometry and frustum culling are used. Reduce `renderer.setPixelRatio` or disable bloom in `main.js` for lower-end hardware.
