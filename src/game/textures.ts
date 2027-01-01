import { headlightProjectionAlpha } from './headlightProjection';
import * as THREE from 'three';
import { renderSurfacePixels, textureHash, type SurfaceKind, type TextureSize } from './surfaceTextures';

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
  plaster: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  grassYard: THREE.CanvasTexture;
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
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer, anisotropyLimit = 16, size: TextureSize = 512): ProceduralTextureSet {
  const maxAniso = Math.min(anisotropyLimit, renderer.capabilities.getMaxAnisotropy());
  // Preserve legacy facade/road UV layout while rasterizing at a square resolution.
  const worldCanvas = (w = 512, h = w, kind?: SurfaceKind, seed = 73): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const [canvas, ctx] = makeCanvas(size, size);
    if (kind) {
      const img = ctx.createImageData(size, size);
      img.data.set(renderSurfacePixels(kind, size, seed));
      ctx.putImageData(img, 0, 0);
    }
    ctx.scale(size / w, size / h);
    return [canvas, ctx];
  };
  const copy = (source: HTMLCanvasElement, logical = 512): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const [canvas, ctx] = makeCanvas(size, size);
    ctx.drawImage(source, 0, 0);
    ctx.scale(size / logical, size / logical);
    return [canvas, ctx];
  };
  const baked = (kind: SurfaceKind, rx = 1, ry = rx, isColor = true) =>
    finalizeTexture(worldCanvas(512, 512, kind)[0], maxAniso, rx, ry, true, isColor);
  const fadeTrack = (ctx: CanvasRenderingContext2D, center: number, width: number, opacity: number) => {
    const gradient = ctx.createLinearGradient(center-width/2,0,center+width/2,0);
    gradient.addColorStop(0, 'rgba(25,24,23,0)');
    gradient.addColorStop(.5, 'rgba(25,24,23,'+opacity+')');
    gradient.addColorStop(1, 'rgba(25,24,23,0)');
    ctx.fillStyle=gradient; ctx.fillRect(center-width/2,0,width,512);
  };
  const stripe = (ctx: CanvasRenderingContext2D,x:number,y:number,w:number,h:number,color:string) => {
    ctx.fillStyle=color; ctx.fillRect(x,y,w,h);
    // Fine worn paint flecks, which remain consistent in both texture profiles.
    ctx.fillStyle='rgba(55,53,50,.18)';
    for(let i=0;i<Math.ceil(h/3);i++) {
      const px=x+textureHash(i,Math.floor(x+y),20)*w;
      const py=y+textureHash(i,Math.floor(x+y),31)*h;
      ctx.fillRect(px,py,Math.min(1.4,x+w-px),Math.min(1.1,y+h-py));
    }
  };
  const [apc] = worldCanvas(512,512,'asphalt');
  const asphaltPlain = finalizeTexture(apc,maxAniso,2,2);
  const [ac,actx] = copy(apc);
  [130,382].forEach(x=>fadeTrack(actx,x,105,.23));
  stripe(actx,14,0,10,512,'#d9d8cd');
  stripe(actx,488,0,10,512,'#d9d8cd');
  for(let y=0;y<512;y+=128) stripe(actx,250,y+12,12,74,'#d9aa45');
  const asphalt=finalizeTexture(ac,maxAniso);
  const [hc,hctx] = copy(apc);
  [78,193,319,434].forEach(x=>fadeTrack(hctx,x,70,.21));
  stripe(hctx,18,0,12,512,'#e3e2d8');
  stripe(hctx,482,0,12,512,'#e3e2d8');
  stripe(hctx,244,0,8,512,'#d9aa45'); stripe(hctx,260,0,8,512,'#d9aa45');
  for(let y=0;y<512;y+=128) {
    stripe(hctx,132,y+18,6,62,'#dfdfd7');
    stripe(hctx,374,y+18,6,62,'#dfdfd7');
  }
  const highway=finalizeTexture(hc,maxAniso);
  const [cp] = worldCanvas(512,512,'cobble');
  const cobblePlain = finalizeTexture(cp,maxAniso,2,2);
  const [cc,cctx] = copy(cp);
  stripe(cctx,16,0,8,512,'rgba(230,220,198,.46)');
  stripe(cctx,488,0,8,512,'rgba(230,220,198,.46)');
  const cobble = finalizeTexture(cc,maxAniso);
  const [rc,rctx] = copy(apc);
  fadeTrack(rctx,256,115,.24);
  stripe(rctx,20,0,14,512,'#f0f0e8'); stripe(rctx,478,0,14,512,'#f0f0e8');
  for(let y=0;y<512;y+=128) stripe(rctx,246,y+20,20,74,'#f0f0e8');
  const runway=finalizeTexture(rc,maxAniso);
  const [dp]=worldCanvas(512,512,'dirt');
  const dirtPlain=finalizeTexture(dp,maxAniso,2,2);
  const [dc,dctx]=copy(dp);
  [148,364].forEach(x=>fadeTrack(dctx,x,116,.26));
  const verge=dctx.createLinearGradient(0,0,512,0);
  verge.addColorStop(0,'rgba(94,116,62,.65)'); verge.addColorStop(.13,'rgba(94,116,62,0)');
  verge.addColorStop(.87,'rgba(94,116,62,0)'); verge.addColorStop(1,'rgba(94,116,62,.65)');
  dctx.fillStyle=verge; dctx.fillRect(0,0,512,512);
  const dirt=finalizeTexture(dc,maxAniso);
  const grass=baked('grass',220,170);
  // Same source (no duplicated image), independent UV scale for garden plots.
  const grassYard=grass.clone(); grassYard.repeat.set(3,3);
  const sand=baked('sand',46,46);
  const plaster=baked('plaster');
  const metal=baked('metal');
  const bark=baked('bark');
  const foliage=baked('foliage');
  const stone=baked('stone');
  const concrete=baked('concrete');

  let randomIndex=0;
  const random=()=>textureHash(randomIndex++,79,37);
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
  const [fc1, fctx1] = worldCanvas(256, 512, 'plaster', 91);
  for (let y = 0; y < 512; y += 32) {
    // Slab ledge & soft shadow band under balcony
    fctx1.fillStyle = '#c4c6c2';
    fctx1.fillRect(0, y, 256, 5);
    fctx1.fillStyle = 'rgba(40,42,48,0.28)';
    fctx1.fillRect(0, y + 5, 256, 3);
    for (let x = 14; x < 242; x += 38) {
      const r = random();
      const glass = fctx1.createLinearGradient(0,y+8,0,y+27);
      glass.addColorStop(0, r > .64 ? '#98adb4' : '#687f88');
      glass.addColorStop(.45, r > .64 ? '#557482' : '#354d5b');
      glass.addColorStop(1, '#26333a');
      fctx1.fillStyle = '#777b78';
      fctx1.fillRect(x - 3, y + 7, 32, 22);
      fctx1.fillStyle = glass;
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
      fctx1.fillStyle = '#e6e2d8';
      fctx1.fillRect(x - 3, y+28, 32, 2);
      for(let rail=x;rail<x+27;rail+=8) fctx1.fillRect(rail,y+24,.9,4);
    }
  }
  const facadeModern = finalizeTexture(fc1, maxAniso, 1, 1);

  // 8b. Modern Apartment Night Emissive Window Mask (selective warm & cool lit apartments)
  const [fc1e, fctx1e] = worldCanvas(256, 512);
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
  const [fgc, fgctx] = worldCanvas(256, 512);
  fgctx.fillStyle = '#2d4858';
  fgctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 24) {
    fgctx.fillStyle = '#0f2030';
    fgctx.fillRect(0, y, 256, 3);
    for (let x = 0; x < 256; x += 24) {
      const glow = random();
      const pane=fgctx.createLinearGradient(x+2,y+4,x+22,y+22);
      pane.addColorStop(0,glow>.76?'#9aaeb9':'#7597a6');
      pane.addColorStop(.45,glow>.76?'#5b8095':'#3c647b');
      pane.addColorStop(1,'#244655');
      fgctx.fillStyle=pane;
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
  const [fgce, fgctxe] = worldCanvas(256, 512);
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
  const [fc2, fctx2] = worldCanvas(256,256,'plaster',193);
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
    fctx2.fillStyle = '#7f8580';
    fctx2.fillRect(x + 4, 46, 26, 54);
    fctx2.fillStyle = 'rgba(225,218,195,.32)';
    for(let slat=50;slat<100;slat+=5) fctx2.fillRect(x+5,slat,24,1.4);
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
  const [fc3, fctx3] = worldCanvas(256,256,'metal',9);
  fctx3.fillStyle='rgba(75,69,65,.34)'; fctx3.fillRect(0,0,256,256);
  for (let x = 16; x < 240; x += 34) {
    fctx3.fillStyle='#393e40'; fctx3.fillRect(x-2,26,26,30);
    const window= fctx3.createLinearGradient(0,28,0,54);
    window.addColorStop(0,'#9aaeb1'); window.addColorStop(1,'#455d6a');
    fctx3.fillStyle=window; fctx3.fillRect(x,28,22,26);
    fctx3.fillStyle='#7b8180'; fctx3.fillRect(x+10,28,2,26);
  }
  fctx3.fillStyle = '#24292e';
  fctx3.fillRect(28, 134, 82, 122);
  fctx3.fillRect(146, 134, 82, 122);
  fctx3.fillStyle = '#c88032';
  fctx3.fillRect(0, 114, 256, 10);
  const facadeIndustrial = finalizeTexture(fc3, maxAniso, 2, 1);

  const roofTerracotta=baked('terracotta',1,1);
  const plazaTile=baked('pavers',14,10);

  // 14. Garage Floor (polished dark concrete grid)
  const [gfc, gfctx] = worldCanvas(512, 512, 'concrete');
  gfctx.fillStyle = 'rgba(24,28,36,.84)';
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
    gfctx.fillRect(random() * 512, random() * 512, 2, 2);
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

  const sidewalk=baked('pavers',4,4);
  const asphaltBump=baked('bump',1,1,false);

  // 17b. Wet-Damp Midnight Club 3 Roughness Map (glossy tire grooves & coastal rain-damp sheen)
  const [arc, arCtx] = worldCanvas(256, 256);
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
    const px = 20 + random() * 216;
    const py = random() * 256;
    const rx = 14 + random() * 28;
    const ry = 22 + random() * 44;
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
  const wSize = size;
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
        Math.sin(vx * 13 - vy * 11) * 0.10 + Math.sin(vx * 23 + vy * 19) * 0.045;
    }
  }
  for (let y = 0; y < wSize; y++) {
    for (let x = 0; x < wSize; x++) {
      const l = heightField[y * wSize + ((x - 1 + wSize) % wSize)];
      const r = heightField[y * wSize + ((x + 1) % wSize)];
      const u = heightField[((y - 1 + wSize) % wSize) * wSize + x];
      const d = heightField[((y + 1) % wSize) * wSize + x];
      const nx = (l - r) * 1.45 * size / 256;
      const ny = (u - d) * 1.45 * size / 256;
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
  const waterNormal = finalizeTexture(wnc, maxAniso, 112, 92, true, false);

  // 19. Feathered twin-beam ground wash. Both the near edge and side edges
  // reach alpha 0, so the footprint never has a hard horizontal cutoff.
  const [hlc, hlCtx] = makeCanvas(256, 256);
  const beamPixels = hlCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const distance = 1 - y / 255; // bottom texel is at the front bumper
    for (let x = 0; x < 256; x++) {
      const offset = (y * 256 + x) * 4;
      beamPixels.data[offset] = 255;
      beamPixels.data[offset + 1] = 249;
      beamPixels.data[offset + 2] = 233;
      beamPixels.data[offset + 3] = Math.round(headlightProjectionAlpha(x / 255 * 2 - 1, distance) * 255);
    }
  }
  hlCtx.putImageData(beamPixels, 0, 0);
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
    plaster,
    metal,
    bark,
    foliage,
    stone,
    concrete,
    grassYard,
    dispose() {
      plaster.dispose();
      metal.dispose();
      bark.dispose();
      foliage.dispose();
      stone.dispose();
      concrete.dispose();
      grassYard.dispose();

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
