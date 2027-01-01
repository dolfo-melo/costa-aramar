import { ROAD_NETWORK, WORLD_BOUNDS, getOccupiedRoadId } from './worldLayout';
import type { RegionalArtId } from './regionalArt';

type TerritoryId = Exclude<RegionalArtId, 'se-200'>;
type MapPoint = readonly [x: number, y: number];

// Calibration of the player's annotated overview: map content spans x=0..1260,
// y=13..877. Trace the colored outlines at their center, not their outer stroke.
// Map coordinates are kept here so future territory edits can follow this reference
// independently of building zoning and terrain generation.
const MAP_WIDTH = 1260;
const MAP_TOP = 13;
const MAP_HEIGHT = 864;
const TERRITORIES: ReadonlyArray<{ id: Exclude<TerritoryId, 'rural'>; polygon: readonly MapPoint[] }> = [
  // Light blue — Aramar, the port, airport and racetrack. The southwest
  // beach is explicitly excluded below, even if near the airport.
  { id: 'aramar', polygon: [
    [80,855],[170,770],[238,705],[330,650],[445,582],[570,512],
    [650,480],[770,469],[890,483],[960,512],[1005,560],
    [1067,655],[1045,745],[965,824],[880,877],[553,888],[80,888],
  ] },
  // Yellow — São Jerônimo and its surrounding municipal land.
  { id: 'sao-jeronimo', polygon: [
    [172,310],[250,305],[355,315],[454,315],[507,331],[507,414],
    [514,511],[490,538],[415,574],[336,587],[245,574],[168,549],
    [113,487],[124,406],[135,353],
  ] },
  // Green — Imaculada das Pedras, including its southern extension and
  // the municipality's river bank.
  { id: 'imaculada', polygon: [
    [300,251],[330,129],[395,100],[570,92],[650,100],[725,160],
    [761,245],[793,329],[767,372],[675,424],[586,450],
    [544,440],[533,362],[507,316],[433,315],[366,300],[298,260],
  ] },
  // Black — Barra dos Mangues, marina and Praia do Sol.
  { id: 'barra-mangues', polygon: [
    [795,171],[860,106],[950,73],[1036,98],[1120,142],[1184,186],
    [1211,246],[1190,309],[1142,354],[1081,386],[942,376],
    [850,376],[801,334],[784,264],
  ] },
  // Dark blue — Serra do Jerônimo. Do not extend it into the purple
  // northern farms or the southwest coastal countryside.
  { id: 'serra', polygon: [
    [0,253],[50,211],[137,148],[204,135],[275,146],[321,187],
    [294,236],[240,262],[170,295],[138,365],[123,458],
    [125,533],[154,542],[92,590],[40,565],[16,526],[0,445],
  ] },
];

// Purple — southwest coast, rural beach/village and its access. This
// separate exclusion prevents Aramar's airport/orla from swallowing the beach.
const NORTH_RURAL: readonly MapPoint[] = [
  [0,0],[1260,0],[1260,220],[1220,160],[1140,105],[1025,64],
  [935,56],[855,96],[790,154],[720,117],[650,72],[575,56],
  [470,60],[380,76],[333,112],[280,147],[170,103],[80,106],[0,115],
];
const SOUTHWEST_RURAL: readonly MapPoint[] = [
  [0,579],[95,575],[140,615],[160,680],[198,727],[265,746],
  [382,750],[460,775],[510,810],[550,888],[0,888],
];

function referencePoint(x: number, z: number): MapPoint {
  return [
    (x - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * MAP_WIDTH,
    MAP_TOP + (z - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) * MAP_HEIGHT,
  ];
}

function contains([x,y]: MapPoint, polygon: readonly MapPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax,ay] = polygon[i], [bx,by] = polygon[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

// The unmarked inter-city crossings are municipal territory. Follow the
// actual sampled road and split ownership at half its traveled distance,
// not the middle of its bounding box. Connector endpoints match road direction.
const CONNECTIONS = [
  ['ponte-aramar-jeronimo', 'aramar', 'sao-jeronimo'],
  ['ponte-aramar-imaculada', 'aramar', 'imaculada'],
  ['ponte-aramar-barra', 'aramar', 'barra-mangues'],
  ['estrada-sj-imaculada', 'sao-jeronimo', 'imaculada'],
  ['acesso-sj-se065', 'serra', 'sao-jeronimo'],
  ['acesso-sj-sul-se065', 'serra', 'sao-jeronimo'],
  ['acesso-barra-oeste', 'barra-mangues', 'barra-mangues'],
  ['acesso-imaculada-norte', 'imaculada', 'imaculada'],
  ['acesso-imaculada-oeste', 'imaculada', 'imaculada'],
  ['acesso-aramar-leste-se100', 'aramar', 'aramar'],
] as const satisfies readonly (readonly [string, TerritoryId, TerritoryId])[];

const CONNECTOR_MARGIN = 32; // meters around the centerline, including shoulders
const corridors = CONNECTIONS.map(([roadId, from, to]) => {
  const road = ROAD_NETWORK.find(r => r.id === roadId)!;
  let length = 0;
  const segments = road.smoothPoints.slice(1).map((b, i) => {
    const a = road.smoothPoints[i];
    const segmentLength = Math.hypot(b.x - a.x,b.z - a.z);
    const start = length;
    length += segmentLength;
    return { a, b, segmentLength, start };
  });
  const xs = road.smoothPoints.map(p => p.x), zs = road.smoothPoints.map(p => p.z);
  return {
    roadId, from, to, segments, length,
    minX: Math.min(...xs) - CONNECTOR_MARGIN, maxX: Math.max(...xs) + CONNECTOR_MARGIN,
    minZ: Math.min(...zs) - CONNECTOR_MARGIN, maxZ: Math.max(...zs) + CONNECTOR_MARGIN,
  };
});

function connectionTerritory(x: number, z: number): TerritoryId | null {
  let bestDist = CONNECTOR_MARGIN;
  let result: TerritoryId | null = null;
  for (const c of corridors) {
    if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
    for (const { a,b,segmentLength,start } of c.segments) {
      if (segmentLength === 0) continue;
      const t = Math.max(0, Math.min(1, ((x-a.x)*(b.x-a.x)+(z-a.z)*(b.z-a.z))/(segmentLength*segmentLength)));
      const dist = Math.hypot(x-a.x-t*(b.x-a.x), z-a.z-t*(b.z-a.z));
      if (dist < bestDist) {
        bestDist = dist;
        result = (start + t * segmentLength) < c.length * .5 ? c.from : c.to;
      }
    }
  }
  return result;
}

// Fill small unmarked gaps ONLY between adjacent municipalities. The outer
// countryside stays rural; in a shared gap assign the closest traced boundary.
const NEIGHBORS: readonly (readonly [TerritoryId, TerritoryId])[] = [
  ['aramar','sao-jeronimo'], ['aramar','imaculada'], ['aramar','barra-mangues'],
  ['sao-jeronimo','imaculada'], ['sao-jeronimo','serra'], ['imaculada','barra-mangues'], ['serra','imaculada'],
];
function edgeDistance([x,y]: MapPoint, polygon: readonly MapPoint[]): number {
  let closest = Infinity;
  for (let i=0; i<polygon.length; i++) {
    const [ax,ay] = polygon[i], [bx,by] = polygon[(i+1)%polygon.length];
    const dx = bx-ax, dy = by-ay;
    const t = Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
    closest = Math.min(closest, Math.hypot(x-ax-t*dx,y-ay-t*dy));
  }
  return closest;
}
function nearbyMunicipality(p: MapPoint): TerritoryId | null {
  const distances = new Map<TerritoryId, number>();
  for (const {id,polygon} of TERRITORIES) distances.set(id, edgeDistance(p,polygon));
  let nearest = Infinity;
  let result: TerritoryId | null = null;
  for (const [a,b] of NEIGHBORS) {
    const da = distances.get(a)!, db = distances.get(b)!;
    // At most ~105 world meters from EACH boundary. Not a nearest-city/Voronoi
    // fallback that would color the northern or southern rural zones.
    if (da <= 40 && db <= 40 && Math.min(da,db) < nearest) {
      nearest = Math.min(da,db);
      result = da <= db ? a : b;
    }
  }
  return result;
}

export function getRegionalTerritoryAt(x: number, z: number): RegionalArtId {
  const occupiedRoad = getOccupiedRoadId(x,z);
  // Red — only actual Circular SE-200 pavement (also through municipal land).
  // Crossing roads win the world road lookup when their centerline is closer.
  if (occupiedRoad === 'rodovia-circular') return 'se-200';

  const p = referencePoint(x,z);
  if (occupiedRoad === 'estrada-orla-sudoeste' || occupiedRoad === 'ponte-praia-sudoeste' ||
      contains(p,NORTH_RURAL) || contains(p,SOUTHWEST_RURAL)) return 'rural';

  const connector = connectionTerritory(x,z);
  if (connector) return connector;
  for (const { id, polygon } of TERRITORIES) if (contains(p, polygon)) return id;

  return nearbyMunicipality(p) ?? 'rural';
}
