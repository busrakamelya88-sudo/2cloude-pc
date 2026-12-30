/* -------------------------------------------------------------------------- */
/* World Streaming & LOD System                                               */
/*                                                                             */
/* Divides the world into a grid of cells. Cells are loaded/unloaded based on  */
/* player distance. Each cell can hold multiple object "levels" (LOD):         */
/*   - LOD 0 (near): full detail                                               */
/*   - LOD 1 (mid):  simplified geometry / fewer instances                     */
/*   - LOD 2 (far):  impostor / culled                                         */
/* -------------------------------------------------------------------------- */

import * as THREE from './three/build/three.module.js';

export const CELL_SIZE = 400;        // world units per cell
export const RENDER_CELLS = 3;       // cells radius to render at full detail
export const LOAD_CELLS = 5;         // cells radius to keep in memory
export const UNLOAD_CELLS = 7;       // cells radius beyond which to remove

const _v = new THREE.Vector3();

/* -------------------------------------------------------------------------- */
/* Cell key                                                                   */
/* -------------------------------------------------------------------------- */

function cellKey(cx, cz) {
  return `${cx},${cz}`;
}

function worldToCell(x, z) {
  return { cx: Math.floor(x / CELL_SIZE), cz: Math.floor(z / CELL_SIZE) };
}

/* -------------------------------------------------------------------------- */
/* StreamingWorld                                                             */
/* -------------------------------------------------------------------------- */

export class StreamingWorld {
  constructor(scene) {
    this.scene = scene;
    this.cellSize = CELL_SIZE;
    this.renderCells = RENDER_CELLS;
    this.loadCells = LOAD_CELLS;
    this.unloadCells = UNLOAD_CELLS;

    // Loaded cells: key -> { cx, cz, objects: THREE.Object3D[], lod: 0|1|2 }
    this.cells = new Map();

    // Registry of all cell definitions (procedural recipes) keyed by cell coord.
    // The world generator registers recipes; this manager only handles lifecycle.
    this.recipes = new Map();

    this.playerCell = { cx: 0, cz: 0 };
  }

  /* Register a procedural recipe for a cell. The recipe is a function
     (scene, cx, cz, regionData) => Array of Object3D to add. */
  registerRecipe(cx, cz, recipe) {
    this.recipes.set(cellKey(cx, cz), recipe);
  }

  /* Get or load a cell around the given world position. */
  update(playerX, playerZ, regionData) {
    const pc = worldToCell(playerX, playerZ);
    this.playerCell = pc;

    const toLoad = new Set();
    const toUnload = new Set();

    // Determine which cells should be loaded
    for (let dx = -this.loadCells; dx <= this.loadCells; dx++) {
      for (let dz = -this.loadCells; dz <= this.loadCells; dz++) {
        const cx = pc.cx + dx;
        const cz = pc.cz + dz;
        const dist = Math.max(Math.abs(dx), Math.abs(dz));
        const key = cellKey(cx, cz);
        toLoad.add(key);

        // Determine LOD based on distance from player cell
        let lod = 0;
        if (dist > this.renderCells) lod = 1;
        if (dist > this.renderCells + 2) lod = 2;

        const existing = this.cells.get(key);
        if (!existing) {
          // Cell not yet loaded; queue for creation
        } else if (existing.lod !== lod) {
          existing.lod = lod;
          this._applyLOD(existing, lod);
        }
      }
    }

    // Create missing cells
    for (const key of toLoad) {
      if (this.cells.has(key)) continue;
      const [cx, cz] = key.split(',').map(Number);
      this._createCell(cx, cz, regionData);
    }

    // Unload distant cells
    for (const [key, cell] of this.cells.entries()) {
      const [cx, cz] = key.split(',').map(Number);
      const dx = Math.abs(cx - pc.cx);
      const dz = Math.abs(cz - pc.cz);
      const dist = Math.max(dx, dz);
      if (dist > this.unloadCells && toLoad.has(key) === false) {
        this._destroyCell(cell);
        this.cells.delete(key);
      }
    }

    return this.cells.size;
  }

  _createCell(cx, cz, regionData) {
    const key = cellKey(cx, cz);
    const recipe = this.recipes.get(key);
    const objects = [];

    const worldX = cx * this.cellSize;
    const worldZ = cz * this.cellSize;

    if (recipe) {
      // Procedural recipe generates objects for this cell
      const created = recipe(this.scene, worldX, worldZ, regionData);
      if (Array.isArray(created)) {
        for (const obj of created) {
          this.scene.add(obj);
          objects.push(obj);
        }
      }
    }

    // Determine initial LOD
    const pc = this.playerCell;
    const dist = Math.max(Math.abs(cx - pc.cx), Math.abs(cz - pc.cz));
    let lod = 0;
    if (dist > this.renderCells) lod = 1;
    if (dist > this.renderCells + 2) lod = 2;

    this.cells.set(key, { cx, cz, objects, lod });
  }

  _applyLOD(cell, lod) {
    // Adjust object visibility / detail based on LOD
    for (const obj of cell.objects) {
      if (obj.userData && obj.userData.lodLevels) {
        // Switch geometry/material based on LOD
        const level = obj.userData.lodLevels[lod];
        if (level && level.geometry && obj.isMesh) {
          obj.geometry = level.geometry;
          obj.geometry.attributes.position.needsUpdate = true;
        }
        if (level && level.visible !== undefined) {
          obj.visible = level.visible;
        }
      } else {
        // Default: far cells get lower visibility for small details
        if (lod === 2) {
          // Hide small decorative objects at far LOD
          if (obj.userData && obj.userData.decorative) {
            obj.visible = false;
          }
        } else {
          if (obj.userData && obj.userData.decorative !== undefined) {
            obj.visible = lod !== 2;
          }
        }
      }
    }
  }

  _destroyCell(cell) {
    for (const obj of cell.objects) {
      // Remove from scene
      this.scene.remove(obj);
      // Dispose geometries/materials if they are not shared
      if (obj.isMesh) {
        if (obj.geometry && !obj.geometry.userData.shared) obj.geometry.dispose();
        if (obj.material && !obj.material.userData.shared) obj.material.dispose();
      }
      // If it's an InstancedMesh, dispose its geometry
      if (obj.isInstancedMesh) {
        if (obj.geometry && !obj.geometry.userData.shared) obj.geometry.dispose();
        if (obj.material && !obj.material.userData.shared) obj.material.dispose();
      }
    }
    cell.objects = [];
  }

  getCellCount() { return this.cells.size; }
  getPlayerCell() { return this.playerCell; }
}
