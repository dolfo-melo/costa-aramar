import * as THREE from 'three';
import { PURSUIT_BREAKERS, SPEED_TRAPS, type PursuitBreaker, type SpeedTrap } from './worldFeaturesData';
import { getClosestRoadPose, getTerrainHeightAt, isWaterAt } from './worldLayout';

export interface SpeedTrapRuntime {
  spec: SpeedTrap;
  group: THREE.Group;
  flashMat: THREE.MeshBasicMaterial;
  flashTimer: number;
  cooldown: number;
}

export interface PursuitBreakerRuntime {
  spec: PursuitBreaker;
  group: THREE.Group;
  intactGroup: THREE.Group;
  brokenGroup: THREE.Group;
  broken: boolean;
  respawnTimer: number;
}

export interface WorldFeaturesHandles {
  speedTraps: SpeedTrapRuntime[];
  pursuitBreakers: PursuitBreakerRuntime[];
}

function createBreakerBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 512, 128);

  // Diagonal hazard yellow stripes at ends
  ctx.fillStyle = '#facc15';
  for (let i = -32; i < 160; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i - 16, 128);
    ctx.lineTo(i - 32, 128);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(512 - i, 0);
    ctx.lineTo(512 - i - 16, 0);
    ctx.lineTo(512 - i + 16, 128);
    ctx.lineTo(512 - i + 32, 128);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(92, 10, 328, 108);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(94, 12, 324, 104);

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 32px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PURSUIT BREAKER', 256, 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText('ATRAVESSE NA FUGA!', 256, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function buildWorldFeatures(
  worldGroup: THREE.Group,
  track: <T extends { dispose: () => void }>(res: T) => T
): WorldFeaturesHandles {
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      metalness: 0.72,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.65,
    })
  );
  const cyanLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    })
  );
  const hazardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.25,
    })
  );
  const redSupportMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.45,
      metalness: 0.35,
    })
  );

  // ==================== 1. SPEED TRAPS (RADARES EM AMBAS AS VIAS) ====================
  const trapsGroup = new THREE.Group();
  trapsGroup.name = 'speed_traps';
  const speedTraps: SpeedTrapRuntime[] = [];

  const poleGeo = track(new THREE.CylinderGeometry(0.16, 0.22, 7.6, 8));
  const gantryHalf = 11.4; // Wide clearance so BOTH poles stay completely off both lanes!
  const beamGeo = track(new THREE.BoxGeometry(gantryHalf * 2 + 0.6, 0.34, 0.42));
  const camBoxGeo = track(new THREE.BoxGeometry(0.85, 0.56, 0.78));
  const stripGeo = track(new THREE.PlaneGeometry(gantryHalf * 1.78, 0.42));
  stripGeo.rotateX(-Math.PI / 2);
  const stripMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );

  SPEED_TRAPS.forEach((st) => {
    const pose = getClosestRoadPose(st.x, st.z);
    // Sync runtime spec coords to exact snapped road center so trigger matches visual gantry 1:1
    st.x = pose.x;
    st.z = pose.z;
    st.yaw = pose.heading;

    const baseY = Math.max(0, getTerrainHeightAt(st.x, st.z));
    const g = new THREE.Group();
    g.position.set(st.x, baseY, st.z);
    g.rotation.y = st.yaw;

    // Painted cyan radar sensor stripes across BOTH lanes
    const s1 = new THREE.Mesh(stripGeo, stripMat);
    s1.position.set(0, 0.29, -1.25);
    const s2 = new THREE.Mesh(stripGeo, stripMat);
    s2.position.set(0, 0.29, 1.25);
    g.add(s1, s2);

    // Dual side poles (one on EACH outer shoulder — ZERO center obstruction!)
    [-gantryHalf, gantryHalf].forEach((px) => {
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.set(px, 3.8, 0);
      g.add(pole);

      // Subtle glowing vertical safety stripe on each side pole
      const marker = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 1.8, 0.28)), cyanLedMat);
      marker.position.set(px, 2.2, 0);
      g.add(marker);
    });

    // Clear overhead gantry beam spanning cleanly across both lanes (7.4m high!)
    const beam = new THREE.Mesh(beamGeo, darkMetalMat);
    beam.position.set(0, 7.42, 0);
    g.add(beam);

    // Flash lens glow (pulses bright white when player triggers radar!)
    const flashMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );

    // Dual radar camera pods mounted high over EACH opposing lane
    [-4.6, 4.6].forEach((laneX, idx) => {
      const camBox = new THREE.Mesh(camBoxGeo, darkMetalMat);
      camBox.position.set(laneX, 7.0, idx === 0 ? 0.22 : -0.22);
      g.add(camBox);

      const led = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.14, 0.82)), cyanLedMat);
      led.position.set(laneX, 7.36, idx === 0 ? 0.22 : -0.22);
      g.add(led);

      const flashOrb = new THREE.Mesh(track(new THREE.SphereGeometry(2.1, 10, 8)), flashMat);
      flashOrb.position.set(laneX, 6.85, idx === 0 ? 0.22 : -0.22);
      g.add(flashOrb);
    });

    trapsGroup.add(g);
    speedTraps.push({
      spec: st,
      group: g,
      flashMat,
      flashTimer: 0,
      cooldown: 0,
    });
  });

  worldGroup.add(trapsGroup);

  // ==================== 2. PURSUIT BREAKERS (MOST WANTED) ====================
  const pbRoot = new THREE.Group();
  pbRoot.name = 'pursuit_breakers';
  const pursuitBreakers: PursuitBreakerRuntime[] = [];

  const bannerTex = track(createBreakerBannerTexture());
  const bannerMat = track(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.35,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: bannerTex,
      emissiveIntensity: 0.25,
    })
  );

  const legGeo = track(new THREE.BoxGeometry(0.45, 5.4, 0.45));
  const topBeamGeo = track(new THREE.BoxGeometry(11.4, 0.45, 0.6));
  const bannerGeo = track(new THREE.PlaneGeometry(10.6, 2.2));
  const crateGeo = track(new THREE.BoxGeometry(1.5, 1.5, 1.5));
  const rubbleGeo = track(new THREE.BoxGeometry(1.3, 0.35, 1.1));

  PURSUIT_BREAKERS.forEach((pb) => {
    if (isWaterAt(pb.x, pb.z)) return;
    const baseY = Math.max(0, getTerrainHeightAt(pb.x, pb.z));
    const g = new THREE.Group();
    g.position.set(pb.x, baseY, pb.z);
    g.rotation.y = pb.yaw;

    const intactGroup = new THREE.Group();
    // Wide scaffolding portal with breakable hazard banner & weak red legs
    [-5.4, 5.4].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, redSupportMat);
      leg.position.set(lx, 2.7, 0);
      leg.castShadow = true;
      intactGroup.add(leg);

      // Stacked hazard barrels/crates at bases (visual cue to smash through!)
      const crate = new THREE.Mesh(crateGeo, hazardMat);
      crate.position.set(lx * 0.84, 0.75, 0);
      intactGroup.add(crate);
    });

    const beam = new THREE.Mesh(topBeamGeo, hazardMat);
    beam.position.set(0, 5.4, 0);
    intactGroup.add(beam);

    const bFront = new THREE.Mesh(bannerGeo, bannerMat);
    bFront.position.set(0, 4.3, 0.26);
    intactGroup.add(bFront);
    const bBack = new THREE.Mesh(bannerGeo, bannerMat);
    bBack.rotation.y = Math.PI;
    bBack.position.set(0, 4.3, -0.26);
    intactGroup.add(bBack);

    // Subtle ground hazard bar marking the trigger zone
    const glowBar = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.14, 0.36)), redSupportMat);
    glowBar.position.set(0, 0.18, 0);
    intactGroup.add(glowBar);

    // Collapsed debris stubs while respawning
    const brokenGroup = new THREE.Group();
    [-3.2, -0.5, 2.8].forEach((rx, idx) => {
      const rub = new THREE.Mesh(rubbleGeo, idx % 2 === 0 ? redSupportMat : hazardMat);
      rub.position.set(rx, 0.18, (idx - 1) * 0.8);
      rub.rotation.y = idx * 0.9;
      brokenGroup.add(rub);
    });
    brokenGroup.visible = false;

    g.add(intactGroup, brokenGroup);
    pbRoot.add(g);

    pursuitBreakers.push({
      spec: pb,
      group: g,
      intactGroup,
      brokenGroup,
      broken: false,
      respawnTimer: 0,
    });
  });

  worldGroup.add(pbRoot);

  return {
    speedTraps,
    pursuitBreakers,
  };
}
