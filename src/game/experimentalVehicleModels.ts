import * as THREE from 'three';
import type { CarRig } from './carMesh';
import { configureGLBLighting } from './glbVehicleLighting';
import type { VehicleSpec } from './vehiclesData';

// The two Meshy exports are single textured meshes, facing -X.
const TEST_MODELS: Readonly<Record<string, string>> = {
  'guara-brisa': 'guaraBrisa.glb',
  'guara-cheva': 'guaraCheva.glb',
};

// Visual-only correction based on the approved mobile test.
const EXPERIMENTAL_VISUAL_SCALE = 1.25;

type VisualState = {
  proceduralBody: THREE.Group;
  model: THREE.Group | null;
  generation: number;
  originalLampAnchors: CarRig['rearLampAnchors'];
  originalFrontAnchors: CarRig['frontLampAnchors'];
  disposeLighting?: () => void;
};

const visuals = new WeakMap<CarRig, VisualState>();
const templates = new Map<string, Promise<THREE.Group>>();

function disposeTemplate(scene: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    geometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      materials.add(mat);
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  const bitmaps = new Set<ImageBitmap>();
  for (const texture of textures) {
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) bitmaps.add(texture.image);
    texture.dispose();
  }
  for (const bitmap of bitmaps) bitmap.close();
}

function getTemplate(file: string): Promise<THREE.Group> {
  const cached = templates.get(file);
  if (cached) return cached;
  const promise = import('three/addons/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/vehicles/${file}`))
    .then(({ scene }) => {
      // A toggle-off may have invalidated this request while it was loading.
      if (templates.get(file) !== promise) {
        disposeTemplate(scene);
        throw new Error('Experimental vehicle request cancelled');
      }
      return scene;
    })
    .catch((error: unknown) => {
      if (templates.get(file) === promise) templates.delete(file);
      throw error;
    });
  templates.set(file, promise);
  return promise;
}

/** Fit the visual to 125% of the original vehicle length, facing +Z, with wheels on the ground. */
export function normalizeExperimentalModel(scene: THREE.Group, length: number): THREE.Group {
  const model = new THREE.Group();
  model.add(scene.clone(true));
  model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.z) || size.z <= 0) throw new Error('Invalid GLB bounds');
  const scale = (length / size.z) * EXPERIMENTAL_VISUAL_SCALE;
  const center = bounds.getCenter(new THREE.Vector3());
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return model;
}

function showProcedural(rig: CarRig, state: VisualState): void {
  state.model?.removeFromParent();
  state.disposeLighting?.();
  state.disposeLighting = undefined;
  state.model = null;
  state.proceduralBody.visible = true;
  rig.rearLampAnchors = state.originalLampAnchors;
  rig.frontLampAnchors = state.originalFrontAnchors;
  if (rig.headlightBeamMesh) rig.headlightBeamMesh.position.z = rig.halfLength;
  rig.neonLightMesh?.scale.set(1, 1, 1);
  rig.wheelFrontL.visible = true;
  rig.wheelFrontR.visible = true;
  for (const wheel of rig.wheelSpin) wheel.visible = true;
}

/** This changes visuals only. Dimensions, physics, lighting and input use the original rig. */
export function setExperimentalVehicleVisual(rig: CarRig, spec: VehicleSpec, enabled: boolean): void {
  const file = TEST_MODELS[spec.id];
  let state = visuals.get(rig);
  if (!enabled || !file) {
    if (state) {
      state.generation++;
      showProcedural(rig, state);
    }
    return;
  }
  if (!state) {
    const proceduralBody = new THREE.Group();
    // Preserve child transforms and their animation/visibility inside a single switchable group.
    proceduralBody.add(...rig.bodyTilt.children.slice());
    rig.bodyTilt.add(proceduralBody);
    state = { proceduralBody, model: null, generation: 0, originalLampAnchors: rig.rearLampAnchors, originalFrontAnchors: rig.frontLampAnchors };
    visuals.set(rig, state);
  }
  if (state.model) return;
  const activeState = state;
  const generation = ++state.generation;
  void getTemplate(file)
    .then((scene) => {
      if (visuals.get(rig) !== activeState || activeState.generation !== generation) return;
      const model = normalizeExperimentalModel(scene, spec.dimensions.length);
      activeState.model = model;
      const lighting = configureGLBLighting(model, rig, spec.id);
      activeState.disposeLighting = lighting.dispose;
      rig.frontLampAnchors = lighting.front;
      rig.rearLampAnchors = lighting.rear;
      if (rig.headlightBeamMesh) {
        rig.headlightBeamMesh.position.z = (lighting.front[0].z + lighting.front[1].z) / 2;
      }
      if (rig.neonLightMesh) {
        const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
        rig.neonLightMesh.scale.set(size.x / (rig.halfWidth * 2), size.z / (rig.halfLength * 2), 1);
      }
      rig.bodyTilt.add(model);
      activeState.proceduralBody.visible = false;
      rig.wheelFrontL.visible = false;
      rig.wheelFrontR.visible = false;
      for (const wheel of rig.wheelSpin) wheel.visible = false;
    })
    .catch((error: unknown) => {
      if (visuals.get(rig) !== activeState || activeState.generation !== generation) return;
      showProcedural(rig, activeState);
      console.warn(`[GLB experimental] ${spec.id}: usando modelo procedural.`, error);
    });
}

/** Remove the clone before the procedural rig's own disposal walks its tree. */
export function detachExperimentalVehicleVisual(rig: CarRig): void {
  const state = visuals.get(rig);
  if (!state) return;
  state.generation++;
  state.model?.removeFromParent();
  state.disposeLighting?.();
  visuals.delete(rig);
}

/** Called when switching off or disposing the engine, after detaching both displayed clones. */
export function clearExperimentalVehicleModels(): void {
  for (const promise of templates.values()) {
    void promise.then(disposeTemplate).catch(() => {});
  }
  templates.clear();
}
