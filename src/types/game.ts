export type BiomeId = 'hallways' | 'bathhouse' | 'apartments' | 'dreamcore';

export type Direction = 0 | 1 | 2 | 3; // 0: North (-y), 1: East (+x), 2: South (+y), 3: West (-x)

export type TileKind =
  | 'void'
  | 'floor'
  | 'wall'
  | 'pillar'
  | 'door_closed'
  | 'door_open'
  | 'water_shallow'
  | 'water_spring'
  | 'threshold_gate'
  | 'barricade';

export type StatKey = 'might' | 'agility' | 'endurance' | 'perception' | 'craft';

export type SkillKey =
  | 'scavenging'
  | 'fabrication'
  | 'cartography'
  | 'stealth'
  | 'first_aid'
  | 'athletics'
  | 'combat';

export type HpClassTier = 'Fragile' | 'Skirmisher' | 'Warrior' | 'Juggernaut';

export type WeaponTier = 'Light' | 'Standard' | 'Martial' | 'Heavy' | 'Massive';

export type ArmorTier = 'Unarmored' | 'Light' | 'Medium' | 'Heavy';

export type WeaponTag =
  | 'Finesse'
  | 'Two-Handed'
  | 'Versatile'
  | 'Ranged: Close'
  | 'Ranged: Far'
  | 'Reach'
  | 'Piercing 1'
  | 'Piercing 2'
  | 'Ammo'
  | 'Reload'
  | 'Brutal'
  | 'Elemental';

export type ItemCategory = 'weapon' | 'armor' | 'shield' | 'consumable' | 'material' | 'key';

export interface BaseItem {
  id: string;
  templateId: string;
  name: string;
  category: ItemCategory;
  description: string;
  quantity: number;
  stackable: boolean;
  iconKey: string;
}

export interface WeaponItem extends BaseItem {
  category: 'weapon';
  tier: WeaponTier;
  tags: WeaponTag[];
  loaded?: boolean;
  ammoMax?: number;
  ammoCurrent?: number;
  twoHandedGrip?: boolean; // For [Versatile] toggle
}

export interface ArmorItem extends BaseItem {
  category: 'armor';
  armorTier: ArmorTier;
}

export interface ShieldItem extends BaseItem {
  category: 'shield';
  acBonus: number;
}

export interface ConsumableItem extends BaseItem {
  category: 'consumable';
  hungerRestore?: number;
  thirstRestore?: number;
  hpRestore?: number;
  curesStatus?: boolean;
  isDirtyWater?: boolean;
}

export interface MaterialItem extends BaseItem {
  category: 'material';
}

export interface KeyItem extends BaseItem {
  category: 'key';
}

export type InventoryItem =
  | WeaponItem
  | ArmorItem
  | ShieldItem
  | ConsumableItem
  | MaterialItem
  | KeyItem;

export type RollMode = 'normal' | 'advantage' | 'disadvantage';

export interface DiceRollResult {
  id: string;
  label: string;
  mode: RollMode;
  rawDice: number[]; // 2 dice for normal, 3 for adv/disadv
  keptDice: [number, number];
  droppedDie?: number;
  naturalSum: number;
  statModifier: number;
  proficiencyBonus: number;
  otherModifier: number;
  total: number;
  target: number;
  targetLabel: string; // e.g., "DC 8" or "AC 10"
  success: boolean;
  isCrit: boolean; // Natural 12 (Boxcars)
  isFumble: boolean; // Natural 2 (Snake Eyes)
  isDoubles: boolean;
  doublesEffect?: string;
  damageRoll?: {
    dice: number[];
    kept: number;
    tierMod: number;
    statMod: number;
    bonusDie?: number;
    total: number;
  };
}

export type StatusEffectKind = 'burning' | 'shocked' | 'prone' | 'stealthed' | 'well_rested';

export interface StatusEffect {
  kind: StatusEffectKind;
  turns: number;
  value?: number;
}

export type EntityIntent = 'dormant' | 'patrolling' | 'alerted' | 'windup' | 'stunned';

export interface Entity {
  id: string;
  templateId: string;
  name: string;
  biome: BiomeId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ac: number;
  attackMod: number;
  damageTier: WeaponTier;
  tags: WeaponTag[];
  range: number; // 1 = melee, 2 = reach/ranged
  xpReward: number;
  intent: EntityIntent;
  alertRange: number;
  homeX: number;
  homeY: number;
  patrolRadius: number;
  spriteKey: string;
  statuses: StatusEffect[];
  lootTable: string[];
  description: string;
  lastMovedTurn: number;
}

export type ContainerKind =
  | 'supply_crate'
  | 'fridge'
  | 'cabinet'
  | 'amphora'
  | 'maintenance_box'
  | 'nightstand'
  | 'gazebo_cache'
  | 'tv_stand';

export interface WorldContainer {
  id: string;
  x: number;
  y: number;
  kind: ContainerKind;
  name: string;
  biome: BiomeId;
  searched: boolean;
  dc: number;
  guaranteedItems?: string[];
  spriteKey: string;
}

export type BaseStructureKind =
  | 'cot'
  | 'stove'
  | 'workbench'
  | 'locker'
  | 'barricade'
  | 'beacon';

export interface BaseStructure {
  id: string;
  kind: BaseStructureKind;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  stash?: InventoryItem[];
}

export interface TileData {
  x: number;
  y: number;
  biome: BiomeId;
  kind: TileKind;
  wallVariant: number; // 0-3 texture variations
  floorVariant: number;
  explored: boolean;
  visible: boolean;
  roomLabel?: string; // e.g., "Kitchen", "Bedroom", "Main Pool", "Hallway"
}

export interface SurvivorArchetype {
  id: string;
  name: string;
  roleTitle: string;
  hpTier: HpClassTier;
  hpBonus: number;
  portraitKey: string;
  summary: string;
  stats: Record<StatKey, number>;
  proficientSkills: SkillKey[];
  startingGear: string[];
}

export interface PlayerState {
  name: string;
  archetypeId: string;
  archetypeName: string;
  hpTier: HpClassTier;
  hpClassBonus: number;
  portraitKey: string;
  x: number;
  y: number;
  dir: Direction;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUp: boolean;
  hp: number;
  maxHp: number;
  hunger: number; // 0 - 100
  thirst: number; // 0 - 100
  stats: Record<StatKey, number>;
  proficientSkills: SkillKey[];
  inventory: InventoryItem[];
  maxInventorySlots: number;
  equippedWeaponId: string | null;
  equippedArmorId: string | null;
  equippedShieldId: string | null;
  statuses: StatusEffect[];
  stealthTurns: number;
  turnsSurvived: number;
  tilesExploredCount: number;
  entitiesNeutralized: number;
  structuresBuilt: number;
}

export interface LogEntry {
  id: string;
  turn: number;
  text: string;
  tone: 'neutral' | 'good' | 'warn' | 'danger' | 'dice' | 'discovery';
}

export interface CraftingRecipe {
  id: string;
  outputTemplateId: string;
  outputQuantity: number;
  name: string;
  description: string;
  requiresStation?: 'workbench' | 'stove';
  craftDc: number;
  ingredients: { templateId: string; quantity: number }[];
}

export interface BuildBlueprint {
  kind: BaseStructureKind;
  name: string;
  description: string;
  placeInFront: boolean; // barricades & structures placed in front tile
  ingredients: { templateId: string; quantity: number }[];
  maxHp: number;
}

export type GameScreenState = 'TITLE_MENU' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';

export interface GameWorldState {
  seed: number;
  width: number;
  height: number;
  tiles: TileData[][];
  entities: Entity[];
  containers: WorldContainer[];
  structures: BaseStructure[];
  exitPos: { x: number; y: number };
  exitUnlocked: boolean;
  turn: number;
  player: PlayerState;
  logs: LogEntry[];
  lastRoll: DiceRollResult | null;
  screen: GameScreenState;
  deathReason?: string;
}
