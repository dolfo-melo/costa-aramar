import * as THREE from 'three';

const SEGMENTS = 30;

export class TaillightTrailSystem {
  private leftMesh: THREE.Mesh;
  private rightMesh: THREE.Mesh;
  private leftGeo: THREE.BufferGeometry;
  private rightGeo: THREE.BufferGeometry;
  private leftPosAttr: THREE.BufferAttribute;
  private rightPosAttr: THREE.BufferAttribute;
  private leftColAttr: THREE.BufferAttribute;
  private rightColAttr: THREE.BufferAttribute;
  private mat: THREE.MeshBasicMaterial;

  private leftHistory: Array<{ x: number; y: number; z: number; intensity: number }> = [];
  private rightHistory: Array<{ x: number; y: number; z: number; intensity: number }> = [];
  private sampleTimer = 0;
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    const indices: number[] = [];
    for (let i = 0; i < SEGMENTS - 1; i++) {
      const v0 = i * 2;
      const v1 = i * 2 + 1;
      const v2 = (i + 1) * 2;
      const v3 = (i + 1) * 2 + 1;
      indices.push(v0, v1, v2, v2, v1, v3);
    }

    this.leftGeo = new THREE.BufferGeometry();
    const lPos = new Float32Array(SEGMENTS * 2 * 3);
    const lCol = new Float32Array(SEGMENTS * 2 * 3);
    this.leftPosAttr = new THREE.BufferAttribute(lPos, 3);
    this.leftColAttr = new THREE.BufferAttribute(lCol, 3);
    this.leftGeo.setAttribute('position', this.leftPosAttr);
    this.leftGeo.setAttribute('color', this.leftColAttr);
    this.leftGeo.setIndex(indices);

    this.rightGeo = new THREE.BufferGeometry();
    const rPos = new Float32Array(SEGMENTS * 2 * 3);
    const rCol = new Float32Array(SEGMENTS * 2 * 3);
    this.rightPosAttr = new THREE.BufferAttribute(rPos, 3);
    this.rightColAttr = new THREE.BufferAttribute(rCol, 3);
    this.rightGeo.setAttribute('position', this.rightPosAttr);
    this.rightGeo.setAttribute('color', this.rightColAttr);
    this.rightGeo.setIndex(indices);

    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.leftMesh = new THREE.Mesh(this.leftGeo, this.mat);
    this.rightMesh = new THREE.Mesh(this.rightGeo, this.mat);
    this.leftMesh.frustumCulled = false;
    this.rightMesh.frustumCulled = false;

    this.scene.add(this.leftMesh);
    this.scene.add(this.rightMesh);
  }

  public update(
    leftX: number,
    leftY: number,
    leftZ: number,
    rightX: number,
    rightY: number,
    rightZ: number,
    isBraking: boolean,
    isDrifting: boolean,
    speedKmh: number,
    dt: number
  ): void {
    const isMoving = speedKmh > 3.0;
    const isAction = isBraking || isDrifting;
    const targetIntensity = isBraking ? 1.0 : isDrifting ? 0.95 : isMoving ? 0.28 : 0.0;

    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.016) {
      this.sampleTimer = 0;

      if (isMoving) {
        this.leftHistory.unshift({ x: leftX, y: leftY, z: leftZ, intensity: targetIntensity });
        this.rightHistory.unshift({ x: rightX, y: rightY, z: rightZ, intensity: targetIntensity });
      } else {
        // Fade out existing trail when stopped
        if (this.leftHistory.length > 0) {
          this.leftHistory.pop();
        }
        if (this.rightHistory.length > 0) {
          this.rightHistory.pop();
        }
      }

      while (this.leftHistory.length > SEGMENTS) this.leftHistory.pop();
      while (this.rightHistory.length > SEGMENTS) this.rightHistory.pop();
    }

    // Always pin the 0th point to the current realtime taillight position for zero lag
    if (this.leftHistory.length > 0) {
      this.leftHistory[0] = { x: leftX, y: leftY, z: leftZ, intensity: targetIntensity };
      this.rightHistory[0] = { x: rightX, y: rightY, z: rightZ, intensity: targetIntensity };
    }

    const updateRibbon = (
      history: Array<{ x: number; y: number; z: number; intensity: number }>,
      posAttr: THREE.BufferAttribute,
      colAttr: THREE.BufferAttribute
    ) => {
      const posArray = posAttr.array as Float32Array;
      const colArray = colAttr.array as Float32Array;
      const count = history.length;

      for (let i = 0; i < SEGMENTS; i++) {
        const vi = i * 2;
        if (i < count) {
          const pt = history[i];
          const t = i / Math.max(1, SEGMENTS - 1);
          const fade = Math.pow(1 - t, 1.25);
          const alpha = fade * pt.intensity;

          // Ribbon ribbon width expands during hard braking & drift
          const halfW = (0.05 + pt.intensity * 0.09) * (1 - t * 0.35);

          // Top vertex
          posArray[vi * 3] = pt.x;
          posArray[vi * 3 + 1] = pt.y + halfW;
          posArray[vi * 3 + 2] = pt.z;

          // Bottom vertex
          posArray[(vi + 1) * 3] = pt.x;
          posArray[(vi + 1) * 3 + 1] = pt.y - halfW;
          posArray[(vi + 1) * 3 + 2] = pt.z;

          // Glowing pure red taillight ribbon with slight hot-white/amber core on hard braking
          const r = Math.min(1.0, (1.0 + (isAction ? 0.2 : 0)) * alpha);
          const g = Math.min(1.0, (isBraking ? 0.12 : 0.03) * alpha);
          const b = Math.min(1.0, 0.02 * alpha);

          colArray[vi * 3] = r;
          colArray[vi * 3 + 1] = g;
          colArray[vi * 3 + 2] = b;

          colArray[(vi + 1) * 3] = r;
          colArray[(vi + 1) * 3 + 1] = g;
          colArray[(vi + 1) * 3 + 2] = b;
        } else {
          // Collapse unused vertices
          const lastX = count > 0 ? history[count - 1].x : leftX;
          const lastY = count > 0 ? history[count - 1].y : leftY;
          const lastZ = count > 0 ? history[count - 1].z : leftZ;

          posArray[vi * 3] = lastX;
          posArray[vi * 3 + 1] = lastY;
          posArray[vi * 3 + 2] = lastZ;
          posArray[(vi + 1) * 3] = lastX;
          posArray[(vi + 1) * 3 + 1] = lastY;
          posArray[(vi + 1) * 3 + 2] = lastZ;

          colArray[vi * 3] = 0;
          colArray[vi * 3 + 1] = 0;
          colArray[vi * 3 + 2] = 0;
          colArray[(vi + 1) * 3] = 0;
          colArray[(vi + 1) * 3 + 1] = 0;
          colArray[(vi + 1) * 3 + 2] = 0;
        }
      }

      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    };

    updateRibbon(this.leftHistory, this.leftPosAttr, this.leftColAttr);
    updateRibbon(this.rightHistory, this.rightPosAttr, this.rightColAttr);
  }

  public setVisible(visible: boolean): void {
    this.leftMesh.visible = visible;
    this.rightMesh.visible = visible;
  }

  public dispose(): void {
    this.scene.remove(this.leftMesh);
    this.scene.remove(this.rightMesh);
    this.leftGeo.dispose();
    this.rightGeo.dispose();
    this.mat.dispose();
  }
}
