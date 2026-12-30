import * as THREE from 'three';
import { SMASH_BILLBOARDS, STUNT_RAMPS, type SmashBillboard } from './stuntsData';
import { getTerrainHeightAt, isWaterAt } from './worldLayout';

export interface BillboardRuntime {
  spec: SmashBillboard;
  group: THREE.Group;
  intactPanel: THREE.Group;
  brokenStubs: THREE.Group;
  smashed: boolean;
}

export interface StuntWorldHandles {
  billboards: BillboardRuntime[];
  setSmashedIds: (ids: Set<string>) => void;
}

function createRampDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Dark asphalt-steel deck base
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 512, 512);

  // Hazard yellow-black stripes along left & right edges
  for (let y = -64; y < 576; y += 64) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(54, y + 32);
    ctx.lineTo(54, y + 64);
    ctx.lineTo(0, y + 32);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(512, y);
    ctx.lineTo(458, y + 32);
    ctx.lineTo(458, y + 64);
    ctx.lineTo(512, y + 32);
    ctx.closePath();
    ctx.fill();
  }

  // Bold launch chevrons pointing UP (toward ramp lip)
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  [120, 260, 400].forEach((cy) => {
    ctx.beginPath();
    ctx.moveTo(116, cy + 56);
    ctx.lineTo(256, cy - 42);
    ctx.lineTo(396, cy + 56);
    ctx.stroke();
  });

  // Bright lip highlight at top
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 512, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBillboardTexture(slogan: string, accent: string, region: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Vibrant Burnout-inspired dark graphic panel
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal dynamic accent slash
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(130, 0);
  ctx.lineTo(68, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Outer glowing border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(8, 8, 496, 240);

  // Region tag
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '800 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`OUTDOOR · ${region.toUpperCase()}`, 280, 62);

  // Big bold smash slogan
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px Inter, system-ui, sans-serif';
  ctx.fillText(slogan.toUpperCase(), 280, 140);

  // Bottom callout strip
  ctx.fillStyle = accent;
  ctx.fillRect(108, 196, 344, 34);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 20px Inter, system-ui, sans-serif';
  ctx.fillText('ATRAVESSE PARA QUEBRAR!', 280, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function buildStuntsWorld(
  worldGroup: THREE.Group,
  track: <T extends { dispose: () => void }>(res: T) => T
): StuntWorldHandles {
  const rampDeckTex = track(createRampDeckTexture());
  const rampDeckMat = track(
    new THREE.MeshStandardMaterial({
      map: rampDeckTex,
      roughness: 0.42,
      metalness: 0.25,
      emissive: new THREE.Color(0xf59e0b),
      emissiveMap: rampDeckTex,
      emissiveIntensity: 0.18,
    })
  );
  const rampSideMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.68,
      metalness: 0.35,
    })
  );
  const rampEdgeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.2,
    })
  );

  // ==================== 1. JUMP RAMPS ====================
  const rampsGroup = new THREE.Group();
  rampsGroup.name = 'stunt_ramps';

  STUNT_RAMPS.forEach((r) => {
    if (isWaterAt(r.x, r.z)) return;
    const baseY = Math.max(0, getTerrainHeightAt(r.x, r.z));
    const g = new THREE.Group();
    g.position.set(r.x, baseY, r.z);
    g.rotation.y = r.yaw;

    // Build smooth curved wedge deck matching sampleRampAt(x, z) profile!
    const segs = 8;
    const hw = r.width * 0.5;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const zLocal = -r.length * 0.5 + t * r.length;
      const yLocal = r.height * Math.pow(t, 1.32);

      // Top deck left/right (flipY=true maps canvas y=0 orange lip to v=1 at ramp tip)
      positions.push(-hw, yLocal + 0.08, zLocal);
      positions.push(hw, yLocal + 0.08, zLocal);
      uvs.push(0, t);
      uvs.push(1, t);

      if (i < segs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    deckGeo.setIndex(indices);
    deckGeo.computeVertexNormals();
    track(deckGeo);

    const deck = new THREE.Mesh(deckGeo, rampDeckMat);
    deck.receiveShadow = true;
    deck.castShadow = true;
    g.add(deck);

    // Solid side support wedges (extruded shape along YZ then rotated)
    const sideShape = new THREE.Shape();
    sideShape.moveTo(-r.length * 0.5, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      sideShape.lineTo(-r.length * 0.5 + t * r.length, r.height * Math.pow(t, 1.32));
    }
    sideShape.lineTo(r.length * 0.5, 0);
    sideShape.closePath();

    const wedgeGeo = track(
      new THREE.ExtrudeGeometry(sideShape, {
        depth: r.width - 0.16,
        bevelEnabled: false,
      })
    );
    // Rotate so shape's +X maps to +Z (launch forward) and extrude depth spans X (-hw..+hw)
    wedgeGeo.rotateY(-Math.PI / 2);
    wedgeGeo.translate((r.width - 0.16) * 0.5, 0, 0);
    const body = new THREE.Mesh(wedgeGeo, rampSideMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Glowing amber edge rails & lip markers for instant readability at sunset/night
    const railGeo = track(new THREE.BoxGeometry(0.28, 0.34, r.length * 1.02));
    const slopePitch = -Math.atan(r.height / r.length);
    [-hw + 0.12, hw - 0.12].forEach((ox) => {
      const rail = new THREE.Mesh(railGeo, rampEdgeMat);
      rail.position.set(ox, r.height * 0.5 + 0.12, 0);
      rail.rotation.x = slopePitch;
      g.add(rail);
    });

    const lipPostGeo = track(new THREE.BoxGeometry(0.4, 1.6, 0.4));
    [-hw - 0.3, hw + 0.3].forEach((ox) => {
      const post = new THREE.Mesh(lipPostGeo, rampEdgeMat);
      post.position.set(ox, r.height + 0.65, r.length * 0.5 - 0.2);
      g.add(post);
    });

    rampsGroup.add(g);
  });

  worldGroup.add(rampsGroup);

  // ==================== 2. BREAKABLE BILLBOARDS (SMASHABLES) ====================
  const bbRoot = new THREE.Group();
  bbRoot.name = 'smash_billboards';
  const billboards: BillboardRuntime[] = [];

  const legGeo = track(new THREE.CylinderGeometry(0.14, 0.18, 4.4, 8));
  const stubGeo = track(new THREE.CylinderGeometry(0.14, 0.18, 0.72, 8));
  const boardGeo = track(new THREE.BoxGeometry(7.6, 3.8, 0.28));
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.48,
      metalness: 0.68,
    })
  );

  SMASH_BILLBOARDS.forEach((b) => {
    if (isWaterAt(b.x, b.z)) return;
    const baseY = Math.max(0, getTerrainHeightAt(b.x, b.z));
    const g = new THREE.Group();
    g.position.set(b.x, baseY, b.z);
    g.rotation.y = b.yaw;

    const intactPanel = new THREE.Group();
    [-2.6, 2.6].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(lx, 2.2, 0);
      leg.castShadow = true;
      intactPanel.add(leg);
    });

    const tex = track(createBillboardTexture(b.slogan, b.accentColor, b.region));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.34,
        metalness: 0.1,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: tex,
        emissiveIntensity: 0.28,
      })
    );

    const frameMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.accentColor),
        emissive: new THREE.Color(b.accentColor),
        emissiveIntensity: 0.48,
        roughness: 0.32,
        metalness: 0.3,
      })
    );

    const board = new THREE.Mesh(boardGeo, [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      faceMat,
      faceMat,
    ]);
    board.position.set(0, 3.25, 0);
    board.castShadow = true;
    intactPanel.add(board);

    // Subtle ground beacon glow so drivers spot smashables from down the block
    const glowBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.2, 0.16, 0.32)),
      frameMat
    );
    glowBar.position.set(0, 0.18, 0);
    intactPanel.add(glowBar);

    // Broken stub left behind after smashing
    const brokenStubs = new THREE.Group();
    [-2.6, 2.6].forEach((lx, idx) => {
      const stub = new THREE.Mesh(stubGeo, steelMat);
      stub.position.set(lx, 0.34, 0);
      stub.rotation.z = idx === 0 ? 0.32 : -0.28;
      brokenStubs.add(stub);
    });
    brokenStubs.visible = false;

    g.add(intactPanel, brokenStubs);
    bbRoot.add(g);

    billboards.push({
      spec: b,
      group: g,
      intactPanel,
      brokenStubs,
      smashed: false,
    });
  });

  worldGroup.add(bbRoot);

  return {
    billboards,
    setSmashedIds(ids: Set<string>) {
      for (const bb of billboards) {
        const isSmashed = ids.has(bb.spec.id);
        bb.smashed = isSmashed;
        bb.intactPanel.visible = !isSmashed;
        bb.brokenStubs.visible = isSmashed;
      }
    },
  };
}
