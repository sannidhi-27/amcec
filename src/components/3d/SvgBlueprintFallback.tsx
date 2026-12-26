import React from 'react';
import { RealisticFloorMap } from '../2d/RealisticFloorMap';

interface SvgBlueprintFallbackProps {
  className?: string;
}

export const SvgBlueprintFallback: React.FC<SvgBlueprintFallbackProps> = ({ className = '' }) => {
  return <RealisticFloorMap className={className} />;
};
