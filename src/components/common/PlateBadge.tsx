import React from 'react';

interface PlateBadgeProps {
  plate: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PlateBadge: React.FC<PlateBadgeProps> = ({ plate, size = 'md', className = '' }) => {
  // Format plate: e.g. "01A777AA" -> region "01", number "A 777 AA"
  const clean = plate?.toUpperCase().replace(/[\s-_]/g, '') || '01A000AA';
  const region = clean.substring(0, 2);
  const rest = clean.substring(2);

  // Split rest if fits pattern: 1 letter + 3 digits + 2 letters
  let formattedRest = rest;
  if (/^[A-Z]\d{3}[A-Z]{2}$/.test(rest)) {
    formattedRest = `${rest[0]} ${rest.substring(1, 4)} ${rest.substring(4)}`;
  }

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
      {/* Uzbekistan Flag Strip / Region code */}
      <div className="flex items-center space-x-1 border-r-2 border-slate-900 pr-1.5 mr-1.5">
        <span className="text-blue-600 font-bold text-[9px] leading-none">UZ</span>
        <span className="font-black text-slate-950">{region}</span>
      </div>

      {/* Main Plate Characters */}
      <span className="tracking-widest font-black text-slate-950">{formattedRest}</span>
    </div>
  );
};
