/** Keep game UI at native CSS size, and budget only the WebGL framebuffer. */
export const TABLET_GRAPHICS = {
  targetFps: 30,
  pausedFps: 8,
  pixelBudget: 660_000,
  maxPixelRatio: 0.95,
  trafficCount: 22,
  maxAnisotropy: 2,
  drawDistance: 1150,
} as const;

export function isTabletDevice(userAgent: string, width: number, height: number, touchPoints: number): boolean {
  // Samsung A9+ WebView sometimes includes "Mobile" in the UA; accept the
  // model family when exposed, and generic large Android touch viewports.
  if (/SM-X21\d|iPad/i.test(userAgent)) return true;
  if (/iPhone|iPod/i.test(userAgent)) return false;
  if (/Android/i.test(userAgent)) return Math.min(width, height) >= 600 || !/Mobile/i.test(userAgent);
  return touchPoints > 1 && Math.min(width, height) >= 600;
}

export function tabletPixelRatio(width: number, height: number, dpr: number, scale = 1): number {
  const pixels = Math.max(1, width * height);
  return Math.min(Math.max(0.1, dpr || 1), TABLET_GRAPHICS.maxPixelRatio, Math.sqrt(TABLET_GRAPHICS.pixelBudget / pixels)) *
    Math.max(0.65, Math.min(1, scale));
}

/** Slow-frame hysteresis prevents the resolution from jumping every frame. */
export class TabletRenderBudget {
  scale = 1;
  private duration = 0;
  private frames = 0;
  private slowFrames = 0;
  private goodWindows = 0;

  resetSamples(): void {
    this.duration = 0;
    this.frames = 0;
    this.slowFrames = 0;
    this.goodWindows = 0;
  }

  sample(deltaMs: number): boolean {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0 || deltaMs > 300) {
      this.resetSamples();
      return false;
    }
    this.duration += deltaMs;
    this.frames++;
    if (deltaMs > 41) this.slowFrames++;
    if (this.duration < 2000) return false;

    const avg = this.duration / this.frames;
    const slow = this.slowFrames / this.frames;
    const previous = this.scale;
    if (avg > 39 || slow > 0.3) {
      this.scale = Math.max(0.65, Math.round((this.scale - 0.1) * 100) / 100);
      this.goodWindows = 0;
    } else if (avg <= 35.5 && slow < 0.08) {
      if (++this.goodWindows >= 5) {
        this.scale = Math.min(1, Math.round((this.scale + 0.05) * 100) / 100);
        this.goodWindows = 0;
      }
    } else {
      this.goodWindows = 0;
    }
    this.duration = 0;
    this.frames = 0;
    this.slowFrames = 0;
    return this.scale !== previous;
  }
}
