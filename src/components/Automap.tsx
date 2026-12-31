import React, { useEffect, useRef, useState } from 'react';
import { GameWorldState } from '../types/game';
import { BIOME_META } from '../engine/data';

interface AutomapProps {
  world: GameWorldState;
}

export const Automap: React.FC<AutomapProps> = ({ world }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoomMode, setZoomMode] = useState<'local' | 'sector'>('local');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 252;
    ctx.imageSmoothingEnabled = false;

    // Archival dark blueprint paper background
    ctx.fillStyle = '#14181e';
    ctx.fillRect(0, 0, size, size);

    // Subtle blueprint grid lines
    ctx.strokeStyle = 'rgba(130, 150, 175, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    const viewTiles = zoomMode === 'local' ? 21 : world.width;
    const cell = size / viewTiles;

    let startX = 0;
    let startY = 0;
    if (zoomMode === 'local') {
      startX = Math.max(
        0,
        Math.min(world.width - viewTiles, world.player.x - Math.floor(viewTiles / 2))
      );
      startY = Math.max(
        0,
        Math.min(world.height - viewTiles, world.player.y - Math.floor(viewTiles / 2))
      );
    }

    // Draw Explored Tiles
    for (let dy = 0; dy < viewTiles; dy++) {
      for (let dx = 0; dx < viewTiles; dx++) {
        const tx = startX + dx;
        const ty = startY + dy;
        if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) continue;
        const tile = world.tiles[ty][tx];
        if (!tile.explored) continue;

        const px = dx * cell;
        const py = dy * cell;

        if (tile.kind === 'wall' || tile.kind === 'pillar') {
          ctx.fillStyle = tile.visible ? '#4b5563' : '#2e3540';
          ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
        } else if (tile.kind === 'door_closed') {
          ctx.fillStyle = '#c48b3b';
          ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
        } else if (tile.kind === 'barricade') {
          ctx.fillStyle = '#a86832';
          ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
        } else if (tile.kind === 'threshold_gate') {
          ctx.fillStyle = '#4ee0a0';
          ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
        } else if (tile.kind === 'water_spring') {
          ctx.fillStyle = '#38d2db';
          ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
        } else if (tile.kind === 'water_shallow') {
          ctx.fillStyle = tile.visible ? '#2b7d85' : '#1e5459';
          ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
        } else {
          // Explored floor tinted softly by biome
          const base = BIOME_META[tile.biome].mapColor;
          ctx.fillStyle = base;
          ctx.globalAlpha = tile.visible ? 0.72 : 0.36;
          ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
          ctx.globalAlpha = 1;
        }
      }
    }

    // Draw Unsearched Containers on explored tiles
    for (const c of world.containers) {
      if (c.searched || !world.tiles[c.y][c.x].explored) continue;
      const dx = c.x - startX;
      const dy = c.y - startY;
      if (dx < 0 || dy < 0 || dx >= viewTiles || dy >= viewTiles) continue;
      ctx.fillStyle = '#e5b84b';
      ctx.fillRect(
        dx * cell + cell * 0.25,
        dy * cell + cell * 0.25,
        Math.max(2, cell * 0.5),
        Math.max(2, cell * 0.5)
      );
    }

    // Draw Built Base Structures
    for (const s of world.structures) {
      const dx = s.x - startX;
      const dy = s.y - startY;
      if (dx < 0 || dy < 0 || dx >= viewTiles || dy >= viewTiles) continue;
      ctx.fillStyle = s.kind === 'beacon' ? '#60e6a4' : '#7cb8e8';
      ctx.fillRect(
        dx * cell + cell * 0.18,
        dy * cell + cell * 0.18,
        Math.max(3, cell * 0.64),
        Math.max(3, cell * 0.64)
      );
    }

    // Draw Visible Entities (Sighted Threats!)
    for (const ent of world.entities) {
      if (!world.tiles[ent.y][ent.x].visible) continue;
      const dx = ent.x - startX;
      const dy = ent.y - startY;
      if (dx < 0 || dy < 0 || dx >= viewTiles || dy >= viewTiles) continue;
      ctx.fillStyle = '#e04f4f';
      ctx.beginPath();
      ctx.arc(
        dx * cell + cell * 0.5,
        dy * cell + cell * 0.5,
        Math.max(2.5, cell * 0.36),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Draw Player Directional Arrow
    const pdx = world.player.x - startX;
    const pdy = world.player.y - startY;
    if (pdx >= 0 && pdy >= 0 && pdx < viewTiles && pdy < viewTiles) {
      const cx = pdx * cell + cell * 0.5;
      const cy = pdy * cell + cell * 0.5;
      const r = Math.max(3.5, cell * 0.45);
      const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
      const ang = angles[world.player.dir];

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#f8f5ec';
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(-r * 0.8, -r * 0.7);
      ctx.lineTo(-r * 0.4, 0);
      ctx.lineTo(-r * 0.8, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }, [world, zoomMode]);

  const totalExplorable = world.width * world.height;
  const pct = Math.min(
    100,
    Math.round((world.player.tilesExploredCount / (totalExplorable * 0.62)) * 100)
  );

  return (
    <div className="bg-[#191e25] border border-[#303945] flex flex-col">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1e242d] border-b border-[#303945]">
        <span className="font-display text-sm font-semibold tracking-wider text-[#E6E2D6]">
          AUTOMAP
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoomMode('local')}
            className={`px-2 py-0.5 text-[11px] font-mono-num transition-colors cursor-pointer ${
              zoomMode === 'local'
                ? 'bg-[#D99B26] text-[#121519] font-semibold'
                : 'text-[#9BA5B1] hover:text-[#E6E2D6]'
            }`}
          >
            Local
          </button>
          <button
            type="button"
            onClick={() => setZoomMode('sector')}
            className={`px-2 py-0.5 text-[11px] font-mono-num transition-colors cursor-pointer ${
              zoomMode === 'sector'
                ? 'bg-[#D99B26] text-[#121519] font-semibold'
                : 'text-[#9BA5B1] hover:text-[#E6E2D6]'
            }`}
          >
            Full
          </button>
        </div>
      </div>

      <div className="p-2 flex justify-center bg-[#14181e]">
        <canvas
          ref={canvasRef}
          width={252}
          height={252}
          className="w-full max-w-[252px] aspect-square pixelated border border-[#2a323d]"
        />
      </div>

      {/* Compact Cartography Legend */}
      <div className="px-3 py-2 border-t border-[#303945] bg-[#171b22] text-[11px] text-[#9BA5B1] flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 bg-[#e5b84b] inline-block" /> Loot
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 bg-[#38d2db] inline-block" /> Water
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 bg-[#7cb8e8] inline-block" /> Base
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#e04f4f] inline-block" /> Entity
          </span>
        </div>
        <span className="font-mono-num text-[#B5BEC9]">Mapped {pct}%</span>
      </div>
    </div>
  );
};
