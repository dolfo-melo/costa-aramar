import * as THREE from 'three';
import type { CarRig } from './carMesh';

type LensRegion = { z: [number, number]; y: [number, number]; center: [number, number] };
type Calibration = { front: LensRegion; rear: LensRegion };

// Native Meshy axes: -X front, +X rear, Z across the car. Calibrated
// against the actual textured front/rear views, not the procedural body.
const CALIBRATION: Record<string, Calibration> = {
  'guara-brisa': {
    front: { z: [0.137, 0.356], y: [-0.142, -0.077], center: [0.25, -0.111] },
    rear: { z: [0.267, 0.354], y: [-0.096, 0.026], center: [0.312, -0.035] },
  },
  'guara-cheva': {
    front: { z: [0.171, 0.339], y: [-0.079, -0.016], center: [0.257, -0.046] },
    rear: { z: [0.147, 0.334], y: [-0.050, 0.027], center: [0.276, -0.012] },
  },
};

export type LampAnchors = [THREE.Vector3, THREE.Vector3];
type Lighting = { front: LampAnchors; rear: LampAnchors; dispose: () => void };
const named = {
  front: ['LAMP_FRONT_L', 'LAMP_FRONT_R'],
  rear: ['LAMP_REAR_L', 'LAMP_REAR_R'],
} as const;

function shaderRegion(lens: LensRegion): string {
  const f = (n: number) => n.toFixed(5);
  return `(smoothstep(${f(lens.z[0])}, ${f(lens.z[0]+0.012)}, abs(vLampPosition.z)) *
    (1.0-smoothstep(${f(lens.z[1]-0.012)}, ${f(lens.z[1])}, abs(vLampPosition.z))) *
    smoothstep(${f(lens.y[0])}, ${f(lens.y[0]+0.009)}, vLampPosition.y) *
    (1.0-smoothstep(${f(lens.y[1]-0.009)}, ${f(lens.y[1])}, vLampPosition.y)))`;
}

/** Emissive masks operate on the baked surface, not floating white rectangles.
 * Named lens meshes from future optimizer exports take precedence over masks.
 * Only materials are cloned; the original UVs, texture maps and geometry stay shared.
 */
export function configureGLBLighting(model: THREE.Group, rig: CarRig, id: string): Lighting {
  const calibration = CALIBRATION[id];
  const owned = new Set<THREE.Material>();
  const frontNodes = named.front.map((name) => model.getObjectByName(name));
  const rearNodes = named.rear.map((name) => model.getObjectByName(name));
  const frontAuthored = frontNodes.every(Boolean) && frontNodes.every(n => n instanceof THREE.Mesh);
  const rearAuthored = rearNodes.every(Boolean) && rearNodes.every(n => n instanceof THREE.Mesh);
  model.updateMatrixWorld(true);

  const raycaster = new THREE.Raycaster();
  const getAnchors = (side: 'front' | 'rear', nodes: Array<THREE.Object3D | undefined>): LampAnchors => {
    const region = calibration?.[side];
    const direction = new THREE.Vector3(0, 0, side === 'front' ? 1 : -1);
    const points = [-1, 1].map((sign, i) => {
      if (nodes[i]) {
        const node = nodes[i]!;
        const p = node instanceof THREE.Mesh
          ? new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3())
          : node.getWorldPosition(new THREE.Vector3());
        return p.addScaledVector(direction, 0.035);
      }
      if (!region) return new THREE.Vector3(sign * rig.halfWidth * 0.7, 0.7, direction.z * rig.halfLength);
      const native = new THREE.Vector3(side === 'front' ? -2 : 2, region.center[1], sign * region.center[0]);
      const origin = native.applyMatrix4(model.matrix);
      raycaster.set(origin, direction.clone().negate());
      const hit = raycaster.intersectObject(model, true)[0];
      if (hit) return hit.point.addScaledVector(direction, 0.035);
      return new THREE.Vector3(side === 'front' ? -0.85 : 0.85, region.center[1], sign * region.center[0])
        .applyMatrix4(model.matrix).addScaledVector(direction, 0.035);
    });
    return points.sort((a,b) => a.x-b.x) as LampAnchors;
  };
  const front = getAnchors('front', frontNodes);
  const rear = getAnchors('rear', rearNodes);

  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const authoredFront = frontNodes.includes(obj);
    const authoredRear = rearNodes.includes(obj);
    const lights = {
      lampFront: { value: 0 },
      lampRear: { value: 0 },
      lampTint: { value: rig.headlightMat.color },
      vehicleFill: { value: 0 },
    };
    const adapt = (source: THREE.Material): THREE.Material => {
      if (!(source instanceof THREE.MeshStandardMaterial)) return source;
      const mat = source.clone();
      owned.add(mat);
      // Meshy exports use metallicFactor=1 even for painted panels. With
      // a lightweight mobile scene (no HDR reflection probe), this goes black.
      mat.metalness = Math.min(mat.metalness, 0.22);
      mat.roughness = Math.max(mat.roughness, 0.72);
      if (authoredFront || authoredRear) {
        mat.emissive.copy(authoredFront ? rig.headlightMat.color : rig.brakeLightMat.emissive);
        mat.emissiveMap = mat.map;
        return mat;
      }
      if (!calibration || (frontAuthored && rearAuthored)) {
        mat.customProgramCacheKey = () => 'aramar-car-fill-v2';
        mat.onBeforeCompile = shader => {
          shader.uniforms.vehicleFill = lights.vehicleFill;
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float vehicleFill;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vehicleFill;');
        };
        return mat;
      }
      mat.customProgramCacheKey = () => `aramar-lamp-v2-${id}-${frontAuthored}-${rearAuthored}`;
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, lights);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLampPosition;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLampPosition = position;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLampPosition;\nuniform float lampFront;\nuniform float lampRear;\nuniform vec3 lampTint;\nuniform float vehicleFill;')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            float frontMask = ${frontAuthored ? '0.0' : shaderRegion(calibration.front)} * smoothstep(0.60, 0.80, -vLampPosition.x);
            float rearMask = ${rearAuthored ? '0.0' : shaderRegion(calibration.rear)} * smoothstep(0.60, 0.80, vLampPosition.x);
            // Texture brightness prevents the grille, seams and dark trim from emitting.
            float lensBrightness = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
            frontMask *= smoothstep(0.12, 0.45, lensBrightness);
            rearMask *= smoothstep(0.16, 0.55, diffuseColor.r);
            totalEmissiveRadiance += diffuseColor.rgb * vehicleFill;
            totalEmissiveRadiance += lampTint * frontMask * lampFront;
            totalEmissiveRadiance += vec3(1.0, 0.008, 0.012) * rearMask * lampRear;`);
      };
      return mat;
    };
    obj.material = Array.isArray(obj.material) ? obj.material.map(adapt) : adapt(obj.material);
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    obj.onBeforeRender = () => {
      lights.vehicleFill.value = rig.visualNightFill ?? 0;
      lights.lampFront.value = Math.max(0, rig.headlightMat.emissiveIntensity - 0.35) * 0.36;
      lights.lampRear.value = rig.brakeLightMat.emissiveIntensity * 0.65;
      if (authoredFront || authoredRear) {
        for (const mat of materials) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissiveIntensity = authoredFront ? lights.lampFront.value : lights.lampRear.value;
          }
        }
      }
    };
  });
  return { front, rear, dispose: () => owned.forEach(mat => mat.dispose()) };
}
