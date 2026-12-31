/** Smooth twin-lobe light footprint: transparent at all four texture edges,
 * with a gradual near-field ramp instead of a bright straight bumper line. */
function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function headlightProjectionAlpha(x: number, distance: number): number {
  if (distance <= 0 || distance >= 1 || Math.abs(x) >= 1) return 0;
  const spread = 0.22 + 0.55 * distance;
  const center = 0.19 + 0.09 * distance;
  const lobe = (offset: number) => 1 - smoothstep(0.02, 1, Math.abs(offset) / spread);
  const cross = Math.min(1, lobe(x - center) + lobe(x + center));
  const falloff = smoothstep(0, 0.10, distance) * (1 - smoothstep(0.20, 1, distance));
  const border = 1 - smoothstep(0.78, 1, Math.abs(x));
  return Math.min(0.82, 0.82 * cross * falloff * border);
}

export const PLAYER_HEADLIGHT = {
  reach: 64,
  angle: 0.37,
  penumbra: 1,
  decay: 1.35,
  targetDistance: 32,
  // Root sits slightly above terrain; aim at the road ahead rather than horizon.
  targetHeight: 0.04,
  lensOffset: 0.08,
} as const;
