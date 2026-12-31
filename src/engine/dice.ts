import {
  ArmorItem,
  DiceRollResult,
  PlayerState,
  RollMode,
  ShieldItem,
  SkillKey,
  StatKey,
  WeaponItem,
  WeaponTag,
  WeaponTier,
} from '../types/game';

export const DIFFICULTY_DC = {
  Easy: 6,
  Medium: 8,
  Hard: 10,
  'Very Hard': 12,
  Legendary: 14,
} as const;

export const WEAPON_TIER_MODIFIER: Record<WeaponTier, number> = {
  Light: -1,
  Standard: 0,
  Martial: 1,
  Heavy: 2,
  Massive: 3,
};

export function rollD6(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function getProficiencyBonus(level: number): number {
  if (level >= 5) return 3;
  if (level >= 3) return 2;
  return 1;
}

export function computePlayerAC(player: PlayerState): number {
  const agi = player.stats.agility;
  const armor = player.inventory.find(
    (item): item is ArmorItem =>
      item.id === player.equippedArmorId && item.category === 'armor'
  );
  const shield = player.inventory.find(
    (item): item is ShieldItem =>
      item.id === player.equippedShieldId && item.category === 'shield'
  );

  let baseAc = 7 + agi; // Unarmored: 7 + Agility
  if (armor) {
    switch (armor.armorTier) {
      case 'Light':
        baseAc = 8 + agi;
        break;
      case 'Medium':
        baseAc = 11;
        break;
      case 'Heavy':
        baseAc = 13;
        break;
      default:
        baseAc = 7 + agi;
    }
  }
  if (shield) {
    baseAc += shield.acBonus;
  }
  return baseAc;
}

export function getWeaponDamageFormula(weapon: WeaponItem | null): string {
  if (!weapon) return '1d6 - 1';
  let mod = WEAPON_TIER_MODIFIER[weapon.tier];
  if (weapon.tags.includes('Versatile') && weapon.twoHandedGrip) {
    mod += 1;
  }
  if (mod === 0) return '1d6';
  return mod > 0 ? `1d6 + ${mod}` : `1d6 - ${Math.abs(mod)}`;
}

export function getWeaponRange(weapon: WeaponItem | null): number {
  if (!weapon) return 1;
  if (weapon.tags.includes('Ranged: Far')) return 4;
  if (weapon.tags.includes('Ranged: Close')) return 3;
  if (weapon.tags.includes('Reach')) return 2;
  return 1;
}

export function getWeaponPiercing(tags: WeaponTag[]): number {
  if (tags.includes('Piercing 2')) return 2;
  if (tags.includes('Piercing 1')) return 1;
  return 0;
}

export function rollPureD6Check(params: {
  label: string;
  statModifier: number;
  proficiencyBonus: number;
  otherModifier?: number;
  target: number;
  targetLabel: string;
  mode?: RollMode;
}): DiceRollResult {
  const mode = params.mode ?? 'normal';
  const otherModifier = params.otherModifier ?? 0;

  let rawDice: number[];
  let keptDice: [number, number];
  let droppedDie: number | undefined;

  if (mode === 'normal') {
    const d1 = rollD6();
    const d2 = rollD6();
    rawDice = [d1, d2];
    keptDice = [d1, d2];
  } else {
    const d1 = rollD6();
    const d2 = rollD6();
    const d3 = rollD6();
    rawDice = [d1, d2, d3];
    const sorted = [...rawDice].sort((a, b) => a - b);
    if (mode === 'advantage') {
      droppedDie = sorted[0];
      keptDice = [sorted[1], sorted[2]];
    } else {
      droppedDie = sorted[2];
      keptDice = [sorted[0], sorted[1]];
    }
  }

  const naturalSum = keptDice[0] + keptDice[1];
  const isCrit = naturalSum === 12; // Natural 12 Boxcars
  const isFumble = naturalSum === 2; // Natural 2 Snake Eyes
  const isDoubles = keptDice[0] === keptDice[1];

  const total = naturalSum + params.statModifier + params.proficiencyBonus + otherModifier;
  const success = isCrit ? true : isFumble ? false : total >= params.target;

  return {
    id: `roll-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: params.label,
    mode,
    rawDice,
    keptDice,
    droppedDie,
    naturalSum,
    statModifier: params.statModifier,
    proficiencyBonus: params.proficiencyBonus,
    otherModifier,
    total,
    target: params.target,
    targetLabel: params.targetLabel,
    success,
    isCrit,
    isFumble,
    isDoubles,
  };
}

export function resolveWeaponDamage(params: {
  tier: WeaponTier;
  tags: WeaponTag[];
  statModifier: number;
  twoHandedGrip?: boolean;
  isCrit: boolean;
  isDoubles: boolean;
}): {
  dice: number[];
  kept: number;
  tierMod: number;
  statMod: number;
  bonusDie?: number;
  total: number;
  doublesEffect?: string;
} {
  let tierMod = WEAPON_TIER_MODIFIER[params.tier];
  if (params.tags.includes('Versatile') && params.twoHandedGrip) {
    tierMod += 1;
  }

  const hasTwoHandedAdvantage = params.tags.includes('Two-Handed');
  const rollAdvantage = hasTwoHandedAdvantage || params.isCrit;

  let dice: number[];
  let kept: number;
  if (rollAdvantage) {
    const a = rollD6();
    const b = rollD6();
    dice = [a, b];
    kept = Math.max(a, b);
  } else {
    const a = rollD6();
    dice = [a];
    kept = a;
  }

  // Pure D6 Crit: Roll damage with Advantage (2d6 keep highest); if already Two-Handed, double flat bonus (min +2)
  let effectiveTierMod = tierMod;
  let effectiveStatMod = params.statModifier;
  if (params.isCrit && hasTwoHandedAdvantage) {
    const flatSum = tierMod + params.statModifier;
    effectiveTierMod = tierMod + Math.max(2, flatSum);
  }

  let bonusDie: number | undefined;
  let doublesEffect: string | undefined;

  if (params.isDoubles) {
    if (params.tags.includes('Brutal')) {
      bonusDie = rollD6();
      doublesEffect = `Brutal Doubles (+${bonusDie} dmg & staggered)`;
    } else if (params.tags.includes('Elemental')) {
      doublesEffect = 'Elemental Doubles (Target Shocked/Burned)';
    } else if (params.tags.includes('Ammo') || params.tags.includes('Reload')) {
      doublesEffect = 'Doubles Proc (Ammo cell depleted — needs Reload)';
    } else if (params.isCrit) {
      doublesEffect = 'Boxcars Critical Hit';
    } else {
      doublesEffect = 'Doubles Momentum (+1 bonus dmg)';
      bonusDie = 1;
    }
  }

  const rawTotal = kept + effectiveTierMod + effectiveStatMod + (bonusDie ?? 0);
  const total = Math.max(1, rawTotal);

  return {
    dice,
    kept,
    tierMod: effectiveTierMod,
    statMod: effectiveStatMod,
    bonusDie,
    total,
    doublesEffect,
  };
}

export function getPlayerRollMode(
  player: PlayerState,
  extraAdv: boolean = false,
  extraDisadv: boolean = false
): RollMode {
  let advCount = extraAdv ? 1 : 0;
  let disadvCount = extraDisadv ? 1 : 0;

  if (player.hunger <= 0 || player.thirst <= 0) {
    disadvCount += 1;
  }
  if (player.statuses.some((s) => s.kind === 'prone' || s.kind === 'shocked')) {
    disadvCount += 1;
  }
  if (player.statuses.some((s) => s.kind === 'well_rested')) {
    advCount += 1;
  }

  if (advCount > disadvCount) return 'advantage';
  if (disadvCount > advCount) return 'disadvantage';
  return 'normal';
}

export function resolvePlayerSkillCheck(
  player: PlayerState,
  label: string,
  stat: StatKey,
  skill: SkillKey,
  dc: number,
  extraAdv: boolean = false,
  extraDisadv: boolean = false
): DiceRollResult {
  const isProficient = player.proficientSkills.includes(skill);
  const prof = isProficient ? getProficiencyBonus(player.level) : 0;
  const mode = getPlayerRollMode(player, extraAdv, extraDisadv);

  return rollPureD6Check({
    label,
    statModifier: player.stats[stat],
    proficiencyBonus: prof,
    target: dc,
    targetLabel: `DC ${dc}`,
    mode,
  });
}

export function getAttackStatForWeapon(weapon: WeaponItem | null): StatKey {
  if (!weapon) return 'might';
  if (weapon.tags.includes('Finesse')) return 'agility';
  if (weapon.tags.includes('Ranged: Close') || weapon.tags.includes('Ranged: Far')) {
    return 'perception';
  }
  return 'might';
}
