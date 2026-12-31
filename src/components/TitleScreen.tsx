import React, { useState } from 'react';
import {
  SKILL_LABELS,
  STAT_LABELS,
  SURVIVOR_ARCHETYPES,
} from '../engine/data';
import { getTextureAtlas } from '../engine/textures';
import { StatKey } from '../types/game';

interface TitleScreenProps {
  hasSavedRun: boolean;
  onStartNew: (archetypeId: string, customName: string) => void;
  onContinue: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedRun,
  onStartNew,
  onContinue,
}) => {
  const [selectedId, setSelectedId] = useState(SURVIVOR_ARCHETYPES[0].id);
  const [customName, setCustomName] = useState('');
  const atlas = getTextureAtlas();

  const selected =
    SURVIVOR_ARCHETYPES.find((a) => a.id === selectedId) ?? SURVIVOR_ARCHETYPES[0];
  const statOrder: StatKey[] = ['might', 'agility', 'endurance', 'perception', 'craft'];

  return (
    <div className="min-h-screen bg-[#121519] text-[#E6E2D6] flex flex-col justify-center py-8 px-4 sm:px-8">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        {/* Archival Dossier Header */}
        <header className="border-b border-[#2e3744] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="font-mono-num text-xs text-[#D99B26] tracking-wider">
              ASYNC FIELD ARCHIVE · PURE D6 SURVIVAL CRAWLER
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F4F0E6]">
              THRESHOLD 90
            </h1>
            <p className="text-sm text-[#A5B0BC] max-w-2xl leading-relaxed">
              A first-person grid crawler set across four interconnected liminal sectors. Map the hallways, scavenge food and clean water, build safe outposts, and resolve every encounter with the Pure D6 2d6/3d6 system.
            </p>
          </div>
          {hasSavedRun && (
            <button
              type="button"
              onClick={onContinue}
              className="px-5 py-2.5 bg-[#232b36] hover:bg-[#2d3745] border border-[#4a596c] text-sm font-medium text-[#F2EEE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Continue Saved Expedition
            </button>
          )}
        </header>

        {/* Main Selection Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
          {/* Archetype Roster */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold tracking-wider text-[#C8C3B6]">
                SELECT SURVIVOR DOSSIER
              </h2>
              <span className="text-xs text-[#8E99A6]">
                Zero random encounters · Visible grid threats
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SURVIVOR_ARCHETYPES.map((arch) => {
                const active = arch.id === selectedId;
                const portrait = atlas.portraits[arch.portraitKey];
                return (
                  <button
                    key={arch.id}
                    type="button"
                    onClick={() => setSelectedId(arch.id)}
                    className={`text-left p-3.5 border transition-colors cursor-pointer flex gap-3.5 ${
                      active
                        ? 'bg-[#202731] border-[#D99B26]'
                        : 'bg-[#171b22] border-[#2c3542] hover:border-[#49576a]'
                    }`}
                  >
                    <div className="w-14 h-14 shrink-0 bg-[#111418] border border-[#3a4554] overflow-hidden">
                      {portrait && (
                        <img
                          src={portrait}
                          alt={arch.name}
                          className="w-full h-full pixelated block"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-display text-lg font-semibold text-[#F2EEE4] leading-tight">
                        {arch.name}
                      </div>
                      <div className="text-xs text-[#9BA5B1]">{arch.roleTitle}</div>
                      <div className="font-mono-num text-[11px] text-[#D99B26]">
                        HP {10 + arch.hpBonus} ({arch.hpTier} · 1d6+{arch.hpBonus}/lvl)
                      </div>
                      <p className="text-xs text-[#8E99A6] line-clamp-2 pt-0.5">
                        {arch.summary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Four Sectors Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              <div className="p-2.5 bg-[#161a20] border border-[#2a323d] space-y-0.5">
                <div className="font-mono-num text-[11px] text-[#D4B95E]">SECTOR 00</div>
                <div className="text-xs font-medium text-[#E6E2D6]">Yellow Hallways</div>
                <div className="text-[11px] text-[#8E99A6]">Fluorescent damp bays</div>
              </div>
              <div className="p-2.5 bg-[#161a20] border border-[#2a323d] space-y-0.5">
                <div className="font-mono-num text-[11px] text-[#5CC5C9]">SECTOR 01</div>
                <div className="text-xs font-medium text-[#E6E2D6]">Marble Bathhouse</div>
                <div className="text-[11px] text-[#8E99A6]">Aqua pools & springs</div>
              </div>
              <div className="p-2.5 bg-[#161a20] border border-[#2a323d] space-y-0.5">
                <div className="font-mono-num text-[11px] text-[#C79B7A]">SECTOR 02</div>
                <div className="text-xs font-medium text-[#E6E2D6]">Modern Apartments</div>
                <div className="text-[11px] text-[#8E99A6]">Kitchens & bedrooms</div>
              </div>
              <div className="p-2.5 bg-[#161a20] border border-[#2a323d] space-y-0.5">
                <div className="font-mono-num text-[11px] text-[#7AC47F]">SECTOR 03</div>
                <div className="text-xs font-medium text-[#E6E2D6]">Dreamcore Field</div>
                <div className="text-[11px] text-[#8E99A6]">False sky & Exit Gate</div>
              </div>
            </div>
          </div>

          {/* Selected Survivor Breakdown + Launch */}
          <div className="bg-[#191e25] border border-[#303945] p-4 space-y-4">
            <div className="space-y-1">
              <div className="font-display text-xl font-semibold text-[#F2EEE4]">
                {selected.name}
              </div>
              <div className="text-xs text-[#9BA5B1]">{selected.summary}</div>
            </div>

            <div>
              <label
                htmlFor="survivor-name"
                className="block text-[11px] font-display font-semibold tracking-wider text-[#9BA5B1] mb-1"
              >
                CUSTOM CALLSIGN (OPTIONAL)
              </label>
              <input
                id="survivor-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={selected.name}
                maxLength={24}
                className="w-full px-3 py-1.5 bg-[#121519] border border-[#343f4d] text-sm text-[#E6E2D6] placeholder:text-[#5c6876] focus:outline-none focus:border-[#D99B26]"
              />
            </div>

            {/* Attribute breakdown */}
            <div className="grid grid-cols-5 gap-1 text-center">
              {statOrder.map((key) => {
                const v = selected.stats[key];
                return (
                  <div key={key} className="bg-[#13171d] border border-[#29313c] py-1.5">
                    <div className="text-[10px] text-[#8E99A6]">
                      {STAT_LABELS[key].slice(0, 3)}
                    </div>
                    <div className="font-mono-num text-sm font-semibold text-[#E6E2D6]">
                      {v >= 0 ? `+${v}` : v}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-xs text-[#9BA5B1] space-y-1">
              <div>
                <span className="text-[#C8C3B6] font-medium">Trained Skills (+1): </span>
                {selected.proficientSkills.map((s) => SKILL_LABELS[s]).join(' · ')}
              </div>
              <div>
                <span className="text-[#C8C3B6] font-medium">Pure D6 Core: </span>
                2d6 + Stat + Prof vs DC/AC. Boxcars (12) crit; Doubles proc weapon tags.
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStartNew(selected.id, customName)}
              className="w-full py-2.5 px-4 bg-[#D99B26] hover:bg-[#E8AE3A] text-[#121519] font-semibold text-sm transition-colors cursor-pointer"
            >
              Start Expedition
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
