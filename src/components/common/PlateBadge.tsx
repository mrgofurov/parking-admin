import React from 'react';
import { cleanPlate, formatUzbekRest, isUzbekPlate } from '../../utils/plate';

interface PlateBadgeProps {
  plate: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PlateBadge: React.FC<PlateBadgeProps> = ({ plate, size = 'md', className = '' }) => {
  // Format plate: e.g. "01A777AA" -> region "01", number "A 777 AA"
  const clean = cleanPlate(plate) || '01A000AA';
  const uzbek = isUzbekPlate(clean);
  const region = clean.substring(0, 2);
  const formattedRest = formatUzbekRest(clean.substring(2));

  const sizeClasses = {
    sm: 'text-[11px] h-6 px-1.5',
    md: 'text-xs h-7 px-2',
    lg: 'text-sm h-9 px-3',
  };

  return (
    <div
      className={`inline-flex items-center font-mono font-black tracking-wider bg-white text-slate-900 border-2 border-slate-900 rounded-md shadow-sm select-none ${sizeClasses[size]} ${className}`}
      style={{ fontFamily: "'Courier Prime', monospace, 'Consolas'" }}
    >
      {uzbek ? (
        <>
          {/* Uzbekistan Flag Strip / Region code */}
          <div className="flex items-center space-x-1 border-r-2 border-slate-900 pr-1.5 mr-1.5">
            <span className="text-blue-600 font-bold text-[9px] leading-none">UZ</span>
            <span className="font-black text-slate-950">{region}</span>
          </div>

          {/* Main Plate Characters */}
          <span className="tracking-widest font-black text-slate-950">{formattedRest}</span>
        </>
      ) : (
        // Foreign plate: shown as read
        <span className="tracking-widest font-black text-slate-950">{clean}</span>
      )}
    </div>
  );
};
