# Asset License Documentation — HORIZON WORLD ULTIMATE

## Summary

HORIZON WORLD ULTIMATE ships with **zero external asset dependencies**. All 3D geometry, textures, and audio are generated procedurally in code at runtime. No GLB/GLTF models, image textures, or audio files are downloaded or loaded from disk.

Because no third-party creative assets are bundled, there are no third-party asset licenses to comply with.

## Bundled software dependencies

| Dependency | Version | License | Purpose | Source |
|------------|---------|---------|---------|--------|
| three.js | r160 | MIT | 3D rendering engine (WebGL2) | https://unpkg.com/three@0.160.0 |

The three.js library files are bundled locally under `assets/js/three/` and are covered by the MIT License (copyright Mr.doob and three.js contributors).

## Procedurally generated content (original, created for this project)

The following are original works created by this project, no external license applies:

- **3D vehicle models** (body, chassis, wheels, rims, brakes, lights, interior, dashboard, steering wheel, seats) — `assets/js/vehicle.js`
- **Terrain, roads, patches, buildings, trees** — `assets/js/world.js`
- **Vehicle physics simulation** — `assets/js/physics.js`
- **Engine and environmental audio synthesis** (Web Audio API oscillators, no audio files) — `assets/js/audio.js`
- **User interface** (HTML/CSS) — `index.html`, `<style>` block

## Vehicle names

Vehicle names (e.g. "BMW M3 G80", "Porsche 911 GT3 RS", "Ferrari SF90", etc.) are used for reference only to describe the class and handling characteristics of each original procedural vehicle. These are trademarked names of their respective manufacturers. This project does not claim affiliation with, endorsement by, or licensing from any vehicle manufacturer. Each in-game car is an original procedural model inspired by the class, not a licensed replica.

## Audio

All audio is synthesized at runtime using the Web Audio API (oscillators, gain nodes, dynamics compressor, noise buffers). No external audio files are used. No third-party audio licenses apply.

## How to launch

See README.md. Serve `index.html` over HTTP (e.g. `python3 -m http.server 8080` or Node) and open `http://localhost:8080`.

## Attribution

If you redistribute the bundled three.js library, include the three.js MIT license notice (included in `assets/js/three/build/three.module.js`).
