import React from 'react';

/**
 * Barrier drawing for the lane cards: a post with a status lamp and a boom
 * that lies across the lane when closed and stands up when open.
 *
 * The open boom is shortened while it rises: a full-width boom turned 45°
 * left the box (it clips its overflow) and only a small green stub showed.
 */
export const BarrierArm: React.FC<{ open: boolean }> = ({ open }) => (
  <div className="h-24 relative rounded-xl overflow-hidden bg-slate-900">
    {/* Road line */}
    <div className="absolute left-0 right-0 bottom-3 h-px bg-white/10" />

    {/* Post with status lamp */}
    <div className="absolute left-4 bottom-3 w-5 h-10 bg-amber-500 rounded-sm shadow-md flex items-start justify-center pt-1.5 z-10">
      <div
        className={`w-2.5 h-2.5 rounded-full transition-colors duration-300 ${
          open ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80' : 'bg-rose-500'
        }`}
      />
    </div>

    {/* Boom: pivots at the top of the post */}
    <div
      className="absolute left-[34px] bottom-[42px] h-2.5 rounded-r-md origin-left transition-all duration-700 ease-in-out"
      style={{
        width: open ? '40px' : 'calc(100% - 50px)',
        transform: open ? 'rotate(-80deg)' : 'rotate(0deg)',
        backgroundImage: 'repeating-linear-gradient(45deg, #ef4444, #ef4444 15px, #ffffff 15px, #ffffff 30px)',
      }}
    />

    <span
      className={`absolute right-3 bottom-4 text-[11px] font-bold tracking-wide transition-colors ${
        open ? 'text-emerald-400' : 'text-rose-400'
      }`}
    >
      {open ? 'OCHIQ' : 'YOPIQ'}
    </span>
  </div>
);
