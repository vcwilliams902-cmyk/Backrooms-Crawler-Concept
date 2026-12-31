import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  BaseStructureKind,
  GameWorldState,
  SkillKey,
  StatKey,
  WeaponItem,
} from '../types/game';
import {
  BUILD_BLUEPRINTS,
  CRAFTING_RECIPES,
  ITEM_TEMPLATES,
  SKILL_LABELS,
  STAT_LABELS,
} from '../engine/data';
import {
  countTemplateInInventory,
  hasIngredients,
  isNearStation,
} from '../engine/gameLogic';
import { getWeaponDamageFormula } from '../engine/dice';

export type ActiveModal =
  | null
  | 'inventory'
  | 'craft'
  | 'build'
  | 'locker'
  | 'levelup'
  | 'rules';

interface ModalsProps {
  world: GameWorldState;
  modal: ActiveModal;
  activeLockerId: string | null;
  onClose: () => void;
  onUseItem: (itemId: string) => void;
  onCraft: (recipeId: string) => void;
  onBuild: (kind: BaseStructureKind) => void;
  onTransferLocker: (
    lockerId: string,
    itemId: string,
    dir: 'to_locker' | 'to_player'
  ) => void;
  onLevelUp: (
    choice: { type: 'stat'; stat: StatKey } | { type: 'skill'; skill: SkillKey }
  ) => void;
  onRestart: () => void;
}

function ModalFrame({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] bg-[#191e25] border border-[#3d4959] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[#1e242d] border-b border-[#303945] flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold tracking-wider text-[#F2EEE4]">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-[#9BA5B1]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#9BA5B1] hover:text-[#F2EEE4] border border-transparent hover:border-[#3d4959] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export const GameModals: React.FC<ModalsProps> = ({
  world,
  modal,
  activeLockerId,
  onClose,
  onUseItem,
  onCraft,
  onBuild,
  onTransferLocker,
  onLevelUp,
  onRestart,
}) => {
  const [invFilter, setInvFilter] = useState<'all' | 'gear' | 'supplies' | 'materials'>('all');

  // End Game Victory or Defeat Modal
  if (world.screen === 'VICTORY' || world.screen === 'GAME_OVER') {
    const isVictory = world.screen === 'VICTORY';
    return (
      <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-[#191e25] border border-[#424f60] p-6 space-y-5">
          <div className="space-y-1">
            <div
              className={`font-mono-num text-xs font-semibold tracking-wider ${
                isVictory ? 'text-[#7FD6A0]' : 'text-[#F07878]'
              }`}
            >
              {isVictory ? 'EXPEDITION RECORD — THRESHOLD CLEARED' : 'EXPEDITION RECORD — SIGNAL LOST'}
            </div>
            <h2 className="font-display text-3xl font-bold text-[#F2EEE4]">
              {isVictory ? 'Escaped Sector Zero' : 'Lost in the Backrooms'}
            </h2>
            <p className="text-sm text-[#B5BEC9]">
              {isVictory
                ? `${world.player.name} unlocked the Async Threshold Gate and returned to baseline reality.`
                : world.deathReason || 'Your expedition ended inside the complex.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 bg-[#13171d] border border-[#2c3440] p-3 text-xs font-mono-num">
            <div>
              <span className="text-[#8E99A6]">Turns Survived</span>
              <div className="text-base text-[#E6E2D6] font-semibold">
                {world.player.turnsSurvived}
              </div>
            </div>
            <div>
              <span className="text-[#8E99A6]">Tiles Mapped</span>
              <div className="text-base text-[#E6E2D6] font-semibold">
                {world.player.tilesExploredCount}
              </div>
            </div>
            <div>
              <span className="text-[#8E99A6]">Threats Neutralized</span>
              <div className="text-base text-[#E6E2D6] font-semibold">
                {world.player.entitiesNeutralized}
              </div>
            </div>
            <div>
              <span className="text-[#8E99A6]">Structures Built</span>
              <div className="text-base text-[#E6E2D6] font-semibold">
                {world.player.structuresBuilt}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 bg-[#D99B26] hover:bg-[#E8AE3A] text-[#121519] font-semibold text-sm transition-colors cursor-pointer"
          >
            Play Again
          </button>
        </div>
      </div>
    );
  }

  if (!modal) return null;

  // =========================================================================
  // 1. INVENTORY & EQUIPMENT
  // =========================================================================
  if (modal === 'inventory') {
    const filtered = world.player.inventory.filter((item) => {
      if (invFilter === 'gear') {
        return item.category === 'weapon' || item.category === 'armor' || item.category === 'shield';
      }
      if (invFilter === 'supplies') {
        return item.category === 'consumable' || item.category === 'key';
      }
      if (invFilter === 'materials') {
        return item.category === 'material';
      }
      return true;
    });

    return (
      <ModalFrame
        title="FIELD PACK & EQUIPMENT"
        subtitle={`Slots used: ${world.player.inventory.length} / ${world.player.maxInventorySlots} · Build a Supply Locker to store extra gear`}
        onClose={onClose}
      >
        <div className="flex items-center gap-1 mb-3 border-b border-[#2b333e] pb-2">
          {(
            [
              ['all', 'All Items'],
              ['gear', 'Weapons & Armor'],
              ['supplies', 'Food, Water & Keys'],
              ['materials', 'Materials'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setInvFilter(id)}
              className={`px-3 py-1 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                invFilter === id
                  ? 'bg-[#D99B26] text-[#121519] font-semibold'
                  : 'text-[#9BA5B1] hover:text-[#E6E2D6] bg-[#14181e]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="text-xs text-[#8E99A6] py-6 text-center">
            No items in this category. Scavenge crates, refrigerators, and cabinets to gather supplies.
          </p>
        ) : (
          <div className="divide-y divide-[#29313c]">
            {filtered.map((item) => {
              const isEquipped =
                item.id === world.player.equippedWeaponId ||
                item.id === world.player.equippedArmorId ||
                item.id === world.player.equippedShieldId;

              const actionLabel =
                item.category === 'consumable'
                  ? 'Use'
                  : item.category === 'weapon' ||
                      item.category === 'armor' ||
                      item.category === 'shield'
                    ? isEquipped
                      ? 'Unequip'
                      : 'Equip'
                    : null;

              return (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm text-[#E6E2D6] font-medium">
                      <span className="truncate">
                        {item.name}
                        {item.quantity > 1 && (
                          <span className="font-mono-num text-[#D99B26] ml-1.5">
                            x{item.quantity}
                          </span>
                        )}
                      </span>
                      {isEquipped && (
                        <span className="font-mono-num text-[11px] text-[#7FD6A0]">
                          EQUIPPED
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9BA5B1] mt-0.5">{item.description}</p>
                    {item.category === 'weapon' && (
                      <div className="text-[11px] font-mono-num text-[#C8C3B6] mt-0.5">
                        {getWeaponDamageFormula(item as WeaponItem)} · [{(item as WeaponItem).tier}]
                        {(item as WeaponItem).tags.map((t) => ` · [${t}]`).join('')}
                      </div>
                    )}
                  </div>
                  {actionLabel && (
                    <button
                      type="button"
                      onClick={() => onUseItem(item.id)}
                      className={`px-3 py-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                        isEquipped
                          ? 'bg-[#2a333f] text-[#E6E2D6] hover:bg-[#364252]'
                          : 'bg-[#D99B26] text-[#121519] hover:bg-[#E8AE3A]'
                      }`}
                    >
                      {actionLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ModalFrame>
    );
  }

  // =========================================================================
  // 2. CRAFTING BENCH
  // =========================================================================
  if (modal === 'craft') {
    const nearWorkbench = isNearStation(world, 'workbench');
    const nearStove = isNearStation(world, 'stove');

    return (
      <ModalFrame
        title="FIELD FABRICATION & CRAFTING"
        subtitle={`Nearby Stations: ${nearWorkbench ? 'Workbench Active' : 'No Workbench'} · ${nearStove ? 'Camp Stove Active' : 'No Camp Stove'} · Uses 2d6 + Craft (+Fabrication)`}
        onClose={onClose}
      >
        <div className="divide-y divide-[#29313c]">
          {CRAFTING_RECIPES.map((recipe) => {
            const stationOk =
              !recipe.requiresStation ||
              (recipe.requiresStation === 'workbench' && nearWorkbench) ||
              (recipe.requiresStation === 'stove' && nearStove);
            const matsOk = hasIngredients(world.player.inventory, recipe.ingredients);
            const canCraft = stationOk && matsOk;

            return (
              <div
                key={recipe.id}
                className="py-3 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-[#E6E2D6]">
                      {recipe.name}
                    </span>
                    <span className="text-[11px] font-mono-num text-[#9BA5B1]">
                      DC {recipe.craftDc}
                    </span>
                    {recipe.requiresStation && (
                      <span
                        className={`text-[11px] font-mono-num ${
                          stationOk ? 'text-[#7FD6A0]' : 'text-[#E09B63]'
                        }`}
                      >
                        Requires {recipe.requiresStation === 'workbench' ? 'Workbench' : 'Camp Stove'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#9BA5B1]">{recipe.description}</p>
                  <div className="text-[11px] font-mono-num flex flex-wrap gap-x-3 gap-y-0.5">
                    {recipe.ingredients.map((ing) => {
                      const have = countTemplateInInventory(
                        world.player.inventory,
                        ing.templateId
                      );
                      const ok = have >= ing.quantity;
                      return (
                        <span
                          key={ing.templateId}
                          className={ok ? 'text-[#B5BEC9]' : 'text-[#E07A7A]'}
                        >
                          {ITEM_TEMPLATES[ing.templateId]?.name ?? ing.templateId}: {have}/
                          {ing.quantity}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canCraft}
                  onClick={() => onCraft(recipe.id)}
                  className={`px-3 py-1.5 text-xs font-semibold shrink-0 transition-colors ${
                    canCraft
                      ? 'bg-[#D99B26] text-[#121519] hover:bg-[#E8AE3A] cursor-pointer'
                      : 'bg-[#252c36] text-[#667382] cursor-not-allowed'
                  }`}
                >
                  Craft
                </button>
              </div>
            );
          })}
        </div>
      </ModalFrame>
    );
  }

  // =========================================================================
  // 3. BASE BUILDING BLUEPRINTS
  // =========================================================================
  if (modal === 'build') {
    return (
      <ModalFrame
        title="OUTPOST CONSTRUCTION"
        subtitle="Structures are placed onto the open floor tile directly in front of you and appear in the 1st-person view & Automap."
        onClose={onClose}
      >
        <div className="divide-y divide-[#29313c]">
          {BUILD_BLUEPRINTS.map((bp) => {
            const matsOk = hasIngredients(world.player.inventory, bp.ingredients);
            return (
              <div
                key={bp.kind}
                className="py-3 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#E6E2D6]">
                      {bp.name}
                    </span>
                    <span className="text-[11px] font-mono-num text-[#8E99A6]">
                      {bp.maxHp} HP
                    </span>
                  </div>
                  <p className="text-xs text-[#9BA5B1]">{bp.description}</p>
                  <div className="text-[11px] font-mono-num flex flex-wrap gap-x-3 gap-y-0.5">
                    {bp.ingredients.map((ing) => {
                      const have = countTemplateInInventory(
                        world.player.inventory,
                        ing.templateId
                      );
                      const ok = have >= ing.quantity;
                      return (
                        <span
                          key={ing.templateId}
                          className={ok ? 'text-[#B5BEC9]' : 'text-[#E07A7A]'}
                        >
                          {ITEM_TEMPLATES[ing.templateId]?.name ?? ing.templateId}: {have}/
                          {ing.quantity}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!matsOk}
                  onClick={() => {
                    onBuild(bp.kind);
                    onClose();
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold shrink-0 transition-colors ${
                    matsOk
                      ? 'bg-[#D99B26] text-[#121519] hover:bg-[#E8AE3A] cursor-pointer'
                      : 'bg-[#252c36] text-[#667382] cursor-not-allowed'
                  }`}
                >
                  Build Ahead
                </button>
              </div>
            );
          })}
        </div>
      </ModalFrame>
    );
  }

  // =========================================================================
  // 4. SUPPLY LOCKER STASH
  // =========================================================================
  if (modal === 'locker' && activeLockerId) {
    const locker = world.structures.find((s) => s.id === activeLockerId);
    if (!locker || !locker.stash) return null;

    return (
      <ModalFrame
        title="OUTPOST SUPPLY LOCKER"
        subtitle="Store extra rations, water, and fabrication salvage safely at your camp."
        onClose={onClose}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#14181e] border border-[#2c3440] p-3">
            <div className="text-xs font-display font-semibold tracking-wider text-[#C8C3B6] mb-2">
              YOUR PACK ({world.player.inventory.length}/{world.player.maxInventorySlots})
            </div>
            <div className="divide-y divide-[#252c36] text-xs">
              {world.player.inventory.map((item) => (
                <div key={item.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-[#E6E2D6] truncate">
                    {item.name} {item.quantity > 1 ? `x${item.quantity}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTransferLocker(locker.id, item.id, 'to_locker')}
                    className="text-[#D99B26] hover:underline shrink-0 cursor-pointer"
                  >
                    Store
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#14181e] border border-[#2c3440] p-3">
            <div className="text-xs font-display font-semibold tracking-wider text-[#C8C3B6] mb-2">
              LOCKER STASH ({locker.stash.length}/24)
            </div>
            {locker.stash.length === 0 ? (
              <p className="text-xs text-[#8E99A6] py-4">Locker is currently empty.</p>
            ) : (
              <div className="divide-y divide-[#252c36] text-xs">
                {locker.stash.map((item) => (
                  <div key={item.id} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[#E6E2D6] truncate">
                      {item.name} {item.quantity > 1 ? `x${item.quantity}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTransferLocker(locker.id, item.id, 'to_player')}
                      className="text-[#7FD6A0] hover:underline shrink-0 cursor-pointer"
                    >
                      Take
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ModalFrame>
    );
  }

  // =========================================================================
  // 5. LEVEL UP (Pure D6: 1d6 + Class Bonus HP + Attribute or Skill)
  // =========================================================================
  if (modal === 'levelup') {
    const statKeys: StatKey[] = ['might', 'agility', 'endurance', 'perception', 'craft'];
    const allSkills: SkillKey[] = [
      'scavenging',
      'fabrication',
      'cartography',
      'stealth',
      'first_aid',
      'athletics',
      'combat',
    ];
    const untrainedSkills = allSkills.filter(
      (s) => !world.player.proficientSkills.includes(s)
    );

    return (
      <ModalFrame
        title={`ADVANCE TO LEVEL ${world.player.level + 1}`}
        subtitle={`Pure D6 Advancement: Roll 1d6 + ${world.player.hpClassBonus} (${world.player.hpTier}) Max HP and choose one upgrade.`}
        onClose={onClose}
      >
        <div className="space-y-4">
          <div>
            <div className="text-xs font-display font-semibold tracking-wider text-[#C8C3B6] mb-2">
              INCREASE AN ATTRIBUTE (+1, MAX +3)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {statKeys.map((key) => {
                const val = world.player.stats[key];
                const maxed = val >= 3;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={maxed}
                    onClick={() => {
                      onLevelUp({ type: 'stat', stat: key });
                      onClose();
                    }}
                    className={`p-2.5 border text-left transition-colors ${
                      maxed
                        ? 'border-[#262d38] bg-[#14181e] text-[#667382] cursor-not-allowed'
                        : 'border-[#3a4657] bg-[#1e242d] hover:border-[#D99B26] text-[#E6E2D6] cursor-pointer'
                    }`}
                  >
                    <div className="text-xs font-medium">{STAT_LABELS[key]}</div>
                    <div className="font-mono-num text-sm text-[#D99B26]">
                      {val >= 0 ? `+${val}` : val} → {maxed ? 'MAX' : `+${val + 1}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {untrainedSkills.length > 0 && (
            <div>
              <div className="text-xs font-display font-semibold tracking-wider text-[#C8C3B6] mb-2">
                OR GAIN SKILL PROFICIENCY
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {untrainedSkills.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => {
                      onLevelUp({ type: 'skill', skill: sk });
                      onClose();
                    }}
                    className="p-2.5 border border-[#3a4657] bg-[#1e242d] hover:border-[#7FD6A0] text-left text-xs text-[#E6E2D6] cursor-pointer transition-colors"
                  >
                    Train {SKILL_LABELS[sk]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </ModalFrame>
    );
  }

  // =========================================================================
  // 6. PURE D6 SYSTEM REFERENCE MANUAL
  // =========================================================================
  return (
    <ModalFrame
      title="PURE D6 FIELD MANUAL"
      subtitle="Core resolution rules, weapon tiers, tags, and expedition survival guide"
      onClose={onClose}
    >
      <div className="space-y-4 text-xs text-[#C8C3B6] leading-relaxed">
        <section className="space-y-1">
          <h4 className="font-display text-sm font-semibold tracking-wider text-[#E6E2D6]">
            1. CORE RESOLUTION (2d6 / 3d6)
          </h4>
          <p>
            Every attack, scavenge, stealth, survey, and fabrication check rolls{' '}
            <span className="font-mono-num text-[#E6E2D6]">2d6 + Stat Modifier + Proficiency</span>{' '}
            against a Target DC (Easy 6, Medium 8, Hard 10, Very Hard 12) or Enemy AC.
          </p>
          <p>
            <strong className="text-[#E6E2D6]">Advantage:</strong> Roll 3d6, drop lowest.{' '}
            <strong className="text-[#E6E2D6]">Disadvantage:</strong> Roll 3d6, drop highest.{' '}
            <strong className="text-[#F5D061]">Boxcars (12):</strong> Automatic Critical Hit (damage rolled with Advantage 2d6 keep highest).{' '}
            <strong className="text-[#F07878]">Snake Eyes (2):</strong> Automatic Fumble.{' '}
            <strong className="text-[#7FD6A0]">Doubles:</strong> Matching dice trigger weapon [Tag] effects!
          </p>
        </section>

        <section className="space-y-1">
          <h4 className="font-display text-sm font-semibold tracking-wider text-[#E6E2D6]">
            2. WEAPON TIERS, ARMOR & TAGS
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono-num bg-[#14181e] border border-[#2b333e] p-2.5">
            <div>[Light]: 1d6 - 1 · [Standard]: 1d6</div>
            <div>Unarmored: 7 + Agility</div>
            <div>[Martial]: 1d6 + 1 · [Heavy]: 1d6 + 2</div>
            <div>Light Armor: 8 + Agility</div>
            <div>[Massive]: 1d6 + 3 (min 1 dmg)</div>
            <div>Medium: 11 · Heavy: 13 · Shield: +1</div>
          </div>
          <p className="pt-1">
            Tags: <span className="font-mono-num text-[#E6E2D6]">[Finesse]</span> uses Agility ·{' '}
            <span className="font-mono-num text-[#E6E2D6]">[Reach]</span> hits 1 tile away ·{' '}
            <span className="font-mono-num text-[#E6E2D6]">[Ranged]</span> fires 3–4 tiles (Disadv in melee) ·{' '}
            <span className="font-mono-num text-[#E6E2D6]">[Piercing X]</span> ignores X AC ·{' '}
            <span className="font-mono-num text-[#E6E2D6]">[Brutal]</span> Doubles add +1d6 & stagger ·{' '}
            <span className="font-mono-num text-[#E6E2D6]">[Elemental]</span> Doubles burn & shock.
          </p>
        </section>

        <section className="space-y-1">
          <h4 className="font-display text-sm font-semibold tracking-wider text-[#E6E2D6]">
            3. FOUR SECTORS & BASE SURVIVAL
          </h4>
          <p>
            Explore NW <strong className="text-[#D4B95E]">Yellow Hallways</strong>, NE{' '}
            <strong className="text-[#5CC5C9]">Greco-Roman Bathhouse</strong> (clean spring water!), SW{' '}
            <strong className="text-[#C79B7A]">Liminal Apartments</strong> (kitchens with food!), and SE{' '}
            <strong className="text-[#7AC47F]">Dreamcore Field</strong> (false sky & Threshold Exit Gate).
          </p>
          <p>
            All threats are visible on the grid — never random encounters. Use Stealth, closed doors, Barricades, and Signal Beacons to establish safe outposts. Collect 2 Resonance Fuses to craft the Threshold Resonance Key.
          </p>
        </section>
      </div>
    </ModalFrame>
  );
};
