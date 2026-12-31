import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Backpack,
  Compass,
  EyeOff,
  Hammer,
  Hand,
  RotateCcw,
  RotateCw,
  Swords,
  Wrench,
} from 'lucide-react';
import { GameWorldState } from '../types/game';
import { getEquippedWeapon } from '../engine/gameLogic';

interface ActionConsoleProps {
  world: GameWorldState;
  onMove: (dir: 'forward' | 'backward' | 'left' | 'right') => void;
  onTurn: (delta: -1 | 1) => void;
  onAttack: () => void;
  onInteract: () => void;
  onStealth: () => void;
  onSurvey: () => void;
  onWait: () => void;
  onOpenModal: (modal: 'inventory' | 'craft' | 'build' | 'rules') => void;
}

export const ActionConsole: React.FC<ActionConsoleProps> = ({
  world,
  onMove,
  onTurn,
  onAttack,
  onInteract,
  onStealth,
  onSurvey,
  onWait,
  onOpenModal,
}) => {
  const weapon = getEquippedWeapon(world.player);
  const needsReload = Boolean(
    weapon &&
      (weapon.tags.includes('Reload') || weapon.tags.includes('Ammo')) &&
      (!weapon.loaded || (weapon.ammoCurrent !== undefined && weapon.ammoCurrent <= 0))
  );

  const btnBase =
    'flex flex-col items-center justify-center gap-1 border border-[#323c4a] bg-[#1e242d] hover:bg-[#27303c] active:bg-[#171c23] text-[#E6E2D6] transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#D99B26]';

  return (
    <div className="bg-[#191e25] border border-[#303945] p-3 grid grid-cols-1 sm:grid-cols-[176px_1fr] gap-3">
      {/* Classic 90s CRPG Movement Pad (Turn Q/E + Strafe A/D + Move W/S) */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => onTurn(-1)}
          className={`${btnBase} h-12`}
          title="Turn Left (Q / Left Arrow)"
        >
          <RotateCcw className="w-4 h-4 text-[#C8C3B6]" />
          <span className="text-[10px] font-mono-num text-[#8E99A6]">Q</span>
        </button>
        <button
          type="button"
          onClick={() => onMove('forward')}
          className={`${btnBase} h-12 border-[#465366]`}
          title="Move Forward (W / Up Arrow)"
        >
          <ArrowUp className="w-4 h-4 text-[#F2EEE4]" />
          <span className="text-[10px] font-mono-num text-[#8E99A6]">W</span>
        </button>
        <button
          type="button"
          onClick={() => onTurn(1)}
          className={`${btnBase} h-12`}
          title="Turn Right (E / Right Arrow)"
        >
          <RotateCw className="w-4 h-4 text-[#C8C3B6]" />
          <span className="text-[10px] font-mono-num text-[#8E99A6]">E</span>
        </button>

        <button
          type="button"
          onClick={() => onMove('left')}
          className={`${btnBase} h-12`}
          title="Strafe Left (A)"
        >
          <ArrowLeft className="w-4 h-4 text-[#C8C3B6]" />
          <span className="text-[10px] font-mono-num text-[#8E99A6]">A</span>
        </button>
        <button
          type="button"
          onClick={() => onMove('backward')}
          className={`${btnBase} h-12`}
          title="Step Back (S / Down Arrow)"
        >
          <ArrowDown className="w-4 h-4 text-[#C8C3B6]" />
          <span className="text-[10px] font-mono-num text-[#8E99A6]">S</span>
        </button>
        <button
          type="button"
          onClick={() => onMove('right')}
          className={`${btnBase} h-12`}
          title="Strafe Right (D)"
        >
          <ArrowRight className="w-4 h-4 text-[#C8C3B6]" />
          <span className="text-[10px] font-mono-num text-[#8E99A6]">D</span>
        </button>
      </div>

      {/* Tactical Action Grid */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={onAttack}
          className="flex flex-col items-center justify-center gap-1 h-12 border border-[#b5811f] bg-[#D99B26] hover:bg-[#E8AE3A] text-[#121519] font-semibold transition-colors cursor-pointer select-none"
          title="Attack / Reload (Space)"
        >
          <Swords className="w-4 h-4" />
          <span className="text-[11px] whitespace-nowrap">
            {needsReload ? 'Reload' : 'Attack'}
          </span>
        </button>

        <button
          type="button"
          onClick={onInteract}
          className={`${btnBase} h-12`}
          title="Interact / Scavenge / Open (F)"
        >
          <Hand className="w-4 h-4 text-[#9CD4B0]" />
          <span className="text-[11px] whitespace-nowrap">Interact [F]</span>
        </button>

        <button
          type="button"
          onClick={onStealth}
          className={`${btnBase} h-12`}
          title="Stealth Check DC 8 (C)"
        >
          <EyeOff className="w-4 h-4 text-[#B5BEC9]" />
          <span className="text-[11px] whitespace-nowrap">Stealth [C]</span>
        </button>

        <button
          type="button"
          onClick={onSurvey}
          className={`${btnBase} h-12`}
          title="Cartography Survey Check DC 8 (M)"
        >
          <Compass className="w-4 h-4 text-[#5CC5C9]" />
          <span className="text-[11px] whitespace-nowrap">Survey [M]</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('inventory')}
          className={`${btnBase} h-12`}
          title="Inventory & Gear (I)"
        >
          <Backpack className="w-4 h-4 text-[#E6E2D6]" />
          <span className="text-[11px] whitespace-nowrap">
            Pack ({world.player.inventory.length}/{world.player.maxInventorySlots})
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('craft')}
          className={`${btnBase} h-12`}
          title="Crafting Bench (K)"
        >
          <Wrench className="w-4 h-4 text-[#E6E2D6]" />
          <span className="text-[11px] whitespace-nowrap">Craft [K]</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('build')}
          className={`${btnBase} h-12`}
          title="Base Building Blueprints (B)"
        >
          <Hammer className="w-4 h-4 text-[#E6E2D6]" />
          <span className="text-[11px] whitespace-nowrap">Build [B]</span>
        </button>

        <button
          type="button"
          onClick={onWait}
          className={`${btnBase} h-12`}
          title="Wait 1 Turn (.)"
        >
          <span className="font-mono-num text-xs text-[#C8C3B6]">1T</span>
          <span className="text-[11px] whitespace-nowrap">Wait [.]</span>
        </button>
      </div>
    </div>
  );
};
