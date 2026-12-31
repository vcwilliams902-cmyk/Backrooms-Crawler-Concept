import {
  BiomeId,
  ContainerKind,
  Entity,
  GameWorldState,
  PlayerState,
  TileData,
  TileKind,
  WorldContainer,
} from '../types/game';
import {
  createItemInstance,
  ENTITY_TEMPLATES,
  SURVIVOR_ARCHETYPES,
} from './data';

class SeededRng {
  private s: number;
  constructor(seed: number) {
    this.s = seed % 2147483647;
    if (this.s <= 0) this.s += 2147483646;
  }
  next(): number {
    this.s = (this.s * 16807) % 2147483647;
    return (this.s - 1) / 2147483646;
  }
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  chance(prob: number): boolean {
    return this.next() < prob;
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export const WORLD_WIDTH = 42;
export const WORLD_HEIGHT = 42;

function getBiomeForCoord(x: number, y: number): BiomeId {
  const east = x >= 21;
  const south = y >= 21;
  if (!east && !south) return 'hallways';
  if (east && !south) return 'bathhouse';
  if (!east && south) return 'apartments';
  return 'dreamcore';
}

function makeEntity(
  templateId: string,
  x: number,
  y: number,
  index: number
): Entity {
  const tpl = ENTITY_TEMPLATES[templateId];
  return {
    id: `ent-${templateId}-${index}`,
    templateId: tpl.templateId,
    name: tpl.name,
    biome: tpl.biome,
    x,
    y,
    hp: tpl.maxHp,
    maxHp: tpl.maxHp,
    ac: tpl.ac,
    attackMod: tpl.attackMod,
    damageTier: tpl.damageTier,
    tags: [...tpl.tags],
    range: tpl.range,
    xpReward: tpl.xpReward,
    intent: 'patrolling',
    alertRange: tpl.alertRange,
    homeX: x,
    homeY: y,
    patrolRadius: tpl.patrolRadius,
    spriteKey: tpl.spriteKey,
    statuses: [],
    lootTable: [...tpl.lootTable],
    description: tpl.description,
    lastMovedTurn: 0,
  };
}

export function isWalkableTile(kind: TileKind): boolean {
  return (
    kind === 'floor' ||
    kind === 'door_open' ||
    kind === 'water_shallow'
  );
}

export function isOpaqueTile(kind: TileKind): boolean {
  return (
    kind === 'wall' ||
    kind === 'void' ||
    kind === 'door_closed' ||
    kind === 'pillar' ||
    kind === 'threshold_gate'
  );
}

export function updateVisibility(
  tiles: TileData[][],
  px: number,
  py: number,
  radius: number = 8
): number {
  const h = tiles.length;
  const w = tiles[0].length;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      tiles[y][x].visible = false;
    }
  }

  let newlyExplored = 0;
  const markVisible = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    tiles[y][x].visible = true;
    if (!tiles[y][x].explored) {
      tiles[y][x].explored = true;
      newlyExplored++;
    }
  };

  markVisible(px, py);

  const rays = 96;
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let rx = px + 0.5;
    let ry = py + 0.5;
    for (let step = 0; step < radius * 2; step++) {
      rx += dx * 0.5;
      ry += dy * 0.5;
      const tx = Math.floor(rx);
      const ty = Math.floor(ry);
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) break;
      markVisible(tx, ty);
      if (isOpaqueTile(tiles[ty][tx].kind)) {
        break;
      }
    }
  }

  return newlyExplored;
}

export function revealRadiusOnMap(
  tiles: TileData[][],
  cx: number,
  cy: number,
  radius: number
): number {
  let count = 0;
  const h = tiles.length;
  const w = tiles[0].length;
  for (let y = Math.max(0, cy - radius); y <= Math.min(h - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(w - 1, cx + radius); x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= radius && !tiles[y][x].explored) {
        tiles[y][x].explored = true;
        count++;
      }
    }
  }
  return count;
}

export function generateWorld(
  archetypeId: string,
  customName?: string,
  seedInput?: number
): GameWorldState {
  const seed = seedInput ?? Math.floor(Math.random() * 899999) + 100000;
  const rng = new SeededRng(seed);

  const tiles: TileData[][] = [];
  for (let y = 0; y < WORLD_HEIGHT; y++) {
    const row: TileData[] = [];
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const isOuterBorder =
        x === 0 || y === 0 || x === WORLD_WIDTH - 1 || y === WORLD_HEIGHT - 1;
      row.push({
        x,
        y,
        biome: getBiomeForCoord(x, y),
        kind: isOuterBorder ? 'wall' : 'floor',
        wallVariant: rng.int(0, 3),
        floorVariant: rng.int(0, 2),
        explored: false,
        visible: false,
      });
    }
    tiles.push(row);
  }

  const setTile = (
    x: number,
    y: number,
    kind: TileKind,
    roomLabel?: string,
    wallVariant?: number
  ) => {
    if (x <= 0 || y <= 0 || x >= WORLD_WIDTH - 1 || y >= WORLD_HEIGHT - 1) return;
    tiles[y][x].kind = kind;
    if (roomLabel !== undefined) tiles[y][x].roomLabel = roomLabel;
    if (wallVariant !== undefined) tiles[y][x].wallVariant = wallVariant;
  };

  const fillRect = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    kind: TileKind,
    roomLabel?: string
  ) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        setTile(x, y, kind, roomLabel);
      }
    }
  };

  const drawBoxWalls = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    roomLabel?: string
  ) => {
    fillRect(x1, y1, x2, y2, 'floor', roomLabel);
    for (let x = x1; x <= x2; x++) {
      setTile(x, y1, 'wall');
      setTile(x, y2, 'wall');
    }
    for (let y = y1; y <= y2; y++) {
      setTile(x1, y, 'wall');
      setTile(x2, y, 'wall');
    }
  };

  // =========================================================================
  // SECTOR BOUNDARY WALLS (with intentional threshold passages!)
  // =========================================================================
  for (let i = 1; i < WORLD_WIDTH - 1; i++) {
    setTile(20, i, 'wall');
    setTile(i, 20, 'wall');
  }

  // =========================================================================
  // SECTOR 0 (NW: 1..19, 1..19): LEVEL 0 — YELLOW HALLWAYS
  // =========================================================================
  fillRect(1, 1, 19, 19, 'floor', 'Yellow Hallways');

  // Create classic Kane Parsons open partition walls & structural pillars
  // Starting Threshold Entry Bay (2..6, 2..6)
  drawBoxWalls(1, 1, 7, 7, 'Entry Bay');
  setTile(7, 4, 'door_open', 'Entry Bay');
  setTile(4, 7, 'door_open', 'Entry Bay');

  // Partition walls creating winding fluorescent hallways & half-open bays
  const hallwayWalls: [number, number, number, number][] = [
    [10, 2, 10, 6],
    [14, 1, 14, 8],
    [11, 5, 13, 5],
    [16, 4, 18, 4],
    [3, 10, 8, 10],
    [8, 10, 8, 15],
    [11, 9, 11, 14],
    [11, 12, 16, 12],
    [16, 10, 16, 16],
    [2, 14, 5, 14],
    [5, 14, 5, 18],
    [11, 16, 14, 16],
  ];
  for (const [x1, y1, x2, y2] of hallwayWalls) {
    fillRect(x1, y1, x2, y2, 'wall');
  }

  // Maintenance Utility Room in NE corner of Level 0
  drawBoxWalls(15, 1, 19, 6, 'Maintenance Utility');
  setTile(15, 3, 'door_closed', 'Maintenance Utility');

  // Support pillars in open yellow bays
  const hallwayPillars: [number, number][] = [
    [9, 8],
    [13, 8],
    [18, 9],
    [18, 14],
    [3, 17],
    [9, 18],
    [14, 18],
  ];
  for (const [px, py] of hallwayPillars) {
    setTile(px, py, 'pillar', 'Yellow Hallways');
  }

  // Add subtle random doorway openings / variation partitions while keeping routes clear
  if (rng.chance(0.5)) {
    setTile(10, 4, 'floor', 'Yellow Hallways');
  }
  setTile(11, 10, 'door_closed', 'Yellow Hallways');
  setTile(8, 12, 'door_open', 'Yellow Hallways');

  // =========================================================================
  // SECTOR 1 (NE: 21..40, 1..19): GRECO-ROMAN BATHHOUSE (POOLROOMS)
  // =========================================================================
  fillRect(21, 1, 40, 19, 'floor', 'Marble Colonnade');

  // Large central sunken turquoise pool with shallow walkable water
  fillRect(24, 4, 37, 15, 'water_shallow', 'Grand Bath Pool');

  // Central marble island sanctuary inside the pool
  fillRect(28, 7, 33, 12, 'floor', 'Spring Sanctum');
  // Four ornate marble pillars framing the sanctum
  setTile(28, 7, 'pillar', 'Spring Sanctum');
  setTile(33, 7, 'pillar', 'Spring Sanctum');
  setTile(28, 12, 'pillar', 'Spring Sanctum');
  setTile(33, 12, 'pillar', 'Spring Sanctum');

  // Clean drinkable Greco-Roman Spring Basins
  setTile(30, 9, 'water_spring', 'Spring Sanctum');
  setTile(31, 9, 'water_spring', 'Spring Sanctum');

  // Perimeter colonnade pillars along dry walkways
  for (let x = 23; x <= 38; x += 3) {
    setTile(x, 3, 'pillar', 'Marble Colonnade');
    setTile(x, 16, 'pillar', 'Marble Colonnade');
  }
  for (let y = 5; y <= 14; y += 3) {
    setTile(23, y, 'pillar', 'Marble Colonnade');
    setTile(38, y, 'pillar', 'Marble Colonnade');
  }

  // Side bathhouse alcoves in north wall & east wall
  drawBoxWalls(22, 1, 27, 3, 'North Bath Alcove');
  setTile(25, 3, 'floor', 'North Bath Alcove');
  setTile(24, 2, 'water_spring', 'North Bath Alcove');

  drawBoxWalls(34, 1, 40, 3, 'East Cistern');
  setTile(36, 3, 'floor', 'East Cistern');

  // =========================================================================
  // SECTOR 2 (SW: 1..19, 21..40): MODERN LIMINAL APARTMENTS
  // =========================================================================
  fillRect(1, 21, 19, 40, 'floor', 'Apartment Hallway');

  // Suite A (North-West): Living Room + Kitchen + Bedroom
  drawBoxWalls(1, 21, 9, 27, 'Living Room');
  setTile(9, 24, 'door_closed', 'Living Room');

  drawBoxWalls(1, 27, 6, 33, 'Kitchen');
  setTile(4, 27, 'door_open', 'Kitchen'); // Living Room -> Kitchen
  setTile(6, 30, 'door_closed', 'Kitchen'); // Kitchen -> Corridor

  drawBoxWalls(1, 33, 8, 40, 'Bedroom');
  setTile(8, 36, 'door_closed', 'Bedroom');

  // Suite B (East of central apartment hall): Bedroom + Kitchen + Living Room
  drawBoxWalls(12, 21, 19, 26, 'Bedroom');
  setTile(12, 23, 'door_closed', 'Bedroom');

  drawBoxWalls(12, 26, 19, 32, 'Living Room');
  setTile(12, 29, 'door_closed', 'Living Room');
  setTile(16, 26, 'door_open', 'Living Room'); // Bedroom -> Living Room

  drawBoxWalls(12, 32, 19, 39, 'Kitchen');
  setTile(12, 35, 'door_closed', 'Kitchen');
  setTile(15, 32, 'door_open', 'Kitchen'); // Living Room -> Kitchen

  // Add hallway pillar/alcove
  setTile(10, 31, 'pillar', 'Apartment Hallway');

  // =========================================================================
  // SECTOR 3 (SE: 21..40, 21..40): DREAMCORE FIELD (THE FALSE SKY)
  // =========================================================================
  fillRect(21, 21, 40, 40, 'floor', 'Dreamcore Meadow');

  // Low dreamcore white-archway / picket partitions framing the meadow without claustrophobia
  const dreamPillars: [number, number][] = [
    [25, 24],
    [25, 27],
    [33, 24],
    [33, 27],
    [25, 34],
    [31, 36],
  ];
  for (const [dx, dy] of dreamPillars) {
    setTile(dx, dy, 'pillar', 'Dreamcore Meadow');
  }

  // Central Dreamcore Pavilion / Gazebo (28..32, 28..32)
  setTile(28, 28, 'pillar', 'Meadow Pavilion');
  setTile(32, 28, 'pillar', 'Meadow Pavilion');
  setTile(28, 32, 'pillar', 'Meadow Pavilion');
  setTile(32, 32, 'pillar', 'Meadow Pavilion');
  fillRect(29, 29, 31, 31, 'floor', 'Meadow Pavilion');

  // Small reflecting pond in Dreamcore
  fillRect(22, 35, 24, 38, 'water_shallow', 'Sky Pond');
  setTile(23, 37, 'water_spring', 'Sky Pond');

  // Async Threshold Exit Chamber in SE corner (35..39, 35..39)
  drawBoxWalls(35, 35, 40, 40, 'Threshold Gate');
  setTile(35, 37, 'floor', 'Threshold Gate');
  setTile(35, 38, 'floor', 'Threshold Gate');
  const exitPos = { x: 38, y: 37 };
  setTile(exitPos.x, exitPos.y, 'threshold_gate', 'Threshold Gate');

  // =========================================================================
  // INTER-BIOME THRESHOLD PASSAGES (Guaranteed open connectivity!)
  // =========================================================================
  // Hallways <-> Bathhouse (x = 20)
  setTile(20, 8, 'door_closed', 'Sector Threshold');
  setTile(20, 15, 'door_open', 'Sector Threshold');
  setTile(19, 8, 'floor');
  setTile(21, 8, 'floor');
  setTile(19, 15, 'floor');
  setTile(21, 15, 'floor');

  // Hallways <-> Apartments (y = 20)
  setTile(10, 20, 'door_closed', 'Sector Threshold');
  setTile(11, 20, 'floor', 'Sector Threshold');
  setTile(10, 19, 'floor');
  setTile(11, 19, 'floor');
  setTile(10, 21, 'floor');
  setTile(11, 21, 'floor');

  // Bathhouse <-> Dreamcore Field (y = 20)
  setTile(29, 20, 'door_open', 'Sky Threshold');
  setTile(30, 20, 'door_open', 'Sky Threshold');
  setTile(29, 19, 'floor');
  setTile(30, 19, 'floor');
  setTile(29, 21, 'floor');
  setTile(30, 21, 'floor');

  // Apartments <-> Dreamcore Field (x = 20)
  setTile(20, 29, 'door_closed', 'Patio Threshold');
  setTile(19, 29, 'floor');
  setTile(21, 29, 'floor');

  // =========================================================================
  // CONTAINERS & SCAVENGE POINTS
  // =========================================================================
  const containers: WorldContainer[] = [];
  const addContainer = (
    x: number,
    y: number,
    kind: ContainerKind,
    name: string,
    dc: number,
    guaranteedItems?: string[]
  ) => {
    if (!isWalkableTile(tiles[y][x].kind)) return;
    const biome = tiles[y][x].biome;
    containers.push({
      id: `cnt-${x}-${y}`,
      x,
      y,
      kind,
      name,
      biome,
      searched: false,
      dc,
      guaranteedItems,
      spriteKey: kind,
    });
  };

  // Level 0 Hallways containers
  addContainer(5, 2, 'supply_crate', 'Async Drop Crate', 6, ['lumber_plank', 'scrap_metal', 'almond_water']);
  addContainer(12, 3, 'supply_crate', 'Cardboard Archive Box', 7, ['tape_roll', 'lumber_plank']);
  addContainer(17, 2, 'maintenance_box', 'Ballast Locker', 8, ['quartz_fuse', 'copper_wire', 'battery_cell']);
  addContainer(2, 12, 'supply_crate', 'Abandoned Tool Case', 7, ['scrap_metal', 'cloth_rag']);
  addContainer(13, 14, 'maintenance_box', 'Electrical Panel Crate', 8, ['copper_wire', 'battery_cell', 'murky_water']);
  addContainer(18, 17, 'supply_crate', 'Surveyor Pack', 8, ['mre_ration', 'almond_water', 'bandage']);

  // Bathhouse containers
  addContainer(22, 2, 'amphora', 'Marble Amphora', 7, ['almond_water', 'cloth_rag']);
  addContainer(38, 2, 'amphora', 'Gilded Bath Urn', 8, ['quartz_fuse', 'almond_water', 'bandage']);
  addContainer(31, 11, 'supply_crate', 'Sanctum Offering Chest', 8, ['sledgehammer', 'purified_water']);
  addContainer(39, 10, 'amphora', 'Stone Amphora', 7, ['cloth_rag', 'scrap_metal']);
  addContainer(22, 18, 'supply_crate', 'Pool Maintenance Tote', 7, ['tape_roll', 'lumber_plank', 'scrap_metal']);

  // Apartments containers (Bedrooms, Kitchens, Living Rooms)
  addContainer(3, 23, 'tv_stand', 'Static CRT Console', 7, ['copper_wire', 'battery_cell', 'lumber_plank']);
  addContainer(2, 29, 'fridge', 'Apartment Refrigerator', 6, ['canned_peaches', 'purified_water', 'stale_crackers']);
  addContainer(4, 31, 'cabinet', 'Kitchen Pantry Cabinet', 6, ['canned_peaches', 'cloth_rag', 'tape_roll']);
  addContainer(3, 38, 'nightstand', 'Bedroom Nightstand', 7, ['bandage', 'cloth_rag', 'battery_cell']);
  addContainer(17, 22, 'nightstand', 'Master Bedroom Dresser', 7, ['cloth_rag', 'lumber_plank', 'almond_water']);
  addContainer(17, 28, 'tv_stand', 'Living Room Credenza', 8, ['copper_wire', 'lumber_plank', 'scrap_metal']);
  addContainer(17, 34, 'fridge', 'Stainless Fridge', 6, ['canned_peaches', 'mre_ration', 'purified_water']);
  addContainer(14, 37, 'cabinet', 'Upper Kitchen Cabinet', 8, ['quartz_fuse', 'stale_crackers', 'tape_roll']);

  // Dreamcore Field containers
  addContainer(30, 30, 'gazebo_cache', 'Pavilion Field Trunk', 8, ['quartz_fuse', 'flare_launcher', 'mre_ration']);
  addContainer(23, 24, 'supply_crate', 'White Fence Supply Box', 7, ['lumber_plank', 'scrap_metal', 'almond_water']);
  addContainer(37, 25, 'supply_crate', 'Async Weather Station', 8, ['battery_cell', 'copper_wire', 'bandage']);
  addContainer(27, 38, 'supply_crate', 'Picnic Provision Case', 7, ['canned_peaches', 'purified_water']);

  // =========================================================================
  // VISIBLE, NON-RANDOM ENTITIES (Clearly patrolled territories, safe start!)
  // =========================================================================
  const entities: Entity[] = [
    // Level 0 Hallways (well away from start 3,3)
    makeEntity('conduit_drone', 12, 8, 1),
    makeEntity('bacteria_husk', 17, 11, 2),
    makeEntity('bacteria_husk', 7, 17, 3),

    // Greco-Roman Bathhouse
    makeEntity('marble_sentinel', 26, 9, 4),
    makeEntity('marble_sentinel', 35, 11, 5),
    makeEntity('conduit_drone', 31, 17, 6),

    // Modern Apartments
    makeEntity('static_tenant', 10, 27, 7),
    makeEntity('static_tenant', 15, 29, 8),
    makeEntity('bacteria_husk', 10, 37, 9),

    // Dreamcore Field
    makeEntity('horizon_walker', 28, 25, 10),
    makeEntity('horizon_walker', 34, 33, 11),
  ];

  // =========================================================================
  // PLAYER INITIALIZATION
  // =========================================================================
  const archetype =
    SURVIVOR_ARCHETYPES.find((a) => a.id === archetypeId) ?? SURVIVOR_ARCHETYPES[0];

  const inventory = archetype.startingGear.map((tplId) => createItemInstance(tplId));
  // Stack duplicates in starting gear
  const stackedInv: typeof inventory = [];
  for (const item of inventory) {
    if (item.stackable) {
      const existing = stackedInv.find((i) => i.templateId === item.templateId);
      if (existing) {
        existing.quantity += item.quantity;
        continue;
      }
    }
    stackedInv.push(item);
  }

  const firstWeapon = stackedInv.find((i) => i.category === 'weapon') ?? null;
  const firstArmor = stackedInv.find((i) => i.category === 'armor') ?? null;
  const firstShield = stackedInv.find((i) => i.category === 'shield') ?? null;

  const startHp = 10 + archetype.hpBonus; // Pure D6 rule: 10 + Class Bonus HP
  const startX = 3;
  const startY = 3;

  const exploredInit = updateVisibility(tiles, startX, startY, 8);

  const player: PlayerState = {
    name: customName?.trim() || archetype.name,
    archetypeId: archetype.id,
    archetypeName: archetype.roleTitle,
    hpTier: archetype.hpTier,
    hpClassBonus: archetype.hpBonus,
    portraitKey: archetype.portraitKey,
    x: startX,
    y: startY,
    dir: 1, // Facing East toward the first doorway and Async Drop Crate
    level: 1,
    xp: 0,
    xpToNext: 100,
    pendingLevelUp: false,
    hp: startHp,
    maxHp: startHp,
    hunger: 92,
    thirst: 90,
    stats: { ...archetype.stats },
    proficientSkills: [...archetype.proficientSkills],
    inventory: stackedInv,
    maxInventorySlots: 16,
    equippedWeaponId: firstWeapon?.id ?? null,
    equippedArmorId: firstArmor?.id ?? null,
    equippedShieldId: firstShield?.id ?? null,
    statuses: [],
    stealthTurns: 0,
    turnsSurvived: 0,
    tilesExploredCount: exploredInit,
    entitiesNeutralized: 0,
    structuresBuilt: 0,
  };

  return {
    seed,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    tiles,
    entities,
    containers,
    structures: [],
    exitPos,
    exitUnlocked: false,
    turn: 1,
    player,
    logs: [
      {
        id: 'log-init-1',
        turn: 1,
        text: `Entered Sector Zero (${player.name}, ${player.archetypeName}). Fluorescent hum fills the Entry Bay.`,
        tone: 'discovery',
      },
      {
        id: 'log-init-2',
        turn: 1,
        text: 'Objective: Explore all four sectors, maintain food and water, collect 2 Resonance Fuses to craft a Threshold Key, and reach the Exit Gate in the Dreamcore Field.',
        tone: 'neutral',
      },
    ],
    lastRoll: null,
    screen: 'PLAYING',
  };
}
