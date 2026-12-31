import React, { useEffect, useRef } from 'react';
import { GameWorldState } from '../types/game';
import { BIOME_META } from '../engine/data';
import {
  getDirectionLabel,
  getEquippedWeapon,
  getTargetInFront,
} from '../engine/gameLogic';
import { getWeaponRange } from '../engine/dice';
import {
  CameraPose,
  dirToAngle,
  RENDER_H,
  RENDER_W,
  renderFirstPersonView,
} from '../engine/renderer';

interface ViewportCanvasProps {
  world: GameWorldState;
  attackPulse: number;
  vhsOverlay: boolean;
  onQuickInteract: () => void;
  onQuickAttack: () => void;
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export const ViewportCanvas: React.FC<ViewportCanvasProps> = ({
  world,
  attackPulse,
  vhsOverlay,
  onQuickInteract,
  onQuickAttack,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef(world);
  worldRef.current = world;

  const poseRef = useRef<CameraPose>({
    x: world.player.x + 0.5,
    y: world.player.y + 0.5,
    angle: dirToAngle(world.player.dir),
  });

  const attackFlashRef = useRef(0);

  useEffect(() => {
    if (attackPulse > 0) {
      attackFlashRef.current = 1;
    }
  }, [attackPulse]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = worldRef.current;
      const targetX = w.player.x + 0.5;
      const targetY = w.player.y + 0.5;
      const targetAngle = dirToAngle(w.player.dir);

      // Snap immediately if teleported / new run
      const distSq =
        (targetX - poseRef.current.x) ** 2 + (targetY - poseRef.current.y) ** 2;
      if (distSq > 9) {
        poseRef.current.x = targetX;
        poseRef.current.y = targetY;
        poseRef.current.angle = targetAngle;
      } else {
        const smooth = Math.min(1, dt * 16);
        poseRef.current.x += (targetX - poseRef.current.x) * smooth;
        poseRef.current.y += (targetY - poseRef.current.y) * smooth;
        poseRef.current.angle +=
          shortestAngleDiff(poseRef.current.angle, targetAngle) * smooth;
      }

      if (attackFlashRef.current > 0) {
        attackFlashRef.current = Math.max(0, attackFlashRef.current - dt * 5);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          renderFirstPersonView(ctx, w, poseRef.current, now, attackFlashRef.current);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const currentTile = world.tiles[world.player.y][world.player.x];
  const biomeInfo = BIOME_META[currentTile.biome];
  const targetInfo = getTargetInFront(world);
  const weapon = getEquippedWeapon(world.player);
  const weaponRange = getWeaponRange(weapon);

  // Build crisp contextual prompt bar below viewport canvas
  let contextPrompt: { label: string; actionText?: string; onClick?: () => void; tone: 'neutral' | 'warn' | 'good' } = {
    label: `${currentTile.roomLabel || biomeInfo.name} · Facing ${getDirectionLabel(world.player.dir)} · (${world.player.x}, ${world.player.y})`,
    tone: 'neutral',
  };

  if (targetInfo.entityInLine) {
    const { entity, distance } = targetInfo.entityInLine;
    const inRange = distance <= weaponRange;
    contextPrompt = {
      label: `${entity.name} (${entity.hp}/${entity.maxHp} HP · AC ${entity.ac}) — ${distance} tile${distance > 1 ? 's' : ''} ahead · ${entity.intent}`,
      actionText: inRange ? 'Attack [Space]' : undefined,
      onClick: inRange ? onQuickAttack : undefined,
      tone: 'warn',
    };
  } else if (targetInfo.frontTile?.kind === 'threshold_gate') {
    contextPrompt = {
      label: 'Async Threshold Exit Gate ahead',
      actionText: 'Unlock Exit [F]',
      onClick: onQuickInteract,
      tone: 'good',
    };
  } else if (targetInfo.frontTile?.kind === 'water_spring') {
    contextPrompt = {
      label: 'Clean Marble Spring Basin ahead — Drink & refill water',
      actionText: 'Drink [F]',
      onClick: onQuickInteract,
      tone: 'good',
    };
  } else if (targetInfo.frontContainer) {
    contextPrompt = {
      label: targetInfo.frontContainer.searched
        ? `${targetInfo.frontContainer.name} (Empty)`
        : `${targetInfo.frontContainer.name} ahead (DC ${targetInfo.frontContainer.dc})`,
      actionText: targetInfo.frontContainer.searched ? undefined : 'Scavenge [F]',
      onClick: targetInfo.frontContainer.searched ? undefined : onQuickInteract,
      tone: targetInfo.frontContainer.searched ? 'neutral' : 'good',
    };
  } else if (targetInfo.frontStructure) {
    const st = targetInfo.frontStructure;
    const actionMap: Record<string, string> = {
      cot: 'Sleep [F]',
      stove: 'Purify / Cook [F]',
      workbench: 'Craft [F]',
      locker: 'Open Stash [F]',
      beacon: 'Ping Exit [F]',
      barricade: '',
    };
    contextPrompt = {
      label: `${st.name} (${st.hp}/${st.maxHp} HP)`,
      actionText: actionMap[st.kind] || undefined,
      onClick: actionMap[st.kind] ? onQuickInteract : undefined,
      tone: 'good',
    };
  } else if (targetInfo.frontTile?.kind === 'door_closed') {
    contextPrompt = {
      label: 'Closed Doorway ahead',
      actionText: 'Open [F]',
      onClick: onQuickInteract,
      tone: 'neutral',
    };
  }

  return (
    <div className="flex flex-col bg-[#161a20] border border-[#303945]">
      {/* Compact Sector Strip */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1b2028] border-b border-[#303945] text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-mono-num font-semibold tracking-wider"
            style={{ color: biomeInfo.color }}
          >
            {biomeInfo.code}
          </span>
          <span className="text-[#566373]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#E6E2D6] font-medium truncate">
            {biomeInfo.name}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono-num text-[#9BA5B1] shrink-0">
          <span>{getDirectionLabel(world.player.dir)}</span>
          <span className="text-[#566373]" aria-hidden="true">
            ·
          </span>
          <span>Turn {world.turn}</span>
        </div>
      </div>

      {/* Crisp Pixel-Art 1st-Person Canvas */}
      <div className="relative w-full aspect-[320/204] bg-[#0e1013] overflow-hidden select-none">
        <canvas
          ref={canvasRef}
          width={RENDER_W}
          height={RENDER_H}
          className="w-full h-full block pixelated"
        />
        {vhsOverlay && (
          <div className="pointer-events-none absolute inset-0 vhs-scanlines opacity-55" />
        )}

        {/* Stealth indicator cleanly tucked in top-left corner when active */}
        {world.player.stealthTurns > 0 && (
          <div className="pointer-events-none absolute top-2 left-2 bg-[#121519]/85 border border-[#4EA870]/60 px-2 py-0.5 text-[11px] font-mono-num text-[#8CE0AA]">
            STEALTH ACTIVE · {world.player.stealthTurns}T
          </div>
        )}
      </div>

      {/* Contextual Target / Sightline Strip */}
      <div className="flex items-center justify-between gap-3 px-3 py-2 bg-[#181d24] border-t border-[#303945] min-h-[38px]">
        <p
          className={`text-xs truncate ${
            contextPrompt.tone === 'warn'
              ? 'text-[#F0C265]'
              : contextPrompt.tone === 'good'
                ? 'text-[#9CD4B0]'
                : 'text-[#B5BEC9]'
          }`}
        >
          {contextPrompt.label}
        </p>
        {contextPrompt.actionText && contextPrompt.onClick && (
          <button
            type="button"
            onClick={contextPrompt.onClick}
            className="px-2.5 py-1 text-xs font-medium bg-[#D99B26] text-[#121519] hover:bg-[#E8AE3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {contextPrompt.actionText}
          </button>
        )}
      </div>
    </div>
  );
};
