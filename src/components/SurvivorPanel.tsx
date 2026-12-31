import React from 'react';
import { ArmorItem, GameWorldState, ShieldItem, StatKey } from '../types/game';
import { SKILL_LABELS, STAT_LABELS } from '../engine/data';
import {
  computePlayerAC,
  getProficiencyBonus,
  getWeaponDamageFormula,
  getWeaponRange,
} from '../engine/dice';
import {
  countTemplateInInventory,
  getEquippedWeapon,
} from '../engine/gameLogic';
import { getTextureAtlas } from '../engine/textures';

interface SurvivorPanelProps {
  world: GameWorldState;
  onOpenLevelUp: () => void;
  onToggleVersatile: () => void;
  onOpenInventory: () => void;
}

function MeterBar({
  label,
  value,
  max,
  colorClass,
  statusText,
}: {
  label: string;
  value: number;
  max: number;
  colorClass: string;
  statusText: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#C8C3B6] font-medium">{label}</span>
        <span className="font-mono-num text-[#E6E2D6]">
          {Math.round(value)}/{max}
          <span className="text-[#8E99A6] ml-1.5">{statusText}</span>
        </span>
      </div>
      <div className="h-2 w-full bg-[#111418] border border-[#2c3440] overflow-hidden">
        <div
          className={`h-full transition-all duration-150 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export const SurvivorPanel: React.FC<SurvivorPanelProps> = ({
  world,
  onOpenLevelUp,
  onToggleVersatile,
  onOpenInventory,
}) => {
  const { player } = world;
  const atlas = getTextureAtlas();
  const portraitSrc = atlas.portraits[player.portraitKey];
  const ac = computePlayerAC(player);
  const prof = getProficiencyBonus(player.level);
  const weapon = getEquippedWeapon(player);
  const armor = player.inventory.find(
    (i): i is ArmorItem => i.id === player.equippedArmorId && i.category === 'armor'
  );
  const shield = player.inventory.find(
    (i): i is ShieldItem => i.id === player.equippedShieldId && i.category === 'shield'
  );

  const fuses = countTemplateInInventory(player.inventory, 'quartz_fuse');
  const hasKey = countTemplateInInventory(player.inventory, 'threshold_key') > 0;

  const hpState =
    player.hp <= player.maxHp * 0.3
      ? 'CRITICAL'
      : player.hp <= player.maxHp * 0.6
        ? 'INJURED'
        : 'STABLE';
  const hungerState =
    player.hunger <= 0 ? 'STARVING' : player.hunger < 30 ? 'LOW' : 'FED';
  const thirstState =
    player.thirst <= 0 ? 'PARCHED' : player.thirst < 30 ? 'LOW' : 'OK';

  const statOrder: StatKey[] = ['might', 'agility', 'endurance', 'perception', 'craft'];

  return (
    <aside className="bg-[#191e25] border border-[#303945] flex flex-col divide-y divide-[#2b333e]">
      {/* Portrait & Dossier Identity */}
      <div className="p-3 flex items-center gap-3">
        <div className="w-16 h-16 shrink-0 bg-[#121519] border border-[#3c4756] overflow-hidden">
          {portraitSrc && (
            <img
              src={portraitSrc}
              alt={player.name}
              className="w-full h-full pixelated block"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold text-[#F2EEE4] leading-tight truncate">
            {player.name}
          </h2>
          <p className="text-xs text-[#9BA5B1] truncate">{player.archetypeName}</p>
          <div className="mt-1 flex items-center gap-2 text-xs font-mono-num text-[#C8C3B6]">
            <span>Lvl {player.level}</span>
            <span className="text-[#566373]" aria-hidden="true">
              ·
            </span>
            <span>AC {ac}</span>
            <span className="text-[#566373]" aria-hidden="true">
              ·
            </span>
            <span>Prof +{prof}</span>
          </div>
        </div>
      </div>

      {/* Level Up Banner if Ready */}
      {player.pendingLevelUp && (
        <div className="p-2.5 bg-[#2a2315]">
          <button
            type="button"
            onClick={onOpenLevelUp}
            className="w-full py-1.5 px-3 bg-[#D99B26] text-[#121519] text-xs font-semibold hover:bg-[#E8AE3A] transition-colors cursor-pointer"
          >
            Level Up Ready — Roll 1d6 + {player.hpClassBonus} HP
          </button>
        </div>
      )}

      {/* Survival Bars: HP, Hunger, Thirst */}
      <div className="p-3 space-y-2.5">
        <MeterBar
          label="Health"
          value={player.hp}
          max={player.maxHp}
          colorClass={player.hp <= player.maxHp * 0.3 ? 'bg-[#DC4C4C]' : 'bg-[#C84B4B]'}
          statusText={hpState}
        />
        <MeterBar
          label="Hunger"
          value={player.hunger}
          max={100}
          colorClass={player.hunger < 30 ? 'bg-[#D97726]' : 'bg-[#C99A3B]'}
          statusText={hungerState}
        />
        <MeterBar
          label="Thirst"
          value={player.thirst}
          max={100}
          colorClass={player.thirst < 30 ? 'bg-[#D97726]' : 'bg-[#38A3A5]'}
          statusText={thirstState}
        />

        {/* XP progress line */}
        <div className="flex items-center justify-between pt-1 text-[11px] font-mono-num text-[#8E99A6]">
          <span>XP {player.xp} / {player.xpToNext}</span>
          <span>{player.hpTier} (1d6+{player.hpClassBonus})</span>
        </div>

        {/* Active Conditions */}
        {(player.statuses.length > 0 || player.hunger <= 0 || player.thirst <= 0) && (
          <div className="pt-1 text-xs text-[#F0C265] space-y-0.5">
            {player.hunger <= 0 && <div>Condition: Starving (Disadvantage)</div>}
            {player.thirst <= 0 && <div>Condition: Dehydrated (Disadvantage)</div>}
            {player.statuses.map((st, idx) => (
              <div key={`${st.kind}-${idx}`}>
                Condition: {st.kind.replace('_', ' ')} ({st.turns}T)
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pure D6 Core Stats */}
      <div className="p-3">
        <div className="text-[11px] font-display font-semibold tracking-wider text-[#9BA5B1] mb-2">
          SURVIVOR ATTRIBUTES
        </div>
        <div className="grid grid-cols-5 gap-1 text-center">
          {statOrder.map((key) => {
            const val = player.stats[key];
            return (
              <div
                key={key}
                className="bg-[#13171d] border border-[#29313c] py-1.5 px-1"
              >
                <div className="text-[10px] text-[#8E99A6] truncate">
                  {STAT_LABELS[key].slice(0, 3)}
                </div>
                <div
                  className={`font-mono-num text-sm font-semibold ${
                    val > 0
                      ? 'text-[#E6E2D6]'
                      : val < 0
                        ? 'text-[#DC6B6B]'
                        : 'text-[#9BA5B1]'
                  }`}
                >
                  {val >= 0 ? `+${val}` : val}
                </div>
              </div>
            );
          })}
        </div>

        {/* Trained Skills */}
        <div className="mt-2.5 text-xs text-[#9BA5B1] leading-relaxed">
          <span className="text-[#C8C3B6] font-medium">Trained (+{prof}): </span>
          {player.proficientSkills.map((s) => SKILL_LABELS[s]).join(' · ')}
        </div>
      </div>

      {/* Equipped Loadout */}
      <div className="p-3 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-display font-semibold tracking-wider text-[#9BA5B1]">
            EQUIPPED GEAR
          </span>
          <button
            type="button"
            onClick={onOpenInventory}
            className="text-[11px] text-[#D99B26] hover:underline cursor-pointer"
          >
            Manage
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#E6E2D6] font-medium truncate">
              {weapon ? weapon.name : 'Unarmed'}
            </span>
            <span className="font-mono-num text-[#D99B26] shrink-0">
              {getWeaponDamageFormula(weapon)}
            </span>
          </div>
          {weapon && (
            <div className="text-[11px] font-mono-num text-[#8E99A6]">
              [{weapon.tier}]
              {weapon.tags.map((t) => ` · [${t}]`).join('')}
              {weapon.ammoMax !== undefined &&
                ` · Ammo ${weapon.ammoCurrent ?? 0}/${weapon.ammoMax}`}
              {` · Range ${getWeaponRange(weapon)}`}
            </div>
          )}
          {weapon?.tags.includes('Versatile') && (
            <button
              type="button"
              onClick={onToggleVersatile}
              className="mt-1 text-[11px] text-[#B5BEC9] hover:text-[#E6E2D6] underline cursor-pointer"
            >
              Grip: {weapon.twoHandedGrip ? 'Two-Handed (+1 dmg)' : 'One-Handed'} (Switch)
            </button>
          )}
        </div>

        <div className="pt-1 border-t border-[#252c36] text-[11px] text-[#9BA5B1] flex flex-col gap-0.5">
          <div>
            Armor:{' '}
            <span className="text-[#D4D0C5]">
              {armor ? `${armor.name} (${armor.armorTier})` : 'Unarmored (7 + Agi)'}
            </span>
          </div>
          <div>
            Off-Hand:{' '}
            <span className="text-[#D4D0C5]">
              {shield ? `${shield.name} (+${shield.acBonus} AC)` : 'Empty'}
            </span>
          </div>
        </div>
      </div>

      {/* Expedition Exit Objective Tracker */}
      <div className="p-3 bg-[#151a20] text-xs space-y-1">
        <div className="text-[11px] font-display font-semibold tracking-wider text-[#9BA5B1]">
          EXIT OBJECTIVE
        </div>
        {hasKey ? (
          <p className="text-[#7FD6A0]">
            Threshold Resonance Key crafted. Reach the Exit Gate in the Dreamcore Field (SE sector).
          </p>
        ) : (
          <p className="text-[#B5BEC9]">
            Resonance Fuses:{' '}
            <span className="font-mono-num text-[#E6E2D6] font-semibold">
              {fuses} / 2
            </span>
            <span className="text-[#8E99A6]"> · Craft Threshold Key to escape.</span>
          </p>
        )}
      </div>
    </aside>
  );
};
