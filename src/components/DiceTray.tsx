import React from 'react';
import { DiceRollResult } from '../types/game';

interface DiceTrayProps {
  roll: DiceRollResult | null;
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [26, 26],
    [74, 74],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [26, 26],
    [74, 26],
    [26, 74],
    [74, 74],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [26, 24],
    [74, 24],
    [26, 50],
    [74, 50],
    [26, 76],
    [74, 76],
  ],
};

function DieFace({
  value,
  dropped,
  highlight,
}: {
  value: number;
  dropped?: boolean;
  highlight?: 'crit' | 'fumble' | 'doubles' | 'none';
}) {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  const borderColor = dropped
    ? 'border-[#333c48] bg-[#161a20] opacity-40'
    : highlight === 'crit'
      ? 'border-[#EAB308] bg-[#2e2614]'
      : highlight === 'fumble'
        ? 'border-[#DC4C4C] bg-[#2b1818]'
        : highlight === 'doubles'
          ? 'border-[#63C795] bg-[#172922]'
          : 'border-[#4a5666] bg-[#232a34]';

  return (
    <div
      className={`relative w-8 h-8 border ${borderColor} shrink-0`}
      title={dropped ? `Dropped ${value}` : `Rolled ${value}`}
    >
      {pips.map(([cx, cy], idx) => (
        <span
          key={idx}
          className={`absolute w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 ${
            dropped
              ? 'bg-[#6c7682]'
              : highlight === 'crit'
                ? 'bg-[#F5D061]'
                : highlight === 'fumble'
                  ? 'bg-[#F07878]'
                  : 'bg-[#EDE9DE]'
          }`}
          style={{ left: `${cx}%`, top: `${cy}%` }}
        />
      ))}
    </div>
  );
}

export const DiceTray: React.FC<DiceTrayProps> = ({ roll }) => {
  if (!roll) {
    return (
      <div className="bg-[#191e25] border border-[#303945] px-3 py-2.5 text-xs text-[#8E99A6]">
        <div className="font-display text-xs font-semibold tracking-wider text-[#C8C3B6] mb-1">
          PURE D6 RESOLUTION
        </div>
        Roll 2d6 + Stat + Proficiency against DC or AC. Doubles trigger weapon tags; Boxcars (12) crit; Snake Eyes (2) fumble.
      </div>
    );
  }

  const highlight = roll.isCrit
    ? 'crit'
    : roll.isFumble
      ? 'fumble'
      : roll.isDoubles
        ? 'doubles'
        : 'none';

  const modSum = roll.statModifier + roll.proficiencyBonus + roll.otherModifier;
  const modStr = modSum >= 0 ? `+${modSum}` : `${modSum}`;

  // Identify which raw index was dropped (only 1 die if Adv/Disadv)
  let droppedUsed = false;

  return (
    <div className="bg-[#191e25] border border-[#303945] p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#E6E2D6] truncate">{roll.label}</span>
        <span
          className={`font-mono-num font-semibold shrink-0 ${
            roll.isCrit
              ? 'text-[#F5D061]'
              : roll.isFumble
                ? 'text-[#F07878]'
                : roll.success
                  ? 'text-[#7FD6A0]'
                  : 'text-[#E09B63]'
          }`}
        >
          {roll.isCrit
            ? 'BOXCARS CRIT'
            : roll.isFumble
              ? 'SNAKE EYES'
              : roll.success
                ? 'SUCCESS'
                : 'FAILED'}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {roll.rawDice.map((val, idx) => {
            const isDropped =
              !droppedUsed &&
              roll.droppedDie !== undefined &&
              val === roll.droppedDie;
            if (isDropped) droppedUsed = true;
            return (
              <DieFace
                key={idx}
                value={val}
                dropped={isDropped}
                highlight={highlight}
              />
            );
          })}
          {roll.mode !== 'normal' && (
            <span className="ml-1 text-[11px] font-mono-num text-[#9BA5B1]">
              {roll.mode === 'advantage' ? 'Adv' : 'Disadv'}
            </span>
          )}
        </div>

        <div className="text-right font-mono-num text-xs">
          <div className="text-[#E6E2D6]">
            {roll.naturalSum} {modStr} ={' '}
            <span className="font-semibold text-sm">{roll.total}</span>
          </div>
          <div className="text-[11px] text-[#8E99A6]">vs {roll.targetLabel}</div>
        </div>
      </div>

      {(roll.damageRoll || roll.doublesEffect) && (
        <div className="pt-1.5 border-t border-[#29313c] flex items-center justify-between gap-2 text-[11px] font-mono-num">
          {roll.damageRoll ? (
            <span className="text-[#F0C265]">
              Damage: {roll.damageRoll.total} (die {roll.damageRoll.dice.join('/')})
            </span>
          ) : (
            <span />
          )}
          {roll.doublesEffect && (
            <span className="text-[#7FD6A0] truncate">{roll.doublesEffect}</span>
          )}
        </div>
      )}
    </div>
  );
};
