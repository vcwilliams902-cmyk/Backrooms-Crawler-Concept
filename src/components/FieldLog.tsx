import React from 'react';
import { LogEntry } from '../types/game';

interface FieldLogProps {
  logs: LogEntry[];
}

export const FieldLog: React.FC<FieldLogProps> = ({ logs }) => {
  const toneColor: Record<LogEntry['tone'], string> = {
    neutral: 'text-[#B5BEC9]',
    good: 'text-[#84D9A2]',
    warn: 'text-[#F0C265]',
    danger: 'text-[#F07878]',
    dice: 'text-[#9EC5E8]',
    discovery: 'text-[#6BD4D8]',
  };

  return (
    <div className="bg-[#191e25] border border-[#303945] flex flex-col flex-1 min-h-[168px] max-h-[250px]">
      <div className="px-3 py-1.5 bg-[#1e242d] border-b border-[#303945] flex items-center justify-between">
        <span className="font-display text-sm font-semibold tracking-wider text-[#E6E2D6]">
          FIELD LOG
        </span>
        <span className="text-[11px] font-mono-num text-[#8E99A6]">
          {logs.length} entries
        </span>
      </div>
      <div className="p-2.5 overflow-y-auto space-y-1.5 text-xs leading-relaxed flex-1">
        {logs.map((entry) => (
          <div key={entry.id} className="flex items-start gap-2">
            <span className="font-mono-num text-[11px] text-[#667382] shrink-0 pt-0.5">
              T{String(entry.turn).padStart(3, '0')}
            </span>
            <p className={toneColor[entry.tone]}>{entry.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
