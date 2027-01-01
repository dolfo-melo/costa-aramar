import type { TextureSize } from './surfaceTextures';

export type TextureQuality = 'auto' | '512' | '256';
export const TEXTURE_QUALITY_KEY = 'aramar:world-texture-quality';
export function readTextureQuality(): TextureQuality {
  try {
    const value = localStorage.getItem(TEXTURE_QUALITY_KEY);
    if (value === '512' || value === '256') return value;
  } catch { /* storage can be unavailable in private contexts */ }
  return 'auto';
}
export function writeTextureQuality(value: TextureQuality): boolean {
  try { localStorage.setItem(TEXTURE_QUALITY_KEY, value); return true; }
  catch { return false; }
}
export function resolveTextureSize(quality: TextureQuality, softwareGl: boolean, deviceMemory?: number, maxTextureSize = 512): TextureSize {
  // 512 by default even on tablets. Keep very low-resource devices safe.
  if (maxTextureSize < 512 || quality === '256') return 256;
  if (quality === '512') return 512;
  return softwareGl || (deviceMemory !== undefined && deviceMemory <= 2) ? 256 : 512;
}
