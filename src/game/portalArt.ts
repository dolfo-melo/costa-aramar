import * as THREE from 'three';
import type { CityZone } from './worldLayout';

/** Original user-provided entrance/exit graphic. Only the central plate is
 * mapped to the sign; the illustrated legs and lamps become real 3D parts. */
export const PORTAL_ATLAS = {
  path: 'assets/regions/city-portals.png',
  width: 1774,
  height: 887,
} as const;

export type PortalSide = 'entry' | 'exit';
type Rect = readonly [left: number, top: number, right: number, bottom: number];

// Tight plate crops in source pixels. The nearby posts, lamp silhouettes and
// adjacent row artwork are deliberately excluded.
export const PORTAL_PLATES = {
  aramar: {
    entry: [121, 40, 817, 212],
    exit: [958, 40, 1659, 212],
  },
  'sao-jeronimo': {
    entry: [117, 259, 815, 430],
    exit: [965, 259, 1663, 430],
  },
  imaculada: {
    entry: [103, 468, 812, 644],
    exit: [963, 468, 1675, 644],
  },
  'barra-mangues': {
    entry: [100, 680, 813, 870],
    exit: [961, 680, 1669, 870],
  },
} as const satisfies Record<CityZone['id'], Record<PortalSide, Rect>>;

export function portalPlateAspect(city: CityZone['id'], side: PortalSide): number {
  const [l, t, r, b] = PORTAL_PLATES[city][side];
  return (r - l) / (b - t);
}

/** Plane geometry keeps the source aspect ratio and correct reading direction
 * on each independently oriented face. Half-texel inset prevents bleed. */
export function createPortalPlateGeometry(city: CityZone['id'], side: PortalSide): THREE.PlaneGeometry {
  const [l, t, r, b] = PORTAL_PLATES[city][side];
  const geometry = new THREE.PlaneGeometry(1, 1 / portalPlateAspect(city, side));
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = (l + .5 + uv.getX(i) * (r - l - 1)) / PORTAL_ATLAS.width;
    const v = 1 - (b - .5 - uv.getY(i) * (b - t - 1)) / PORTAL_ATLAS.height;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geometry;
}

/** One atlas and one material for all 26 signs. A steady backlit surface
 * keeps the original colors readable at night without 78 dynamic lights. */
export function createPortalArtMaterial(
  track: <T extends { dispose: () => void }>(resource: T) => T,
  onReady: () => void,
  onError: () => void,
): THREE.MeshBasicMaterial {
  let active = true;
  track({ dispose() { active = false; } });
  const tex = track(new THREE.TextureLoader().load(
    `${import.meta.env?.BASE_URL ?? '/'}${PORTAL_ATLAS.path}`,
    loaded => {
      if (!active) { loaded.dispose(); return; }
      if (loaded.image?.width === PORTAL_ATLAS.width && loaded.image?.height === PORTAL_ATLAS.height) onReady();
      else onError();
    },
    undefined,
    () => { if (active) onError(); },
  ));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return track(new THREE.MeshBasicMaterial({
    map: tex,
    alphaTest: .2,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    toneMapped: false,
  }));
}
