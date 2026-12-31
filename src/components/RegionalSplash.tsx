import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  getRegionalDrawSlices, REGIONAL_ATLAS, regionalSettleTime,
  REGIONAL_SPLASH_MS, REGIONAL_SPRITES, type RegionalArtId,
} from '../game/regionalArt';

interface Props {
  active: boolean;
  regionId: RegionalArtId;
}

function RegionCanvas({ atlas, id }: { atlas: HTMLImageElement; id: RegionalArtId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { bounds, label } = REGIONAL_SPRITES[id];
  const width = bounds[2] - bounds[0];
  const height = bounds[3] - bounds[1];
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    for (const { sx, sy, w, h, dx, dy } of getRegionalDrawSlices(id)) {
      ctx.drawImage(atlas, sx, sy, w, h, dx, dy, w, h);
    }
  }, [atlas, id, width, height]);
  return <canvas className="regional-splash-art" ref={ref} width={width} height={height} role="img" aria-label={label} />;
}

/** A region entry is committed only after remaining stable across short
 * boundary crossings. Keep it mounted across menus to avoid repeat banners. */
export function RegionalSplash({ active, regionId }: Props) {
  const [atlas, setAtlas] = useState<HTMLImageElement | null>(null);
  const [shown, setShown] = useState<RegionalArtId | null>(null);
  const lastRegion = useRef<RegionalArtId | null>(null);
  const candidate = active ? regionId : null;

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth === REGIONAL_ATLAS.width && image.naturalHeight === REGIONAL_ATLAS.height) setAtlas(image);
    };
    image.src = `${import.meta.env.BASE_URL}${REGIONAL_ATLAS.path}`;
    return () => { image.onload = null; };
  }, []);

  useEffect(() => {
    if (!active || !candidate || !atlas || candidate === lastRegion.current) return;
    const timer = window.setTimeout(() => {
      lastRegion.current = candidate;
      setShown(candidate);
    }, regionalSettleTime(candidate));
    return () => window.clearTimeout(timer);
  }, [active, atlas, candidate]);

  useEffect(() => {
    if (!active) {
      setShown(null);
      return;
    }
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), REGIONAL_SPLASH_MS);
    return () => window.clearTimeout(timer);
  }, [active, shown]);

  useEffect(() => {
    if (shown === 'se-200' && candidate !== 'se-200') setShown(null);
  }, [shown, candidate]);

  if (!active || !atlas || !shown || (shown === 'se-200' && candidate !== 'se-200')) return null;
  return <div className="regional-splash pointer-events-none" aria-live="polite">
    <RegionCanvas key={shown} id={shown} atlas={atlas} />
  </div>;
}
