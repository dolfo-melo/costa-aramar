import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  asphaltPlain: THREE.CanvasTexture;
  highway: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  cobblePlain: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  dirtPlain: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  facadeModern: THREE.CanvasTexture;
  facadeModernEmissive: THREE.CanvasTexture;
  facadeGlass: THREE.CanvasTexture;
  facadeGlassEmissive: THREE.CanvasTexture;
  facadeColonial: THREE.CanvasTexture;
  facadeIndustrial: THREE.CanvasTexture;
  roofTerracotta: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  garageFloor: THREE.CanvasTexture;
  raceChevron: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  lightHalo: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  headlightGlow: THREE.CanvasTexture;
  neonUnderglow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(16, maxAniso);
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Asphalt (urban avenues — warm sun-weathered charcoal tarmac with subtle tire wear)
  const [ac, actx] = makeCanvas(512, 512);
  actx.fillStyle = '#2d3035';
  actx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 34 + Math.floor(Math.random() * 34);
    const warm = Math.floor(Math.random() * 5);
    actx.fillStyle = `rgb(${v + warm},${v + 2},${v + 2})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Subtle worn aggregate patches & faded oil/tire tracks
  actx.fillStyle = 'rgba(20,21,24,0.28)';
  actx.fillRect(94, 0, 72, 512);
  actx.fillRect(346, 0, 72, 512);
  actx.fillStyle = 'rgba(130,122,108,0.14)';
  actx.fillRect(0, 0, 26, 512);
  actx.fillRect(486, 0, 26, 512);
  // Subtle fine tar crack lines
  actx.strokeStyle = 'rgba(16,17,20,0.32)';
  actx.lineWidth = 1.5;
  for (let c = 0; c < 4; c++) {
    let cx = 60 + Math.random() * 392;
    let cy = Math.random() * 512;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (Math.random() - 0.5) * 18;
      cy += 16 + Math.random() * 24;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }
  actx.fillStyle = 'rgba(235,232,224,0.88)';
  actx.fillRect(14, 0, 10, 512);
  actx.fillRect(488, 0, 10, 512);
  actx.fillStyle = '#e5a93c';
  for (let y = 0; y < 512; y += 96) {
    actx.fillRect(250, y + 12, 12, 58);
  }
  const asphalt = finalizeTexture(ac, maxAniso, 1, 1);

  // 1b. Plain borderless asphalt (for seamless intersections / entroncamentos)
  const [apc, apctx] = makeCanvas(256, 256);
  apctx.fillStyle = '#2d3035';
  apctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = 34 + Math.floor(Math.random() * 34);
    const warm = Math.floor(Math.random() * 5);
    apctx.fillStyle = `rgb(${v + warm},${v + 2},${v + 2})`;
    apctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltPlain = finalizeTexture(apc, maxAniso, 2, 2);

  // 2. Highway (SE-100 / SE-200 — weathered sun-lit expressway tarmac)
  const [hc, hctx] = makeCanvas(512, 512);
  hctx.fillStyle = '#282b30';
  hctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 15000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 32);
    const warm = Math.floor(Math.random() * 4);
    hctx.fillStyle = `rgb(${v + warm},${v + 2},${v + 3})`;
    hctx.fillRect(x, y, 2, 2);
  }
  hctx.fillStyle = 'rgba(18,19,22,0.28)';
  hctx.fillRect(72, 0, 56, 512);
  hctx.fillRect(168, 0, 56, 512);
  hctx.fillRect(288, 0, 56, 512);
  hctx.fillRect(384, 0, 56, 512);
  // Subtle dusty shoulder edges
  hctx.fillStyle = 'rgba(138,124,98,0.18)';
  hctx.fillRect(0, 0, 18, 512);
  hctx.fillRect(494, 0, 18, 512);
  hctx.fillStyle = 'rgba(241,238,230,0.9)';
  hctx.fillRect(18, 0, 12, 512);
  hctx.fillRect(482, 0, 12, 512);
  hctx.fillStyle = '#e5a93c';
  hctx.fillRect(244, 0, 8, 512);
  hctx.fillRect(260, 0, 8, 512);
  hctx.fillStyle = 'rgba(241,238,230,0.78)';
  for (let y = 0; y < 512; y += 128) {
    hctx.fillRect(132, y + 18, 6, 62);
    hctx.fillRect(374, y + 18, 6, 62);
  }
  const highway = finalizeTexture(hc, maxAniso, 1, 1);

  // 3. Cobblestone (São Jerônimo warm sandstone/granite historic center pavers)
  const [cc, cctx] = makeCanvas(512, 512);
  cctx.fillStyle = '#4e453b';
  cctx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const cols = 10;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 104 + Math.floor(Math.random() * 40);
      const warm = 12 + Math.floor(Math.random() * 14);
      cctx.fillStyle = `rgb(${shade + warm},${shade + 6},${shade - 8})`;
      cctx.fillRect(c * cw + off + 2.5, r * rh + 2.5, cw - 5, rh - 5);
      cctx.fillStyle = 'rgba(255,244,224,0.12)';
      cctx.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, 4);
    }
  }
  const cobblePlain = finalizeTexture(cc, maxAniso, 2, 2);
  cctx.fillStyle = 'rgba(232,216,184,0.42)';
  cctx.fillRect(16, 0, 8, 512);
  cctx.fillRect(488, 0, 8, 512);
  const cobble = finalizeTexture(cc, maxAniso, 1, 1);

  // 4. Airport Runway (Drag strip)
  const [rc, rctx] = makeCanvas(512, 512);
  rctx.fillStyle = '#20242b';
  rctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 25 + Math.floor(Math.random() * 28);
    rctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    rctx.fillRect(x, y, 2, 2);
  }
  rctx.fillStyle = '#f8fafc';
  rctx.fillRect(20, 0, 14, 512);
  rctx.fillRect(478, 0, 14, 512);
  for (let y = 0; y < 512; y += 128) {
    rctx.fillRect(246, y + 20, 20, 74);
  }
  const runway = finalizeTexture(rc, maxAniso, 1, 1);

  // 4b. Woodland Packed-Earth / Terracotta Dirt Road (wheel ruts + gravel + grassy shoulders)
  const [dc, dctx] = makeCanvas(512, 512);
  dctx.fillStyle = '#7c5134';
  dctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const delta = Math.floor(Math.random() * 34) - 17;
    dctx.fillStyle = `rgb(${124 + delta},${81 + Math.floor(delta * 0.72)},${52 + Math.floor(delta * 0.55)})`;
    dctx.fillRect(x, y, 3, 3);
  }
  const dirtPlain = finalizeTexture(dc, maxAniso, 2, 2);

  // Subtle grassy-earth verge blend on outer edges & darker compacted tire ruts
  const vergeL = dctx.createLinearGradient(0, 0, 54, 0);
  vergeL.addColorStop(0, 'rgba(62, 92, 46, 0.85)');
  vergeL.addColorStop(1, 'rgba(124, 81, 52, 0)');
  dctx.fillStyle = vergeL;
  dctx.fillRect(0, 0, 54, 512);
  const vergeR = dctx.createLinearGradient(458, 0, 512, 0);
  vergeR.addColorStop(0, 'rgba(124, 81, 52, 0)');
  vergeR.addColorStop(1, 'rgba(62, 92, 46, 0.85)');
  dctx.fillStyle = vergeR;
  dctx.fillRect(458, 0, 54, 512);
  dctx.fillStyle = 'rgba(72, 42, 24, 0.42)';
  dctx.fillRect(118, 0, 62, 512);
  dctx.fillRect(332, 0, 62, 512);
  dctx.fillStyle = 'rgba(166, 122, 86, 0.25)';
  dctx.fillRect(228, 0, 56, 512);
  for (let i = 0; i < 650; i++) {
    const px = 48 + Math.random() * 416;
    const py = Math.random() * 512;
    const shade = 135 + Math.floor(Math.random() * 45);
    dctx.fillStyle = `rgba(${shade},${shade - 20},${shade - 38},0.45)`;
    dctx.fillRect(px, py, 3, 2);
  }
  const dirt = finalizeTexture(dc, maxAniso, 1, 1);

  // 5. Natural Olive-Meadow Grass (neutral-bright so terrain vertexColors blend biomes organically)
  const [gc, gctx] = makeCanvas(512, 512);
  gctx.fillStyle = '#8b9467';
  gctx.fillRect(0, 0, 512, 512);
  // Soft organic dry-earth & lush-meadow blotches
  for (let i = 0; i < 65; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 22 + Math.random() * 54;
    const dry = Math.random() > 0.45;
    const gradPatch = gctx.createRadialGradient(px, py, 2, px, py, rad);
    gradPatch.addColorStop(0, dry ? 'rgba(166,142,96,0.28)' : 'rgba(92,118,62,0.3)');
    gradPatch.addColorStop(1, 'rgba(120,128,84,0)');
    gctx.fillStyle = gradPatch;
    gctx.beginPath();
    gctx.arc(px, py, rad, 0, Math.PI * 2);
    gctx.fill();
  }
  // Fine grass blade & soil speckle detail
  for (let i = 0; i < 22000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const dry = Math.random() > 0.72;
    if (dry) {
      const r = 138 + Math.floor(Math.random() * 44);
      const g = 122 + Math.floor(Math.random() * 36);
      const b = 78 + Math.floor(Math.random() * 26);
      gctx.fillStyle = `rgb(${r},${g},${b})`;
    } else {
      const g = 114 + Math.floor(Math.random() * 58);
      const r = 88 + Math.floor(Math.random() * 46);
      const b = 56 + Math.floor(Math.random() * 32);
      gctx.fillStyle = `rgb(${r},${g},${b})`;
    }
    gctx.fillRect(x, y, 2, 3);
  }
  const grass = finalizeTexture(gc, maxAniso, 36, 28);

  // 6. Warm Golden Coastal Sand
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#d9be90';
  sctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = Math.floor(Math.random() * 30) - 15;
    sctx.fillStyle = `rgb(${217 + v},${190 + v},${144 + Math.floor(v * 0.85)})`;
    sctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sand = finalizeTexture(sc, maxAniso, 14, 14);

  // 7. Radial Contact Shadow (for cars)
  const [shc, shctx] = makeCanvas(256, 256);
  const grad = shctx.createRadialGradient(128, 128, 18, 128, 128, 118);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 256, 256);
  const contactShadow = finalizeTexture(shc, maxAniso, 1, 1, false);

  // 8. Modern Coastal Concrete & Balcony Apartment Facade (realistic Aramar mid/high-rise)
  const [fc1, fctx1] = makeCanvas(256, 512);
  fctx1.fillStyle = '#dedbd0';
  fctx1.fillRect(0, 0, 256, 512);
  // Subtle stucco/concrete grain
  for (let i = 0; i < 3200; i++) {
    const v = 188 + Math.floor(Math.random() * 28);
    fctx1.fillStyle = `rgba(${v},${v - 4},${v - 10},0.22)`;
    fctx1.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
  }
  for (let y = 0; y < 512; y += 32) {
    // Slab ledge & soft shadow band under balcony
    fctx1.fillStyle = '#c4c6c2';
    fctx1.fillRect(0, y, 256, 5);
    fctx1.fillStyle = 'rgba(40,42,48,0.28)';
    fctx1.fillRect(0, y + 5, 256, 3);
    for (let x = 14; x < 242; x += 38) {
      const r = Math.random();
      fctx1.fillStyle = r > 0.82 ? '#9daab0' : r > 0.42 ? '#627b8a' : '#384c5a';
      fctx1.fillRect(x - 1, y + 8, 28, 19);
      fctx1.strokeStyle = 'rgba(237,233,219,0.85)';
      fctx1.lineWidth = 1; fctx1.strokeRect(x - 1, y + 8, 28, 19);
      // Thin reflective window mullion & sky sheen
      fctx1.fillStyle = 'rgba(255,244,225,0.22)';
      fctx1.fillRect(x, y + 9, 26, 3);
      fctx1.fillStyle = 'rgba(30,36,42,0.5)';
      fctx1.fillRect(x + 12, y + 9, 2, 17);
      // Subtle balcony railing bar
      fctx1.fillStyle = 'rgba(235,232,226,0.65)';
      fctx1.fillRect(x - 2, y + 23, 30, 2);
    }
  }
  const facadeModern = finalizeTexture(fc1, maxAniso, 1, 1);

  // 8b. Modern Apartment Night Emissive Window Mask (selective warm & cool lit apartments)
  const [fc1e, fctx1e] = makeCanvas(256, 512);
  fctx1e.fillStyle = '#000000';
  fctx1e.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 32) {
    for (let x = 14; x < 242; x += 38) {
      const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      if (h > 0.68) {
        fctx1e.fillStyle = h > 0.94 ? '#8bd5f8' : h > 0.87 ? '#f7cf84' : '#f0b865';
        fctx1e.fillRect(x + 1, y + 10, 24, 15);
        // Thin interior mullion divider so lit panes still show window depth
        fctx1e.fillStyle = 'rgba(0,0,0,0.45)';
        fctx1e.fillRect(x + 12, y + 10, 2, 15);
      }
    }
  }
  const facadeModernEmissive = finalizeTexture(fc1e, maxAniso, 1, 1);

  // 9. Architectural Steel-Blue Curtain-Wall Glass Tower (sunset reflections + warm office glow)
  const [fgc, fgctx] = makeCanvas(256, 512);
  fgctx.fillStyle = '#2d4858';
  fgctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 24) {
    fgctx.fillStyle = '#0f2030';
    fgctx.fillRect(0, y, 256, 3);
    for (let x = 0; x < 256; x += 24) {
      const glow = Math.random();
      fgctx.fillStyle =
        glow > 0.87
          ? '#9eb0b4'
          : glow > 0.74
          ? '#6e9ba9'
          : glow > 0.36
          ? '#3a6479'
          : '#294655';
      fgctx.fillRect(x + 2, y + 4, 20, 18);
      // Subtle sunset horizon reflection diagonal sheen
      fgctx.fillStyle = 'rgba(245,190,142,0.16)';
      fgctx.fillRect(x + 2, y + 4, 7, 18);
      fgctx.fillStyle = 'rgba(255,255,255,0.12)';
      fgctx.fillRect(x + 2, y + 4, 20, 2);
    }
  }
  const facadeGlass = finalizeTexture(fgc, maxAniso, 1, 1);

  // 9b. Glass Tower Night Emissive Window Mask (2000s skyline cyber-cyan, warm office & faint violet accents)
  const [fgce, fgctxe] = makeCanvas(256, 512);
  fgctxe.fillStyle = '#000000';
  fgctxe.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 24) {
    const floorLit = (Math.floor(y / 24) % 5 === 2) ? 0.1 : 0;
    for (let x = 0; x < 256; x += 24) {
      const h = Math.abs(Math.sin(x * 19.31 + y * 53.17) * 29431.71) % 1;
      if (h + floorLit > 0.68) {
        fgctxe.fillStyle =
          h > 0.94
            ? '#6fd4ff'
            : h > 0.89
            ? '#9d8df2'
            : h > 0.84
            ? '#f7c979'
            : '#559dc2';
        fgctxe.fillRect(x + 3, y + 5, 18, 16);
        fgctxe.fillStyle = 'rgba(0,0,0,0.28)';
        fgctxe.fillRect(x + 3, y + 12, 18, 2);
      }
    }
  }
  const facadeGlassEmissive = finalizeTexture(fgce, maxAniso, 1, 1);

  // 10. Colonial Facade (São Jerônimo sun-baked plaster with wood shutters & stone pilasters)
  const [fc2, fctx2] = makeCanvas(256, 256);
  fctx2.fillStyle = '#eee4d4';
  fctx2.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const shade = Math.random() > 0.5 ? 'rgba(130,96,62,0.08)' : 'rgba(255,248,236,0.08)';
    fctx2.fillStyle = shade;
    fctx2.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  // Subtle lower damp weathering & cornice band
  const plinth = fctx2.createLinearGradient(0, 210, 0, 256);
  plinth.addColorStop(0, 'rgba(90,72,56,0)');
  plinth.addColorStop(1, 'rgba(72,58,44,0.28)');
  fctx2.fillStyle = plinth;
  fctx2.fillRect(0, 210, 256, 46);
  // Crisp off-white corner pilasters & frieze trim
  fctx2.fillStyle = 'rgba(250,245,235,0.68)';
  fctx2.fillRect(0, 0, 10, 256);
  fctx2.fillRect(246, 0, 10, 256);
  fctx2.fillRect(0, 0, 256, 12);
  fctx2.fillRect(0, 124, 256, 7);
  for (let x = 28; x < 230; x += 68) {
    // Upper shuttered window
    fctx2.fillStyle = '#4e392a';
    fctx2.fillRect(x - 2, 40, 38, 66);
    fctx2.fillStyle = '#5f6b5a';
    fctx2.fillRect(x - 7, 42, 6, 62);
    fctx2.fillRect(x + 35, 42, 6, 62);
    fctx2.fillStyle = '#e7d0a3';
    fctx2.fillRect(x + 4, 46, 26, 54);
    fctx2.fillStyle = '#4e392a';
    fctx2.fillRect(x + 16, 46, 2, 54);
    fctx2.fillRect(x + 4, 72, 26, 2);
    // Ground doorway with stone lintel
    fctx2.fillStyle = '#3b2d24';
    fctx2.fillRect(x, 148, 34, 78);
    fctx2.fillStyle = '#dcd0be';
    fctx2.fillRect(x - 4, 140, 42, 8);
    fctx2.fillStyle = 'rgba(255,255,255,0.12)';
    fctx2.fillRect(x + 5, 154, 10, 68);
  }
  const facadeColonial = finalizeTexture(fc2, maxAniso, 1, 1);

  // 11. Industrial Warehouse Facade (Imaculada das Pedras)
  const [fc3, fctx3] = makeCanvas(256, 256);
  fctx3.fillStyle = '#6c6862';
  fctx3.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    fctx3.fillStyle = x % 16 === 0 ? 'rgba(255,244,228,0.06)' : 'rgba(0,0,0,0.1)';
    fctx3.fillRect(x, 0, 4, 256);
  }
  for (let x = 16; x < 240; x += 34) {
    fctx3.fillStyle = '#c9c4ba';
    fctx3.fillRect(x, 28, 22, 26);
  }
  fctx3.fillStyle = '#24292e';
  fctx3.fillRect(28, 134, 82, 122);
  fctx3.fillRect(146, 134, 82, 122);
  fctx3.fillStyle = '#c88032';
  fctx3.fillRect(0, 114, 256, 10);
  const facadeIndustrial = finalizeTexture(fc3, maxAniso, 2, 1);

  // 12. Weathered Terracotta Barrel-Tile Roof Texture (authentic Brazilian colonial roofs)
  const [rtc, rtctx] = makeCanvas(256, 256);
  rtctx.fillStyle = '#7e3920';
  rtctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 12) {
      const shade = Math.floor(Math.random() * 34) - 17;
      const r = Math.min(220, Math.max(95, 166 + shade));
      const g = Math.min(140, Math.max(46, 78 + Math.floor(shade * 0.52)));
      const b = Math.min(95, Math.max(24, 42 + Math.floor(shade * 0.42)));
      const tileShade = rtctx.createLinearGradient(x, 0, x + 12, 0);
      tileShade.addColorStop(0, `rgb(${Math.round(r * 0.65)},${Math.round(g * 0.65)},${Math.round(b * 0.65)})`);
      tileShade.addColorStop(0.30, `rgb(${Math.min(255,r+21)},${g+12},${b+8})`);
      tileShade.addColorStop(0.58, `rgb(${r},${g},${b})`);
      tileShade.addColorStop(1, `rgb(${Math.round(r * 0.55)},${Math.round(g * 0.55)},${Math.round(b * 0.55)})`);
      rtctx.fillStyle = tileShade;
      rtctx.fillRect(x + 1, y + 1, 10, 13);
      // Warm sunlit ridge highlight on left edge of barrel tile
      rtctx.fillStyle = 'rgba(255,212,165,0.16)';
      rtctx.fillRect(x + 2, y + 1, 3, 13);
      // Deep overlapping shadow between rows & tile troughs
      rtctx.fillStyle = 'rgba(30,12,6,0.34)';
      rtctx.fillRect(x + 10, y, 2, 16);
      rtctx.fillRect(x, y + 13, 12, 3);
    }
  }
  const roofTerracotta = finalizeTexture(rtc, maxAniso, 2, 2);

  // 13. Urban Plaza / Sidewalk Paver Tile Texture
  const [ptc, ptctx] = makeCanvas(256, 256);
  ptctx.fillStyle = '#474d56';
  ptctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const shade = 68 + Math.floor(Math.random() * 14);
      ptctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
      ptctx.fillRect(x + 2, y + 2, 28, 28);
    }
  }
  const plazaTile = finalizeTexture(ptc, maxAniso, 14, 10);

  // 14. Garage Floor (polished dark concrete grid)
  const [gfc, gfctx] = makeCanvas(512, 512);
  gfctx.fillStyle = '#181c24';
  gfctx.fillRect(0, 0, 512, 512);
  gfctx.strokeStyle = 'rgba(255,255,255,0.07)';
  gfctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    gfctx.beginPath();
    gfctx.moveTo(i, 0);
    gfctx.lineTo(i, 512);
    gfctx.stroke();
    gfctx.beginPath();
    gfctx.moveTo(0, i);
    gfctx.lineTo(512, i);
    gfctx.stroke();
  }
  for (let i = 0; i < 4000; i++) {
    gfctx.fillStyle = 'rgba(255,255,255,0.025)';
    gfctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const garageFloor = finalizeTexture(gfc, maxAniso, 4, 4);

  // 15. On-road glowing Race Route Chevron Arrows (transparent overlay along asphalt centerline)
  const [rcv, rcvCtx] = makeCanvas(256, 256);
  rcvCtx.clearRect(0, 0, 256, 256);
  // Subtle outer amber guide rails
  rcvCtx.fillStyle = 'rgba(245, 158, 11, 0.36)';
  rcvCtx.fillRect(10, 0, 14, 256);
  rcvCtx.fillRect(232, 0, 14, 256);
  // Crisp forward chevrons (pointing +V / forward along UV)
  for (let i = 0; i < 2; i++) {
    const oy = i * 128 + 20;
    rcvCtx.beginPath();
    rcvCtx.moveTo(46, oy + 76);
    rcvCtx.lineTo(128, oy + 14);
    rcvCtx.lineTo(210, oy + 76);
    rcvCtx.lineTo(210, oy + 102);
    rcvCtx.lineTo(128, oy + 40);
    rcvCtx.lineTo(46, oy + 102);
    rcvCtx.closePath();
    rcvCtx.fillStyle = 'rgba(253, 224, 71, 0.88)';
    rcvCtx.fill();
    rcvCtx.strokeStyle = 'rgba(180, 83, 9, 0.9)';
    rcvCtx.lineWidth = 4;
    rcvCtx.stroke();
  }
  const raceChevron = finalizeTexture(rcv, maxAniso, 1, 1);

  // 16. City Block Concrete Sidewalk Texture
  const [swc, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#9aa3af';
  swCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const shade = 142 + Math.floor(Math.random() * 28);
    swCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    swCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  swCtx.strokeStyle = 'rgba(55,65,81,0.28)';
  swCtx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    swCtx.beginPath();
    swCtx.moveTo(i, 0);
    swCtx.lineTo(i, 256);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, i);
    swCtx.lineTo(256, i);
    swCtx.stroke();
  }
  const sidewalk = finalizeTexture(swc, maxAniso, 4, 4);

  // 17. Linear Asphalt Grain Bump Map (tactile road surface sheen under sun/headlights)
  const [abc, abCtx] = makeCanvas(256, 256);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10000; i++) {
    const v = 104 + Math.floor(Math.random() * 52);
    abCtx.fillStyle = `rgb(${v},${v},${v})`;
    abCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = finalizeTexture(abc, maxAniso, 1, 1, true, false);

  // 17b. Wet-Damp Midnight Club 3 Roughness Map (glossy tire grooves & coastal rain-damp sheen)
  const [arc, arCtx] = makeCanvas(256, 256);
  arCtx.fillStyle = 'rgb(142,142,142)';
  arCtx.fillRect(0, 0, 256, 256);
  // Smooth damp tire tracks reflecting neon & streetlights
  const trackGradL = arCtx.createLinearGradient(28, 0, 108, 0);
  trackGradL.addColorStop(0, 'rgba(72,72,72,0)');
  trackGradL.addColorStop(0.5, 'rgba(56,56,56,0.92)');
  trackGradL.addColorStop(1, 'rgba(72,72,72,0)');
  arCtx.fillStyle = trackGradL;
  arCtx.fillRect(28, 0, 80, 256);
  const trackGradR = arCtx.createLinearGradient(148, 0, 228, 0);
  trackGradR.addColorStop(0, 'rgba(72,72,72,0)');
  trackGradR.addColorStop(0.5, 'rgba(56,56,56,0.92)');
  trackGradR.addColorStop(1, 'rgba(72,72,72,0)');
  arCtx.fillStyle = trackGradR;
  arCtx.fillRect(148, 0, 80, 256);
  for (let i = 0; i < 42; i++) {
    const px = 20 + Math.random() * 216;
    const py = Math.random() * 256;
    const rx = 14 + Math.random() * 28;
    const ry = 22 + Math.random() * 44;
    const pg = arCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    pg.addColorStop(0, 'rgba(42,42,42,0.85)');
    pg.addColorStop(1, 'rgba(130,130,130,0)');
    arCtx.fillStyle = pg;
    arCtx.beginPath();
    arCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    arCtx.fill();
  }
  const asphaltRoughness = finalizeTexture(arc, maxAniso, 1, 1, true, false);

  // 17c. Radial Additive Light Bloom Halo Sprite (zero-cost streetlamp & headlight glow)
  const [lhc, lhCtx] = makeCanvas(128, 128);
  const lhGrad = lhCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  lhGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  lhGrad.addColorStop(0.24, 'rgba(255,255,255,0.58)');
  lhGrad.addColorStop(0.6, 'rgba(255,255,255,0.14)');
  lhGrad.addColorStop(1, 'rgba(255,255,255,0)');
  lhCtx.fillStyle = lhGrad;
  lhCtx.fillRect(0, 0, 128, 128);
  const lightHalo = finalizeTexture(lhc, maxAniso, 1, 1, false, true);

  // 18. Seamless Tileable Water Ripple Normal Map (linear Data texture encoded via RGB)
  const wSize = 256;
  const [wnc, wnCtx] = makeCanvas(wSize, wSize);
  const wImg = wnCtx.createImageData(wSize, wSize);
  const wd = wImg.data;
  const heightField = new Float32Array(wSize * wSize);
  for (let y = 0; y < wSize; y++) {
    const vy = (y / wSize) * Math.PI * 2;
    for (let x = 0; x < wSize; x++) {
      const vx = (x / wSize) * Math.PI * 2;
      heightField[y * wSize + x] =
        Math.sin(vx * 3 + vy * 2) * 0.38 +
        Math.sin(vx * 5 - vy * 4 + 1.2) * 0.28 +
        Math.cos(vx * 8 + vy * 7 + 0.5) * 0.18 +
        Math.sin(vx * 13 - vy * 11) * 0.1;
    }
  }
  for (let y = 0; y < wSize; y++) {
    for (let x = 0; x < wSize; x++) {
      const l = heightField[y * wSize + ((x - 1 + wSize) % wSize)];
      const r = heightField[y * wSize + ((x + 1) % wSize)];
      const u = heightField[((y - 1 + wSize) % wSize) * wSize + x];
      const d = heightField[((y + 1) % wSize) * wSize + x];
      const nx = (l - r) * 1.45;
      const ny = (u - d) * 1.45;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * wSize + x) * 4;
      wd[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      wd[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      wd[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      wd[idx + 3] = 255;
    }
  }
  wnCtx.putImageData(wImg, 0, 0);
  const waterNormal = finalizeTexture(wnc, maxAniso, 38, 30, true, false);

  // 19. Twin-Beam Headlight Ground Cone (bright additive projection on dark roads)
  const [hlc, hlCtx] = makeCanvas(256, 256);
  hlCtx.clearRect(0, 0, 256, 256);
  const drawBeam = (baseX: number, topLeftX: number, topRightX: number) => {
    const grad = hlCtx.createLinearGradient(baseX, 256, (topLeftX + topRightX) * 0.5, 0);
    grad.addColorStop(0, 'rgba(255, 252, 236, 0.96)');
    grad.addColorStop(0.28, 'rgba(255, 246, 214, 0.62)');
    grad.addColorStop(0.68, 'rgba(255, 240, 198, 0.22)');
    grad.addColorStop(1, 'rgba(255, 240, 198, 0)');
    hlCtx.fillStyle = grad;
    hlCtx.beginPath();
    hlCtx.moveTo(baseX - 18, 256);
    hlCtx.lineTo(baseX + 18, 256);
    hlCtx.lineTo(topRightX, 0);
    hlCtx.lineTo(topLeftX, 0);
    hlCtx.closePath();
    hlCtx.fill();
  };
  drawBeam(94, 4, 152);
  drawBeam(162, 104, 252);
  const centerWash = hlCtx.createRadialGradient(128, 232, 8, 128, 165, 130);
  centerWash.addColorStop(0, 'rgba(255, 250, 230, 0.55)');
  centerWash.addColorStop(1, 'rgba(255, 240, 198, 0)');
  hlCtx.fillStyle = centerWash;
  hlCtx.fillRect(0, 0, 256, 256);
  const headlightGlow = finalizeTexture(hlc, maxAniso, 1, 1, false, true);

  // 20. Soft photometric underglow: overlapping light washes, no visible rectangular tube/ring.
  const [nuc, nuCtx] = makeCanvas(256, 256);
  const neonPixels = nuCtx.createImageData(256, 256);
  const smoothstep = (lo: number, hi: number, value: number) => {
    const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = Math.abs((x + 0.5) / 128 - 1);
      const v = Math.abs((y + 0.5) / 128 - 1);
      const side = Math.exp(-Math.pow((u - 0.40) / 0.24, 2)) * Math.exp(-Math.pow(v / 0.74, 6));
      const end = 0.40 * Math.exp(-Math.pow((v - 0.49) / 0.26, 2)) * Math.exp(-Math.pow(u / 0.58, 4));
      const center = 0.12 * Math.exp(-u * u * 6 - v * v * 3);
      const edge = (1 - smoothstep(0.65, 1, u)) * (1 - smoothstep(0.68, 1, v));
      const alpha = Math.min(0.84, (side * 0.76 + end + center)) * edge;
      const k = (y * 256 + x) * 4;
      neonPixels.data[k] = neonPixels.data[k + 1] = neonPixels.data[k + 2] = 255;
      neonPixels.data[k + 3] = Math.round(alpha * 255);
    }
  }
  nuCtx.putImageData(neonPixels, 0, 0);
  const neonUnderglow = finalizeTexture(nuc, maxAniso, 1, 1, false, true);

  return {
    asphalt,
    asphaltPlain,
    highway,
    cobble,
    cobblePlain,
    runway,
    dirt,
    dirtPlain,
    grass,
    sand,
    contactShadow,
    facadeModern,
    facadeModernEmissive,
    facadeGlass,
    facadeGlassEmissive,
    facadeColonial,
    facadeIndustrial,
    roofTerracotta,
    plazaTile,
    garageFloor,
    raceChevron,
    sidewalk,
    asphaltBump,
    asphaltRoughness,
    lightHalo,
    waterNormal,
    headlightGlow,
    neonUnderglow,
    dispose() {
      asphalt.dispose();
      asphaltPlain.dispose();
      highway.dispose();
      cobble.dispose();
      cobblePlain.dispose();
      runway.dispose();
      dirt.dispose();
      dirtPlain.dispose();
      grass.dispose();
      sand.dispose();
      contactShadow.dispose();
      facadeModern.dispose();
      facadeModernEmissive.dispose();
      facadeGlass.dispose();
      facadeGlassEmissive.dispose();
      facadeColonial.dispose();
      facadeIndustrial.dispose();
      roofTerracotta.dispose();
      plazaTile.dispose();
      garageFloor.dispose();
      raceChevron.dispose();
      sidewalk.dispose();
      asphaltBump.dispose();
      asphaltRoughness.dispose();
      lightHalo.dispose();
      waterNormal.dispose();
      headlightGlow.dispose();
      neonUnderglow.dispose();
    },
  };
}
