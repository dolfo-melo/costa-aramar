/** Keep existing geographic coverage and symbol size; the higher backing-store
 * resolution is independent of the 3D renderer and CSS map dimensions. */
export const MINIMAP_VIEW = { width: 196, height: 152, pixelRatio: 2, scale: .24 } as const;

/** Crop the shared baked world canvas to visible pixels only. All arguments
 * and output coordinates are logical minimap pixels (not device pixels). */
export function minimapVisibleCrop(
  sourceWidth: number, sourceHeight: number, drawX: number, drawY: number, ratio: number,
) {
  const { width, height } = MINIMAP_VIEW;
  const sx = Math.max(0, (-width / 2 - drawX) / ratio);
  const sy = Math.max(0, (-height / 2 - drawY) / ratio);
  const right = Math.min(sourceWidth, (width / 2 - drawX) / ratio);
  const bottom = Math.min(sourceHeight, (height / 2 - drawY) / ratio);
  if (right <= sx || bottom <= sy) return null;
  const sw = right - sx, sh = bottom - sy;
  return { sx, sy, sw, sh, dx: drawX + sx * ratio, dy: drawY + sy * ratio, dw: sw * ratio, dh: sh * ratio };
}
