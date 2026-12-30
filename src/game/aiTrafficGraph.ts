import { ROAD_NETWORK, isInsideAutodromoComplex, type RoadSegment } from './worldLayout';

export interface TrafficNode {
  id: number;
  x: number;
  z: number;
  outEdges: number[];
}

export interface TrafficEdge {
  id: number;
  from: number;
  to: number;
  revEdgeId: number;
  len: number;
  tx: number;
  tz: number;
  /** Right-hand lane normal (-tz, tx) in Three.js XZ with forward = (sin(h), cos(h)) */
  nx: number;
  nz: number;
  laneOffset: number;
  maxSpeed: number;
  width: number;
  tier: RoadSegment['tier'];
  isBridge: boolean;
  roadId: string;
}

export interface RoamRegionPreference {
  x: number;
  z: number;
  maxRadius: number;
}

export interface TrafficRoadGraph {
  nodes: TrafficNode[];
  edges: TrafficEdge[];
  totalLength: number;
  /** Weighted random pick of a next edge at the end of `edgeIdx` (avoids instant U-turns unless dead end). */
  pickNextEdge(edgeIdx: number, preferRegion?: RoamRegionPreference): number;
  /** Pick a spawn edge weighted by length, optionally filtered by a predicate. */
  pickRandomEdge(filter?: (e: TrafficEdge) => boolean): number;
  /** Pick a random edge whose midpoint sits within [minR, maxR] around (x, z). Returns -1 if none found. */
  pickEdgeInRing(cx: number, cz: number, minR: number, maxR: number, filter?: (e: TrafficEdge) => boolean): number;
  /** Find nearest directed edge + parameter t in [0,1], preferring edges aligned with `heading` if given. */
  findNearestEdge(x: number, z: number, heading?: number): { edgeIdx: number; t: number; dist: number };
  /** Evaluate right-hand lane world position (x, z) along an edge at parameter t in [0, 1]. */
  sampleEdgeLane(edgeIdx: number, t: number, laneShift?: number): { x: number; z: number };
}

const NODE_MERGE_DIST = 11.5;
const CELL_SIZE = 24;

function tierMaxSpeed(road: RoadSegment): number {
  if (road.tier === 'highway') return 22.5;
  if (road.isBridge) return 16.5;
  if (road.tier === 'primary') return 14.5;
  if (road.tier === 'secondary') return 13.0;
  if (road.tier === 'local') return 11.5;
  return 10.2; // dirt
}

function tierLaneOffset(road: RoadSegment): number {
  if (road.tier === 'highway') return 5.2;
  if (road.isBridge) return 3.4;
  return Math.min(4.2, Math.max(2.0, road.width * 0.25));
}

function makeSeededHash(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function buildTrafficRoadGraph(): TrafficRoadGraph {
  const nodes: TrafficNode[] = [];
  const edges: TrafficEdge[] = [];
  const cellMap = new Map<string, number[]>();
  const undirectedEdgeSet = new Set<string>();

  const registerNodeInGrid = (id: number, x: number, z: number) => {
    const cx = Math.floor(x / CELL_SIZE);
    const cz = Math.floor(z / CELL_SIZE);
    const key = `${cx},${cz}`;
    let list = cellMap.get(key);
    if (!list) {
      list = [];
      cellMap.set(key, list);
    }
    list.push(id);
  };

  const getOrCreateNode = (x: number, z: number): number => {
    const cx = Math.floor(x / CELL_SIZE);
    const cz = Math.floor(z / CELL_SIZE);
    let bestId = -1;
    let bestDist = NODE_MERGE_DIST;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = cellMap.get(`${cx + dx},${cz + dz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const nid = list[i];
          const n = nodes[nid];
          const d = Math.hypot(n.x - x, n.z - z);
          if (d < bestDist) {
            bestDist = d;
            bestId = nid;
          }
        }
      }
    }
    if (bestId !== -1) return bestId;
    const id = nodes.length;
    nodes.push({ id, x, z, outEdges: [] });
    registerNodeInGrid(id, x, z);
    return id;
  };

  const drivableRoads = ROAD_NETWORK.filter(
    (r) => r.tier !== 'runway' && r.tier !== 'racetrack' && r.id !== 'acesso-autodromo'
  );

  // Never allow NPC traffic inside Autódromo race complex or onto the Airport runway
  const isBlockedForTraffic = (x: number, z: number): boolean => {
    if (isInsideAutodromoComplex(x, z)) return true;
    // Airport runway centerline (-560, 700) -> (-125, 830)
    const rax = -560;
    const raz = 700;
    const rbx = -125;
    const rbz = 830;
    const dx = rbx - rax;
    const dz = rbz - raz;
    const t = Math.max(0, Math.min(1, ((x - rax) * dx + (z - raz) * dz) / (dx * dx + dz * dz)));
    const distRunway = Math.hypot(x - (rax + dx * t), z - (raz + dz * t));
    return distRunway < 20;
  };

  // Collect raw segments with road metadata so we can split crossings cleanly
  interface RawSeg {
    ax: number;
    az: number;
    bx: number;
    bz: number;
    road: RoadSegment;
    splits: number[]; // parametric t in (0, 1)
  }

  const rawSegs: RawSeg[] = [];
  for (let r = 0; r < drivableRoads.length; r++) {
    const road = drivableRoads[r];
    const pts = road.smoothPoints;
    if (pts.length < 2) continue;
    const segCount = road.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (Math.hypot(b.x - a.x, b.z - a.z) < 2.2) continue;
      rawSegs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, road, splits: [] });
    }
  }

  // Spatial hash for segment intersection splitting (guarantees every crossing & T-junction connects!)
  const SEG_CELL = 48;
  const segGrid = new Map<string, number[]>();
  for (let i = 0; i < rawSegs.length; i++) {
    const s = rawSegs[i];
    const cx0 = Math.floor((Math.min(s.ax, s.bx) - 10) / SEG_CELL);
    const cx1 = Math.floor((Math.max(s.ax, s.bx) + 10) / SEG_CELL);
    const cz0 = Math.floor((Math.min(s.az, s.bz) - 10) / SEG_CELL);
    const cz1 = Math.floor((Math.max(s.az, s.bz) + 10) / SEG_CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let list = segGrid.get(key);
        if (!list) {
          list = [];
          segGrid.set(key, list);
        }
        list.push(i);
      }
    }
  }

  const testedPairs = new Set<string>();
  const addSplit = (s: RawSeg, t: number) => {
    if (t <= 0.06 || t >= 0.94) return;
    for (let i = 0; i < s.splits.length; i++) {
      if (Math.abs(s.splits[i] - t) < 0.08) return;
    }
    s.splits.push(t);
  };

  segGrid.forEach((list) => {
    for (let ii = 0; ii < list.length; ii++) {
      const i = list[ii];
      const s1 = rawSegs[i];
      const d1x = s1.bx - s1.ax;
      const d1z = s1.bz - s1.az;
      const len1Sq = d1x * d1x + d1z * d1z;
      for (let jj = ii + 1; jj < list.length; jj++) {
        const j = list[jj];
        const s2 = rawSegs[j];
        if (s1.road.id === s2.road.id) continue;
        // Do not connect elevated bridges directly to surface roads mid-span
        if (s1.road.isBridge !== s2.road.isBridge) continue;
        const pKey = i < j ? `${i},${j}` : `${j},${i}`;
        if (testedPairs.has(pKey)) continue;
        testedPairs.add(pKey);

        const d2x = s2.bx - s2.ax;
        const d2z = s2.bz - s2.az;
        const denom = d1x * d2z - d1z * d2x;
        if (Math.abs(denom) > 1e-4) {
          const rx = s2.ax - s1.ax;
          const rz = s2.az - s1.az;
          const t = (rx * d2z - rz * d2x) / denom;
          const u = (rx * d1z - rz * d1x) / denom;
          if (t >= 0.03 && t <= 0.97 && u >= 0.03 && u <= 0.97) {
            addSplit(s1, t);
            addSplit(s2, u);
            continue;
          }
        }

        // T-junction proximity snap: endpoint of s2 close to interior of s1 (and vice versa)
        const snapEnd = (px: number, pz: number, target: RawSeg, tLenSq: number, tx: number, tz: number) => {
          const t = Math.max(0, Math.min(1, ((px - target.ax) * tx + (pz - target.az) * tz) / tLenSq));
          if (t <= 0.06 || t >= 0.94) return;
          const cx = target.ax + tx * t;
          const cz = target.az + tz * t;
          if (Math.hypot(px - cx, pz - cz) < 9.5) {
            addSplit(target, t);
          }
        };
        const len2Sq = d2x * d2x + d2z * d2z;
        snapEnd(s2.ax, s2.az, s1, len1Sq, d1x, d1z);
        snapEnd(s2.bx, s2.bz, s1, len1Sq, d1x, d1z);
        snapEnd(s1.ax, s1.az, s2, len2Sq, d2x, d2z);
        snapEnd(s1.bx, s1.bz, s2, len2Sq, d2x, d2z);
      }
    }
  });

  const addUndirected = (aId: number, bId: number, road: RoadSegment) => {
    if (aId === bId) return;
    const key = makeSeededHash(aId, bId);
    if (undirectedEdgeSet.has(key)) return;

    const a = nodes[aId];
    const b = nodes[bId];
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    if (isBlockedForTraffic(a.x, a.z) || isBlockedForTraffic(b.x, b.z) || isBlockedForTraffic(mx, mz)) {
      return;
    }
    undirectedEdgeSet.add(key);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 2.5) return;
    const tx = dx / len;
    const tz = dz / len;
    const maxSpeed = tierMaxSpeed(road);
    const laneOffset = tierLaneOffset(road);

    const fwdId = edges.length;
    const revId = fwdId + 1;
    edges.push({
      id: fwdId,
      from: aId,
      to: bId,
      revEdgeId: revId,
      len,
      tx,
      tz,
      nx: -tz,
      nz: tx,
      laneOffset,
      maxSpeed,
      width: road.width,
      tier: road.tier,
      isBridge: Boolean(road.isBridge),
      roadId: road.id,
    });
    edges.push({
      id: revId,
      from: bId,
      to: aId,
      revEdgeId: fwdId,
      len,
      tx: -tx,
      tz: -tz,
      nx: tz,
      nz: -tx,
      laneOffset,
      maxSpeed,
      width: road.width,
      tier: road.tier,
      isBridge: Boolean(road.isBridge),
      roadId: road.id,
    });
    a.outEdges.push(fwdId);
    b.outEdges.push(revId);
  };

  for (let i = 0; i < rawSegs.length; i++) {
    const s = rawSegs[i];
    if (s.splits.length === 0) {
      addUndirected(getOrCreateNode(s.ax, s.az), getOrCreateNode(s.bx, s.bz), s.road);
    } else {
      s.splits.sort((a, b) => a - b);
      let prevId = getOrCreateNode(s.ax, s.az);
      for (let k = 0; k < s.splits.length; k++) {
        const t = s.splits[k];
        const px = s.ax + (s.bx - s.ax) * t;
        const pz = s.az + (s.bz - s.az) * t;
        const curId = getOrCreateNode(px, pz);
        addUndirected(prevId, curId, s.road);
        prevId = curId;
      }
      addUndirected(prevId, getOrCreateNode(s.bx, s.bz), s.road);
    }
  }

  // Build coarse spatial hash for fast findNearestEdge lookups
  const edgeGrid = new Map<string, number[]>();
  const EDGE_CELL = 64;
  let totalLength = 0;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    totalLength += e.len;
    const a = nodes[e.from];
    const b = nodes[e.to];
    const cx0 = Math.floor((Math.min(a.x, b.x) - 20) / EDGE_CELL);
    const cx1 = Math.floor((Math.max(a.x, b.x) + 20) / EDGE_CELL);
    const cz0 = Math.floor((Math.min(a.z, b.z) - 20) / EDGE_CELL);
    const cz1 = Math.floor((Math.max(a.z, b.z) + 20) / EDGE_CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let list = edgeGrid.get(key);
        if (!list) {
          list = [];
          edgeGrid.set(key, list);
        }
        list.push(i);
      }
    }
  }

  const pickNextEdge = (edgeIdx: number, preferRegion?: RoamRegionPreference): number => {
    const cur = edges[edgeIdx];
    if (!cur) return 0;
    const node = nodes[cur.to];
    if (!node || node.outEdges.length === 0) return edgeIdx;

    const candidates: number[] = [];
    for (let i = 0; i < node.outEdges.length; i++) {
      const candId = node.outEdges[i];
      if (candId !== cur.revEdgeId) candidates.push(candId);
    }
    // Dead-end road: perform clean U-turn onto reverse edge
    if (candidates.length === 0) {
      return cur.revEdgeId;
    }
    if (candidates.length === 1) {
      return candidates[0];
    }

    let totalWeight = 0;
    const weights: number[] = new Array(candidates.length);
    for (let i = 0; i < candidates.length; i++) {
      const cand = edges[candidates[i]];
      const dot = cur.tx * cand.tx + cur.tz * cand.tz;

      // Balanced natural weights: straight flows nicely, yet ~55%+ chance to turn at 4-way crossroads!
      let w =
        dot > 0.78
          ? 1.5
          : dot > 0.25
          ? 1.32
          : dot > -0.35
          ? 1.18
          : 0.28;

      // Slight continuity bias so highways stay busy while cars still exit into every city
      if (cand.roadId === cur.roadId) w *= 1.25;
      if (cur.tier === 'highway' && cand.tier === 'dirt') w *= 0.45;

      // Optional home-region pull (keeps roaming bosses & patrol cops exploring their district randomly)
      if (preferRegion) {
        const dest = nodes[cand.to];
        const curDist = Math.hypot(node.x - preferRegion.x, node.z - preferRegion.z);
        const nextDist = Math.hypot(dest.x - preferRegion.x, dest.z - preferRegion.z);
        if (curDist > preferRegion.maxRadius) {
          w *= nextDist < curDist ? 6.5 : 0.08;
        } else if (curDist > preferRegion.maxRadius * 0.78) {
          w *= nextDist < curDist ? 2.4 : 0.45;
        }
        // Keep street bosses on paved roads rather than deep dirt trails
        if (cand.tier === 'dirt') w *= 0.18;
      }

      weights[i] = w;
      totalWeight += w;
    }

    let r = Math.random() * totalWeight;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  };

  const pickRandomEdge = (filter?: (e: TrafficEdge) => boolean): number => {
    let poolLen = 0;
    const pool: number[] = [];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (filter && !filter(e)) continue;
      pool.push(i);
      poolLen += e.len;
    }
    if (pool.length === 0) return Math.floor(Math.random() * Math.max(1, edges.length));
    let r = Math.random() * poolLen;
    for (let i = 0; i < pool.length; i++) {
      const idx = pool[i];
      r -= edges[idx].len;
      if (r <= 0) return idx;
    }
    return pool[pool.length - 1];
  };

  const ringVisitedStamp = new Int32Array(edges.length);
  let ringStampCounter = 1;

  const pickEdgeInRing = (
    cx: number,
    cz: number,
    minR: number,
    maxR: number,
    filter?: (e: TrafficEdge) => boolean
  ): number => {
    if (edges.length === 0) return -1;
    const minRSq = minR * minR;
    const maxRSq = maxR * maxR;
    for (let attempt = 0; attempt < 22; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = minR + Math.random() * (maxR - minR);
      const sx = cx + Math.cos(ang) * rad;
      const sz = cz + Math.sin(ang) * rad;
      const gx = Math.floor(sx / EDGE_CELL);
      const gz = Math.floor(sz / EDGE_CELL);
      const list = edgeGrid.get(`${gx},${gz}`);
      if (!list || list.length === 0) continue;
      const candIdx = list[Math.floor(Math.random() * list.length)];
      const e = edges[candIdx];
      if (filter && !filter(e)) continue;
      const a = nodes[e.from];
      const b = nodes[e.to];
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const dSq = (mx - cx) * (mx - cx) + (mz - cz) * (mz - cz);
      if (dSq >= minRSq && dSq <= maxRSq) return candIdx;
    }

    // Fallback spatial scan for coastal/corner areas where random angles hit water or mountains
    const gx0 = Math.floor((cx - maxR) / EDGE_CELL);
    const gx1 = Math.floor((cx + maxR) / EDGE_CELL);
    const gz0 = Math.floor((cz - maxR) / EDGE_CELL);
    const gz1 = Math.floor((cz + maxR) / EDGE_CELL);
    const stamp = ringStampCounter++;
    const ringMatches: number[] = [];
    const innerFallbackMatches: number[] = [];

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const list = edgeGrid.get(`${gx},${gz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const idx = list[i];
          if (ringVisitedStamp[idx] === stamp) continue;
          ringVisitedStamp[idx] = stamp;
          const e = edges[idx];
          if (filter && !filter(e)) continue;
          const a = nodes[e.from];
          const b = nodes[e.to];
          const mx = (a.x + b.x) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          const dSq = (mx - cx) * (mx - cx) + (mz - cz) * (mz - cz);
          if (dSq <= maxRSq) {
            if (dSq >= minRSq) {
              ringMatches.push(idx);
            } else if (dSq >= 1600) {
              innerFallbackMatches.push(idx);
            }
          }
        }
      }
    }

    if (ringMatches.length > 0) {
      return ringMatches[Math.floor(Math.random() * ringMatches.length)];
    }
    if (innerFallbackMatches.length > 0) {
      return innerFallbackMatches[Math.floor(Math.random() * innerFallbackMatches.length)];
    }
    return -1;
  };

  const findNearestEdge = (x: number, z: number, heading?: number): { edgeIdx: number; t: number; dist: number } => {
    const cx = Math.floor(x / EDGE_CELL);
    const cz = Math.floor(z / EDGE_CELL);
    const hx = heading !== undefined ? Math.sin(heading) : 0;
    const hz = heading !== undefined ? Math.cos(heading) : 0;

    let bestIdx = 0;
    let bestT = 0;
    let bestScore = Infinity;
    let bestDist = Infinity;

    const searchRadius = (rad: number) => {
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          const list = edgeGrid.get(`${cx + dx},${cz + dz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const eIdx = list[i];
            const e = edges[eIdx];
            const a = nodes[e.from];
            const b = nodes[e.to];
            const abx = b.x - a.x;
            const abz = b.z - a.z;
            const lenSq = abx * abx + abz * abz || 1;
            const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
            const px = a.x + abx * t;
            const pz = a.z + abz * t;
            const dist = Math.hypot(x - px, z - pz);
            // Soft heading bias picks the matching lane/direction when snapped onto a road
            const alignPenalty = heading !== undefined ? (1 - (hx * e.tx + hz * e.tz)) * 4.5 : 0;
            const score = dist + alignPenalty;
            if (score < bestScore) {
              bestScore = score;
              bestDist = dist;
              bestIdx = eIdx;
              bestT = t;
            }
          }
        }
      }
    };

    searchRadius(1);
    if (bestDist === Infinity) searchRadius(3);
    if (bestDist === Infinity) {
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const a = nodes[e.from];
        const dist = Math.hypot(x - a.x, z - a.z);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
          bestT = 0;
        }
      }
    }
    return { edgeIdx: bestIdx, t: bestT, dist: bestDist };
  };

  const sampleEdgeLane = (edgeIdx: number, t: number, laneShift = 0): { x: number; z: number } => {
    const e = edges[edgeIdx];
    const a = nodes[e.from];
    const b = nodes[e.to];
    const cl = Math.max(0, Math.min(1, t));
    const offset = e.laneOffset + laneShift;
    return {
      x: a.x + (b.x - a.x) * cl + e.nx * offset,
      z: a.z + (b.z - a.z) * cl + e.nz * offset,
    };
  };

  return {
    nodes,
    edges,
    totalLength,
    pickNextEdge,
    pickRandomEdge,
    pickEdgeInRing,
    findNearestEdge,
    sampleEdgeLane,
  };
}
