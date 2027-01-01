// Tileable, deterministic albedo synthesis. All detail is baked once at startup;
// no procedural noise is evaluated in the game's fragment shader.
export type TextureSize = 256 | 512;
export type SurfaceKind = 'asphalt' | 'dirt' | 'grass' | 'sand' | 'cobble' | 'terracotta' |
  'pavers' | 'plaster' | 'metal' | 'bark' | 'foliage' | 'stone' | 'concrete' | 'bump';

const fract = (v: number) => v - Math.floor(v);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function textureHash(x: number, y: number, seed: number) {
  let n = Math.imul(x ^ seed, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function surfaceNoise(u: number, v: number, nx: number, ny: number, seed: number) {
  const x = fract(u) * nx, y = fract(v) * ny;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
  const j = (ix + 1) % nx, k = (iy + 1) % ny;
  const top = textureHash(ix, iy, seed) * (1 - a) + textureHash(j, iy, seed) * a;
  const bottom = textureHash(ix, k, seed) * (1 - a) + textureHash(j, k, seed) * a;
  return top * (1 - b) + bottom * b;
}
export function renderSurfacePixels(kind: SurfaceKind, size: TextureSize, seed = 73) {
  const result = new Uint8ClampedArray(size * size * 4);
  const n = (u: number, v: number, a: number, b: number, s: number) => surfaceNoise(u, v, a, b, seed + s);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size, v = (y + .5) / size;
    const broad = n(u,v,5,5,1) - .5;
    const patch = n(u,v,19,19,2) - .5;
    const detail = n(u,v,75,75,3) - .5;
    const grain = n(u,v,256,256,4) - .5;
    let r = 0, g = 0, b = 0, d = 0;
    switch (kind) {
      case 'asphalt': {
        const aggregate = clamp((detail + .23) * 2) * 9;
        d = broad * 21 + patch * 17 + detail * 28 + grain * 31 + aggregate;
        r=53+d; g=54+d; b=55+d; break;
      }
      case 'dirt': {
        const pebble = detail > .27 ? 18 : 0;
        d = broad*34 + patch*29 + detail*27 + grain*25 + pebble;
        r=145+d; g=115+d*.9; b=88+d*.76; break;
      }
      case 'grass': {
        const dry = clamp(.40 + broad*1.05 + patch*.78);
        const tufts = n(u,v,115,190,8) - .5;
        d = detail*28 + tufts*33 + grain*20;
        r=110+dry*58+d; g=137+dry*17+d; b=65+dry*39+d*.7; break;
      }
      case 'sand':
        d=broad*20+patch*19+grain*30+detail*13;
        r=213+d; g=191+d; b=156+d*.85; break;
      case 'cobble':
      case 'pavers': {
        const stone = kind==='cobble';
        const cols = stone? 18:8, rows = stone? 24:8;
        // Modest edge displacement and staggered stones, with continuous wrap.
        const yy=v*rows + patch*.12;
        const row=Math.floor(yy);
        const xx=u*cols + (stone ? (row&1)*.5 : 0) + detail*.09;
        const cell=Math.floor(xx);
        const a=fract(xx), c=fract(yy);
        const edge=Math.min(a,1-a,c,1-c);
        const mortar=clamp((edge-.025)*22);
        const shade=(textureHash((cell+cols)%cols,(row+rows)%rows,seed+31)-.5)*37;
        const bevel=clamp((a-.04)*18)*clamp((c-.04)*18);
        d=shade+patch*21+grain*32+detail*15-(1-bevel)*22;
        const cr=stone?138:164, cg=stone?131:160, cb=stone?118:152;
        r=69*(1-mortar)+(cr+d)*mortar; g=65*(1-mortar)+(cg+d)*mortar; b=59*(1-mortar)+(cb+d)*mortar;
        break;
      }
      case 'terracotta': {
        const xx=u*24, yy=v*18;
        const a=fract(xx), c=fract(yy);
        const tile=textureHash(Math.floor(xx),Math.floor(yy),seed+20)-.5;
        const bevel=Math.sin(Math.PI*a);
        const overlap=clamp((1-c)*13);
        d=tile*29 + patch*22 + grain*17 + detail*15 + bevel*47 - (1-overlap)*43;
        r=109+d; g=55+d*.65; b=32+d*.48; break;
      }
      case 'plaster':
        d=broad*14+patch*18+detail*15+grain*16;
        r=228+d; g=224+d; b=215+d; break;
      case 'metal': {
        const ridge=Math.sin(u*Math.PI*2*24);
        const streak=n(u,v,70,4,23)-.5;
        d=ridge*30+streak*22+patch*12+grain*14;
        r=190+d; g=191+d; b=187+d; break;
      }
      case 'bark':
        d=(n(u,v,36,6,15)-.5)*67 + (n(u,v,92,26,16)-.5)*27 + grain*24;
        r=174+d; g=151+d; b=126+d; break;
      case 'foliage': {
        const clusters=n(u,v,38,35,15)-.5;
        d=broad*23+patch*28+clusters*53+detail*28+grain*20;
        r=172+d; g=189+d; b=137+d; break;
      }
      case 'stone':
        d=broad*38+patch*31+detail*31+grain*28;
        r=184+d; g=177+d; b=166+d; break;
      case 'concrete':
        d=broad*18+patch*18+detail*15+grain*22;
        r=212+d; g=209+d; b=201+d; break;
      case 'bump':
        d=detail*58+grain*64; r=g=b=128+d; break;
    }
    const i=(y*size+x)*4;
    result[i]=r; result[i+1]=g; result[i+2]=b; result[i+3]=255;
  }
  return result;
}
