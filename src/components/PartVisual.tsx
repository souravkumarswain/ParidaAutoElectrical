import { useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import type { Part, VisualType } from '../types';

interface PartVisualProps {
  part: Pick<Part, 'name' | 'partNumber' | 'brand' | 'imageUrl' | 'visualType' | 'voltage'>;
  className?: string;
}

function TechnicalSchematic({
  visualType,
  partNumber,
  voltage,
}: {
  visualType: VisualType;
  partNumber: string;
  voltage: string;
}) {
  return (
    <div className="relative w-full h-full bg-slate-100 flex flex-col items-center justify-center p-5 select-none overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      />
      <div className="relative z-10 flex flex-col items-center">
        {visualType === 'fog_lamp' && (
          <svg viewBox="0 0 120 90" className="w-28 h-22 text-slate-800" fill="none">
            <ellipse cx="52" cy="45" rx="34" ry="30" stroke="currentColor" strokeWidth="2.5" fill="#fff" />
            <ellipse cx="52" cy="45" rx="23" ry="20" stroke="#d97706" strokeWidth="2" fill="#fef3c7" />
            <path d="M86 33h14v24H86" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M36 45h32M52 29v32" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3" />
          </svg>
        )}
        {visualType === 'sensor_abs' && (
          <svg viewBox="0 0 120 90" className="w-28 h-22 text-slate-800" fill="none">
            <rect x="20" y="34" width="28" height="22" rx="4" stroke="currentColor" strokeWidth="2.5" fill="#fff" />
            <path d="M48 45c14 0 16-18 30-18h14" stroke="#d97706" strokeWidth="3" strokeLinecap="round" />
            <rect x="90" y="19" width="16" height="16" rx="2" stroke="currentColor" strokeWidth="2.5" fill="#fff" />
            <circle cx="98" cy="27" r="3" fill="#d97706" />
          </svg>
        )}
        {visualType === 'sensor_o2' && (
          <svg viewBox="0 0 120 90" className="w-28 h-22 text-slate-800" fill="none">
            <rect x="20" y="37" width="38" height="16" rx="2" stroke="currentColor" strokeWidth="2.5" fill="#fff" />
            <rect x="58" y="32" width="12" height="26" rx="1" stroke="currentColor" strokeWidth="2.5" fill="#e2e8f0" />
            <path d="M70 40h28M70 50h28" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M26 42h24M26 48h24" stroke="#64748b" strokeWidth="1.5" />
          </svg>
        )}
        {visualType === 'ignition_coil' && (
          <svg viewBox="0 0 120 90" className="w-28 h-22 text-slate-800" fill="none">
            <rect x="46" y="14" width="28" height="18" rx="3" stroke="currentColor" strokeWidth="2.5" fill="#fff" />
            <rect x="52" y="32" width="16" height="44" rx="3" stroke="currentColor" strokeWidth="2.5" fill="#1e293b" />
            <path d="M56 44h8M56 54h8M56 64h8" stroke="#d97706" strokeWidth="2" />
            <circle cx="60" cy="23" r="3" fill="#d97706" />
          </svg>
        )}
        {visualType === 'battery_terminal' && (
          <svg viewBox="0 0 120 90" className="w-28 h-22 text-slate-800" fill="none">
            <rect x="24" y="28" width="44" height="34" rx="4" stroke="currentColor" strokeWidth="2.5" fill="#fff" />
            <circle cx="40" cy="45" r="10" stroke="#d97706" strokeWidth="3" fill="#fef3c7" />
            <rect x="68" y="36" width="26" height="18" rx="3" stroke="currentColor" strokeWidth="2.5" fill="#1e293b" />
            <path d="M75 45h12" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        )}
        {(visualType === 'wiper_motor' || visualType === 'fuse_box' || visualType === 'photo') && (
          <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center">
            <Cpu className="w-8 h-8 text-amber-600" />
          </div>
        )}
        <div className="mt-3 text-center">
          <p className="font-mono text-xs font-semibold text-slate-700 tracking-tight tabular-nums">
            {partNumber}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{voltage}</p>
        </div>
      </div>
    </div>
  );
}

export function PartVisual({ part, className = '' }: PartVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [part.imageUrl]);

  if (part.imageUrl && !imgFailed) {
    return (
      <div className={`relative w-full h-full bg-slate-100 overflow-hidden ${className}`}>
        <img
          key={part.imageUrl}
          src={part.imageUrl}
          alt={`${part.brand} ${part.name} (${part.partNumber})`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className={`w-full h-full ${className}`}>
      <TechnicalSchematic
        visualType={part.visualType}
        partNumber={part.partNumber}
        voltage={part.voltage}
      />
    </div>
  );
}
