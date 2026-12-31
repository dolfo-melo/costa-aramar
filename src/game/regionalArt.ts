import { CITIES, getOccupiedRoadId, getUrbanDistrictAt, isInsideAutodromoComplex } from './worldLayout';

/** Original user-supplied image. One transparent atlas, decoded once for the HUD. */
export const REGIONAL_ATLAS = {
  path: 'assets/regions/regional-graffiti.png',
  width: 1774,
  height: 887,
} as const;

type PixelRect = readonly [left: number, top: number, right: number, bottom: number];
interface RegionalSprite {
  label: string;
  bounds: PixelRect;
  slices: readonly PixelRect[];
}

// The original transparent artwork has irregular rows. Pixel slices follow the
// gaps so drips from a neighboring graphic do not appear on another artwork.
export const REGIONAL_SPRITES = {
  aramar: { label: 'Aramar', bounds: [36, 0, 883, 330], slices: [[36, 0, 883, 322], [250, 322, 310, 330]] },
  'sao-jeronimo': { label: 'São Jerônimo', bounds: [886, 0, 1740, 328], slices: [[886, 0, 1740, 328]] },
  imaculada: { label: 'Imaculada das Pedras', bounds: [14, 321, 875, 616], slices: [[665, 321, 722, 329], [175, 327, 250, 329], [14, 329, 875, 608], [255, 608, 640, 616]] },
  'barra-mangues': { label: 'Barra dos Mangues', bounds: [884, 329, 1774, 602], slices: [[884, 329, 1774, 602]] },
  serra: { label: 'Morro Jerônimo', bounds: [0, 607, 610, 887], slices: [[0, 607, 245, 616], [0, 616, 610, 887]] },
  'se-200': { label: 'Rodovia Circular SE-200', bounds: [610, 610, 1158, 887], slices: [[610, 610, 1158, 887]] },
  rural: { label: 'Zona Rural', bounds: [1158, 601, 1774, 887], slices: [[1158, 601, 1774, 887]] },
} as const satisfies Record<string, RegionalSprite>;

export type RegionalArtId = keyof typeof REGIONAL_SPRITES;

export function regionalAspect(id: RegionalArtId): number {
  const [left, top, right, bottom] = REGIONAL_SPRITES[id].bounds;
  return (right - left) / (bottom - top);
}


export const REGIONAL_SPLASH_MS = 2000;
export const REGIONAL_SETTLE_MS = 300;

export const CIRCULAR_SETTLE_MS = 850;

export interface DrivingRegion {
  id: RegionalArtId;
  label: string;
}

const CITY_NAMES = Object.fromEntries(CITIES.map(city => [city.id, city.name]));
const MORRO_NAME = 'Morro Jerônimo';

/** Shared HUD/banner geofence. Urban territory has priority over any road,
 * including the parts of the loop bordering Aramar's extended coastline. */
export function getDrivingRegionAt(x: number, z: number): DrivingRegion {
  if (isInsideAutodromoComplex(x, z)) return { id: 'aramar', label: 'Autódromo Costa de Aramar' };

  const district = getUrbanDistrictAt(x, z);
  const aramarOrla =
    (z > 915 && z < 985 && x > -280 && x < 660) ||
    (x > 590 && x < 900 && z > 450 && z < 985) ||
    (x > 730 && x < 990 && z >= 220 && z <= 465);
  const aramarSul = x > -380 && x < 610 && z >= 655 && z <= 920;
  if (district) {
    return {
      id: district.cityId,
      label: district.cityId === 'aramar' && (aramarOrla || district.id.includes('orla'))
        ? 'Orla de Aramar' : CITY_NAMES[district.cityId],
    };
  }
  if (aramarOrla || aramarSul) return { id: 'aramar', label: aramarOrla ? 'Orla de Aramar' : 'Aramar' };

  // Outside urban territory only, test the precise road ID, not the nearby
  // road, the surface label, a generic district fallback, or a highway name.
  if (getOccupiedRoadId(x, z) === 'rodovia-circular') {
    return { id: 'se-200', label: 'Rodovia Circular SE-100' };
  }

  if (x < -1280 || (z < -860 && x < -520) ||
    (x < -820 && z < -330 && z > -860)) {
    return { id: 'serra', label: MORRO_NAME };
  }
  if (z < -860 && x >= -520 && x < 420) return { id: 'rural', label: 'Zona Rural · Sertão Norte' };
  if (z < -740 && x >= 420) return { id: 'rural', label: 'Zona Rural · Delta & Barra' };
  if (z > 700 && x > -1060 && x < -380) return { id: 'rural', label: 'Zona Rural · Várzea Sul' };
  if (Math.abs(z + 180) < 170 && x > -480 && x < 580) return { id: 'rural', label: 'Zona Rural · Vale Central' };
  return { id: 'rural', label: 'Zona Rural' };
}

/** A passing crossing must not trigger a full highway entry announcement. */
export function regionalSettleTime(id: RegionalArtId): number {
  return id === 'se-200' ? CIRCULAR_SETTLE_MS : REGIONAL_SETTLE_MS;
}

/** Draw each source slice in its original position within the sprite bounds,
 * keeping the alpha channel and avoiding fragments from adjacent artwork. */
export function getRegionalDrawSlices(id: RegionalArtId) {
  const { bounds, slices } = REGIONAL_SPRITES[id];
  const [left, top] = bounds;
  return slices.map(([x0, y0, x1, y1]) => ({
    sx: x0, sy: y0, w: x1 - x0, h: y1 - y0, dx: x0 - left, dy: y0 - top,
  }));
}
