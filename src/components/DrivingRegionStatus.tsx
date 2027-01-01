import { memo } from 'react';
import type { RegionalArtId } from '../game/regionalArt';

interface DrivingRegionStatusProps {
  regionId: RegionalArtId;
  location: string;
  credits: number;
  surface?: string;
}

/** Region-specific lettering inspired by the user's graffiti, without
 * shrinking long names into an ellipsis or baking them into an image. */
export const DrivingRegionStatus = memo(function DrivingRegionStatus({
  regionId, location, credits, surface,
}: DrivingRegionStatusProps) {
  const [name, ...detail] = location.split(' · ');
  return (
    <div className="driving-region-status" data-region={regionId} aria-label={`${location} · Saldo R$ ${credits.toLocaleString('pt-BR')}`}>
      <div className="driving-region-name" title={location}>{name}</div>
      {detail.length > 0 && <div className="driving-region-detail">{detail.join(' · ')}</div>}
      <div className="driving-region-balance">
        {surface && <span className="driving-region-surface">{surface}</span>}
        <span className="driving-region-money"><span>R$</span> {credits.toLocaleString('pt-BR')}</span>
      </div>
    </div>
  );
});
