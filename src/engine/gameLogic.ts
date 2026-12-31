import {
  BaseStructure,
  BaseStructureKind,
  ConsumableItem,
  Direction,
  Entity,
  GameWorldState,
  InventoryItem,
  LogEntry,
  PlayerState,
  SkillKey,
  StatKey,
  WeaponItem,
} from '../types/game';
import {
  BUILD_BLUEPRINTS,
  CRAFTING_RECIPES,
  createItemInstance,
  ITEM_TEMPLATES,
} from './data';
import {
  computePlayerAC,
  getAttackStatForWeapon,
  getPlayerRollMode,
  getProficiencyBonus,
  getWeaponPiercing,
  getWeaponRange,
  resolvePlayerSkillCheck,
  resolveWeaponDamage,
  rollD6,
  rollPureD6Check,
} from './dice';
import { sound } from './sound';
import {
  isOpaqueTile,
  isWalkableTile,
  revealRadiusOnMap,
  updateVisibility,
} from './worldGen';

export const SAVE_STORAGE_KEY = 'threshold_90_save_v1';

export function dirDelta(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case 0:
      return { dx: 0, dy: -1 };
    case 1:
      return { dx: 1, dy: 0 };
    case 2:
      return { dx: 0, dy: 1 };
    case 3:
      return { dx: -1, dy: 0 };
  }
}

export function getDirectionLabel(dir: Direction): string {
  return ['North', 'East', 'South', 'West'][dir];
}

function pushLog(
  logs: LogEntry[],
  turn: number,
  text: string,
  tone: LogEntry['tone'] = 'neutral'
): LogEntry[] {
  const entry: LogEntry = {
    id: `log-${turn}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    turn,
    text,
    tone,
  };
  return [entry, ...logs].slice(0, 60);
}

export function addItemToInventory(
  inv: InventoryItem[],
  item: InventoryItem,
  maxSlots: number
): { inventory: InventoryItem[]; added: boolean } {
  const next = inv.map((i) => ({ ...i }));
  if (item.stackable) {
    const existing = next.find((i) => i.templateId === item.templateId);
    if (existing) {
      existing.quantity += item.quantity;
      return { inventory: next, added: true };
    }
  }
  if (next.length >= maxSlots) {
    return { inventory: next, added: false };
  }
  next.push({ ...item });
  return { inventory: next, added: true };
}

export function countTemplateInInventory(
  inv: InventoryItem[],
  templateId: string
): number {
  return inv
    .filter((i) => i.templateId === templateId)
    .reduce((sum, i) => sum + i.quantity, 0);
}

export function consumeIngredients(
  inv: InventoryItem[],
  ingredients: { templateId: string; quantity: number }[]
): InventoryItem[] {
  const next = inv.map((i) => ({ ...i }));
  for (const req of ingredients) {
    let remaining = req.quantity;
    for (let idx = next.length - 1; idx >= 0 && remaining > 0; idx--) {
      if (next[idx].templateId !== req.templateId) continue;
      if (next[idx].quantity > remaining) {
        next[idx].quantity -= remaining;
        remaining = 0;
      } else {
        remaining -= next[idx].quantity;
        next.splice(idx, 1);
      }
    }
  }
  return next;
}

export function hasIngredients(
  inv: InventoryItem[],
  ingredients: { templateId: string; quantity: number }[]
): boolean {
  return ingredients.every(
    (req) => countTemplateInInventory(inv, req.templateId) >= req.quantity
  );
}

export function getEquippedWeapon(player: PlayerState): WeaponItem | null {
  if (!player.equippedWeaponId) return null;
  const found = player.inventory.find(
    (i): i is WeaponItem =>
      i.id === player.equippedWeaponId && i.category === 'weapon'
  );
  return found ?? null;
}

export function isNearStation(
  world: GameWorldState,
  kind: 'workbench' | 'stove'
): boolean {
  const { x, y } = world.player;
  return world.structures.some(
    (st) => st.kind === kind && Math.max(Math.abs(st.x - x), Math.abs(st.y - y)) <= 2
  );
}

export function hasLineOfSight(
  world: GameWorldState,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): boolean {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
  if (steps === 0) return true;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const rx = Math.floor(x0 + 0.5 + (x1 - x0) * t);
    const ry = Math.floor(y0 + 0.5 + (y1 - y0) * t);
    if (rx === x1 && ry === y1) return true;
    if (isOpaqueTile(world.tiles[ry][rx].kind)) return false;
  }
  return true;
}

export function getTargetInFront(world: GameWorldState): {
  frontX: number;
  frontY: number;
  entityInLine: { entity: Entity; distance: number } | null;
  frontContainer: GameWorldState['containers'][number] | null;
  frontStructure: BaseStructure | null;
  frontTile: GameWorldState['tiles'][number][number] | null;
} {
  const { x, y, dir } = world.player;
  const { dx, dy } = dirDelta(dir);
  const frontX = x + dx;
  const frontY = y + dy;

  const frontTile =
    frontX >= 0 && frontY >= 0 && frontX < world.width && frontY < world.height
      ? world.tiles[frontY][frontX]
      : null;

  const frontContainer =
    world.containers.find((c) => c.x === frontX && c.y === frontY) ?? null;
  const frontStructure =
    world.structures.find((s) => s.x === frontX && s.y === frontY) ?? null;

  let entityInLine: { entity: Entity; distance: number } | null = null;
  for (let dist = 1; dist <= 5; dist++) {
    const tx = x + dx * dist;
    const ty = y + dy * dist;
    if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) break;
    const found = world.entities.find((e) => e.x === tx && e.y === ty);
    if (found) {
      entityInLine = { entity: found, distance: dist };
      break;
    }
    if (isOpaqueTile(world.tiles[ty][tx].kind) || world.tiles[ty][tx].kind === 'barricade') {
      break;
    }
  }

  return {
    frontX,
    frontY,
    entityInLine,
    frontContainer,
    frontStructure,
    frontTile,
  };
}

function awardXp(player: PlayerState, amount: number, logs: LogEntry[], turn: number): LogEntry[] {
  player.xp += amount;
  if (player.xp >= player.xpToNext && !player.pendingLevelUp) {
    player.pendingLevelUp = true;
    return pushLog(
      logs,
      turn,
      `Level Up ready! Open Character Advancement to roll 1d6 + ${player.hpClassBonus} HP.`,
      'good'
    );
  }
  return logs;
}

function cloneWorld(world: GameWorldState): GameWorldState {
  return {
    ...world,
    tiles: world.tiles.map((row) => row.map((t) => ({ ...t }))),
    entities: world.entities.map((e) => ({ ...e, statuses: e.statuses.map((s) => ({ ...s })) })),
    containers: world.containers.map((c) => ({ ...c })),
    structures: world.structures.map((s) => ({
      ...s,
      stash: s.stash ? s.stash.map((i) => ({ ...i })) : undefined,
    })),
    player: {
      ...world.player,
      stats: { ...world.player.stats },
      proficientSkills: [...world.player.proficientSkills],
      inventory: world.player.inventory.map((i) => ({ ...i })),
      statuses: world.player.statuses.map((s) => ({ ...s })),
    },
    logs: [...world.logs],
  };
}

function isTileBlockedForEntity(
  world: GameWorldState,
  x: number,
  y: number,
  ignoreId: string
): boolean {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return true;
  const tile = world.tiles[y][x];
  if (!isWalkableTile(tile.kind)) return true;
  if (world.player.x === x && world.player.y === y) return true;
  if (world.entities.some((e) => e.id !== ignoreId && e.x === x && e.y === y)) return true;
  if (world.containers.some((c) => c.x === x && c.y === y)) return true;
  if (world.structures.some((s) => s.x === x && s.y === y && s.kind === 'barricade')) return true;
  // Detour away from active Signal Beacons (safe outpost perimeter)
  if (
    world.structures.some(
      (s) => s.kind === 'beacon' && Math.hypot(s.x - x, s.y - y) <= 3.2
    )
  ) {
    return true;
  }
  return false;
}

function advanceTurn(world: GameWorldState, hungerCost: number = 1, thirstCost: number = 1.4): GameWorldState {
  world.turn += 1;
  world.player.turnsSurvived += 1;

  // Survival meters (slow atmospheric attrition)
  const endMitigation = world.player.stats.endurance >= 2 ? 0.85 : 1;
  world.player.hunger = Math.max(0, Number((world.player.hunger - hungerCost * endMitigation).toFixed(1)));
  world.player.thirst = Math.max(0, Number((world.player.thirst - thirstCost * endMitigation).toFixed(1)));

  // Starvation / dehydration ticks
  if ((world.player.hunger <= 0 || world.player.thirst <= 0) && world.turn % 4 === 0) {
    world.player.hp = Math.max(0, world.player.hp - 1);
    world.logs = pushLog(
      world.logs,
      world.turn,
      world.player.thirst <= 0
        ? 'Severe dehydration drains 1 HP (Disadvantage on rolls).'
        : 'Starvation drains 1 HP (Disadvantage on rolls).',
      'danger'
    );
  }

  // Player status ticks
  if (world.player.stealthTurns > 0) {
    world.player.stealthTurns -= 1;
    if (world.player.stealthTurns === 0) {
      world.logs = pushLog(world.logs, world.turn, 'Your stealth cover fades.', 'neutral');
    }
  }
  for (const st of world.player.statuses) {
    if (st.kind === 'burning') {
      world.player.hp = Math.max(0, world.player.hp - 1);
      world.logs = pushLog(world.logs, world.turn, 'Thermal burn deals 1 HP.', 'danger');
    }
    st.turns -= 1;
  }
  world.player.statuses = world.player.statuses.filter((s) => s.turns > 0);

  // =========================================================================
  // ENTITY TURN PROCESSING (Visible, Deliberate, Non-Random!)
  // =========================================================================
  const playerAC = computePlayerAC(world.player);
  const px = world.player.x;
  const py = world.player.y;

  const survivingEntities: Entity[] = [];
  for (const ent of world.entities) {
    // Tick entity status effects
    let stunned = false;
    for (const st of ent.statuses) {
      if (st.kind === 'burning') {
        ent.hp -= 2;
        world.logs = pushLog(
          world.logs,
          world.turn,
          `${ent.name} takes 2 Burning damage.`,
          'good'
        );
      }
      if (st.kind === 'shocked' || st.kind === 'prone') {
        stunned = true;
      }
      st.turns -= 1;
    }
    ent.statuses = ent.statuses.filter((s) => s.turns > 0);

    if (ent.hp <= 0) {
      world.player.entitiesNeutralized += 1;
      world.logs = pushLog(
        world.logs,
        world.turn,
        `${ent.name} collapses (+${ent.xpReward} XP).`,
        'good'
      );
      world.logs = awardXp(world.player, ent.xpReward, world.logs, world.turn);
      continue;
    }

    if (stunned) {
      ent.intent = 'stunned';
      survivingEntities.push(ent);
      continue;
    }

    const manhattan = Math.abs(ent.x - px) + Math.abs(ent.y - py);
    const effectiveAlertRange =
      world.player.stealthTurns > 0 ? Math.max(1, Math.floor(ent.alertRange / 2)) : ent.alertRange;
    const seesPlayer =
      manhattan <= effectiveAlertRange && hasLineOfSight(world, ent.x, ent.y, px, py);

    // Check if player is inside a Signal Beacon safe zone
    const playerNearBeacon = world.structures.some(
      (s) => s.kind === 'beacon' && Math.hypot(s.x - px, s.y - py) <= 3.5
    );

    if (seesPlayer && !playerNearBeacon) {
      if (manhattan <= ent.range) {
        // Telegraphed attack if not already wound up (prevents cheap ambush!)
        if (ent.intent !== 'windup' && ent.intent !== 'alerted') {
          ent.intent = 'windup';
          world.logs = pushLog(
            world.logs,
            world.turn,
            `${ent.name} turns toward you and prepares to strike!`,
            'warn'
          );
        } else {
          // Execute Pure D6 enemy attack!
          ent.intent = 'alerted';
          const roll = rollPureD6Check({
            label: `${ent.name} Attack`,
            statModifier: ent.attackMod,
            proficiencyBonus: 0,
            target: playerAC,
            targetLabel: `AC ${playerAC}`,
            mode: world.player.stealthTurns > 0 ? 'disadvantage' : 'normal',
          });

          if (roll.success) {
            const dmg = resolveWeaponDamage({
              tier: ent.damageTier,
              tags: ent.tags,
              statModifier: Math.max(0, ent.attackMod - 1),
              isCrit: roll.isCrit,
              isDoubles: roll.isDoubles,
            });
            roll.damageRoll = {
              dice: dmg.dice,
              kept: dmg.kept,
              tierMod: dmg.tierMod,
              statMod: dmg.statMod,
              bonusDie: dmg.bonusDie,
              total: dmg.total,
            };
            roll.doublesEffect = dmg.doublesEffect;
            world.player.hp = Math.max(0, world.player.hp - dmg.total);
            sound.playDamage();

            let extra = '';
            if (roll.isDoubles && ent.tags.includes('Elemental')) {
              world.player.statuses.push({ kind: 'shocked', turns: 2 });
              extra = ' (Doubles: Shocked — Disadvantage for 2 turns!)';
            } else if (roll.isDoubles && ent.tags.includes('Brutal')) {
              world.player.statuses.push({ kind: 'prone', turns: 1 });
              extra = ' (Doubles: Staggered!)';
            }
            world.logs = pushLog(
              world.logs,
              world.turn,
              `${ent.name} hits (${roll.total} vs AC ${playerAC}) for ${dmg.total} dmg${roll.isCrit ? ' [CRIT]' : ''}${extra}.`,
              'danger'
            );
          } else {
            world.logs = pushLog(
              world.logs,
              world.turn,
              `${ent.name} misses you (${roll.total} vs AC ${playerAC}).`,
              'neutral'
            );
          }
          world.lastRoll = roll;
        }
      } else {
        // Deliberately step 1 tile closer toward player
        ent.intent = 'alerted';
        const candidates: [number, number][] = [];
        if (px > ent.x) candidates.push([ent.x + 1, ent.y]);
        if (px < ent.x) candidates.push([ent.x - 1, ent.y]);
        if (py > ent.y) candidates.push([ent.x, ent.y + 1]);
        if (py < ent.y) candidates.push([ent.x, ent.y - 1]);

        let moved = false;
        for (const [nx, ny] of candidates) {
          // Check if blocked by a player barricade — strike barricade!
          const barricade = world.structures.find(
            (s) => s.kind === 'barricade' && s.x === nx && s.y === ny
          );
          if (barricade) {
            barricade.hp -= 3;
            world.logs = pushLog(
              world.logs,
              world.turn,
              `${ent.name} slams into your Barricade (${Math.max(0, barricade.hp)}/${barricade.maxHp} HP).`,
              'warn'
            );
            if (barricade.hp <= 0) {
              world.structures = world.structures.filter((s) => s.id !== barricade.id);
              world.tiles[ny][nx].kind = 'floor';
              world.logs = pushLog(
                world.logs,
                world.turn,
                'Your hallway Barricade splintered apart!',
                'danger'
              );
            }
            moved = true;
            break;
          }

          if (!isTileBlockedForEntity(world, nx, ny, ent.id)) {
            ent.x = nx;
            ent.y = ny;
            ent.lastMovedTurn = world.turn;
            moved = true;
            break;
          }
        }
        if (!moved) {
          ent.intent = 'alerted';
        }
      }
    } else {
      // Calm slow patrol (moves every 2 turns so exploration feels atmospheric & readable)
      ent.intent = 'patrolling';
      if (world.turn % 2 === 0) {
        const dirs: [number, number][] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        const valid = dirs
          .map(([dx, dy]) => [ent.x + dx, ent.y + dy] as [number, number])
          .filter(
            ([nx, ny]) =>
              Math.abs(nx - ent.homeX) + Math.abs(ny - ent.homeY) <= ent.patrolRadius &&
              !isTileBlockedForEntity(world, nx, ny, ent.id)
          );
        if (valid.length > 0) {
          const [nx, ny] = valid[Math.floor(Math.random() * valid.length)];
          ent.x = nx;
          ent.y = ny;
          ent.lastMovedTurn = world.turn;
        }
      }
    }

    survivingEntities.push(ent);
  }
  world.entities = survivingEntities;

  // Update line-of-sight & exploration XP
  const newlyMapped = updateVisibility(world.tiles, world.player.x, world.player.y, 8);
  if (newlyMapped > 0) {
    world.player.tilesExploredCount += newlyMapped;
    world.logs = awardXp(world.player, newlyMapped, world.logs, world.turn);
  }

  // Check defeat
  if (world.player.hp <= 0) {
    world.screen = 'GAME_OVER';
    world.deathReason =
      world.player.thirst <= 0
        ? 'Succumbed to dehydration inside the complex.'
        : world.player.hunger <= 0
          ? 'Succumbed to starvation inside the complex.'
          : 'Neutralized by an anomaly during exploration.';
  }

  return world;
}

// =========================================================================
// PUBLIC PLAYER ACTIONS
// =========================================================================

export function turnPlayer(world: GameWorldState, delta: -1 | 1): GameWorldState {
  if (world.screen !== 'PLAYING') return world;
  const next = cloneWorld(world);
  next.player.dir = (((next.player.dir + delta) % 4) + 4) % 4 as Direction;
  sound.playTurn();
  return next;
}

export function movePlayer(
  world: GameWorldState,
  relativeDir: 'forward' | 'backward' | 'left' | 'right'
): { world: GameWorldState; moved: boolean } {
  if (world.screen !== 'PLAYING') return { world, moved: false };
  const next = cloneWorld(world);
  let moveDir = next.player.dir;
  if (relativeDir === 'backward') moveDir = ((moveDir + 2) % 4) as Direction;
  if (relativeDir === 'left') moveDir = ((moveDir + 3) % 4) as Direction;
  if (relativeDir === 'right') moveDir = ((moveDir + 1) % 4) as Direction;

  const { dx, dy } = dirDelta(moveDir);
  const nx = next.player.x + dx;
  const ny = next.player.y + dy;

  if (nx < 0 || ny < 0 || nx >= next.width || ny >= next.height) {
    return { world: next, moved: false };
  }

  const targetTile = next.tiles[ny][nx];

  // Auto-open closed door on bump!
  if (targetTile.kind === 'door_closed') {
    targetTile.kind = 'door_open';
    sound.playDoor();
    next.logs = pushLog(next.logs, next.turn, 'Opened doorway.', 'neutral');
    updateVisibility(next.tiles, next.player.x, next.player.y, 8);
    return { world: advanceTurn(next, 0.3, 0.4), moved: false };
  }

  // Blocked by entity? Inform player clearly.
  const blockingEnt = next.entities.find((e) => e.x === nx && e.y === ny);
  if (blockingEnt) {
    next.logs = pushLog(
      next.logs,
      next.turn,
      `${blockingEnt.name} blocks the path ahead. Press Attack [Space] to engage.`,
      'warn'
    );
    return { world: next, moved: false };
  }

  // Blocked by container / spring / non-walkable wall?
  if (
    !isWalkableTile(targetTile.kind) ||
    next.containers.some((c) => c.x === nx && c.y === ny) ||
    next.structures.some((s) => s.x === nx && s.y === ny && s.kind === 'barricade')
  ) {
    return { world: next, moved: false };
  }

  next.player.x = nx;
  next.player.y = ny;
  sound.playStep(targetTile.biome, targetTile.kind === 'water_shallow');

  // Announce entering new biome!
  const prevBiome = world.tiles[world.player.y][world.player.x].biome;
  if (prevBiome !== targetTile.biome) {
    const names: Record<string, string> = {
      hallways: 'Level 0 — Yellow Hallways',
      bathhouse: 'The Greco-Roman Bathhouse (Poolrooms)',
      apartments: 'Modern Liminal Apartments',
      dreamcore: 'Dreamcore Field (The False Sky)',
    };
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Crossed threshold into ${names[targetTile.biome]}.`,
      'discovery'
    );
  }

  return { world: advanceTurn(next, 0.7, 1.0), moved: true };
}

export function performAttack(world: GameWorldState): {
  world: GameWorldState;
  attacked: boolean;
} {
  if (world.screen !== 'PLAYING') return { world, attacked: false };
  const next = cloneWorld(world);
  const weapon = getEquippedWeapon(next.player);
  const range = getWeaponRange(weapon);

  // Handle Ammo / Reload weapons first
  if (
    weapon &&
    (weapon.tags.includes('Reload') || weapon.tags.includes('Ammo')) &&
    (!weapon.loaded || (weapon.ammoCurrent !== undefined && weapon.ammoCurrent <= 0))
  ) {
    weapon.loaded = true;
    weapon.ammoCurrent = weapon.ammoMax ?? 1;
    sound.playBuild();
    next.logs = pushLog(next.logs, next.turn, `Reloaded ${weapon.name}.`, 'neutral');
    return { world: advanceTurn(next, 0.5, 0.6), attacked: false };
  }

  const targetInfo = getTargetInFront(next);
  if (!targetInfo.entityInLine || targetInfo.entityInLine.distance > range) {
    next.logs = pushLog(
      next.logs,
      next.turn,
      targetInfo.entityInLine
        ? `${targetInfo.entityInLine.entity.name} is ${targetInfo.entityInLine.distance} tiles away (weapon range: ${range}).`
        : 'No target in line of sight ahead.',
      'neutral'
    );
    return { world: next, attacked: false };
  }

  const { entity, distance } = targetInfo.entityInLine;
  const statKey = getAttackStatForWeapon(weapon);
  const isProficient = next.player.proficientSkills.includes('combat');
  const prof = isProficient ? getProficiencyBonus(next.player.level) : 0;

  // Pure D6 Ranged penalty in melee + Stealth ambush Advantage!
  const isRanged =
    weapon?.tags.includes('Ranged: Close') || weapon?.tags.includes('Ranged: Far');
  const rangedInMeleeDisadv = Boolean(isRanged && distance === 1);
  const stealthAmbushAdv = next.player.stealthTurns > 0;
  const mode = getPlayerRollMode(next.player, stealthAmbushAdv, rangedInMeleeDisadv);

  const piercing = weapon ? getWeaponPiercing(weapon.tags) : 0;
  const effectiveAC = Math.max(5, entity.ac - piercing);

  sound.playDice();

  const roll = rollPureD6Check({
    label: `${weapon ? weapon.name : 'Unarmed Strike'} vs ${entity.name}`,
    statModifier: next.player.stats[statKey],
    proficiencyBonus: prof,
    target: effectiveAC,
    targetLabel: piercing > 0 ? `AC ${effectiveAC} (Piercing ${piercing})` : `AC ${effectiveAC}`,
    mode,
  });

  // Consume stealth on ambush
  if (next.player.stealthTurns > 0) {
    next.player.stealthTurns = 0;
  }

  // Handle Reload / Ammo tag rules from Pure D6 reference sheet
  if (weapon) {
    if (weapon.tags.includes('Reload')) {
      weapon.loaded = false;
      weapon.ammoCurrent = 0;
    } else if (weapon.tags.includes('Ammo')) {
      if (roll.isFumble || roll.isDoubles) {
        weapon.ammoCurrent = 0;
        weapon.loaded = false;
      } else if (weapon.ammoCurrent !== undefined) {
        weapon.ammoCurrent = Math.max(0, weapon.ammoCurrent - 1);
      }
    }
  }

  if (roll.success) {
    const dmg = resolveWeaponDamage({
      tier: weapon ? weapon.tier : 'Light',
      tags: weapon ? weapon.tags : [],
      statModifier: next.player.stats[statKey],
      twoHandedGrip: weapon?.twoHandedGrip,
      isCrit: roll.isCrit,
      isDoubles: roll.isDoubles,
    });

    roll.damageRoll = {
      dice: dmg.dice,
      kept: dmg.kept,
      tierMod: dmg.tierMod,
      statMod: dmg.statMod,
      bonusDie: dmg.bonusDie,
      total: dmg.total,
    };
    roll.doublesEffect = dmg.doublesEffect;

    entity.hp -= dmg.total;
    entity.intent = 'alerted';
    sound.playHit(roll.isCrit);

    // Apply Doubles status procs
    if (roll.isDoubles && weapon) {
      if (weapon.tags.includes('Brutal')) {
        entity.statuses.push({ kind: 'prone', turns: 1 });
      }
      if (weapon.tags.includes('Elemental')) {
        entity.statuses.push({ kind: 'burning', turns: 2 });
        entity.statuses.push({ kind: 'shocked', turns: 1 });
      }
    }

    next.logs = pushLog(
      next.logs,
      next.turn,
      `Hit ${entity.name} for ${dmg.total} dmg (${roll.total} vs AC ${effectiveAC})${roll.isCrit ? ' — BOXCARS CRIT!' : ''}${roll.doublesEffect ? ` [${roll.doublesEffect}]` : ''}.`,
      'good'
    );

    // Check enemy defeat + drop loot directly into backpack or log
    if (entity.hp <= 0) {
      next.entities = next.entities.filter((e) => e.id !== entity.id);
      next.player.entitiesNeutralized += 1;
      const dropTpl = entity.lootTable[Math.floor(Math.random() * entity.lootTable.length)];
      const dropItem = createItemInstance(dropTpl, 1);
      const res = addItemToInventory(
        next.player.inventory,
        dropItem,
        next.player.maxInventorySlots
      );
      next.player.inventory = res.inventory;
      next.logs = pushLog(
        next.logs,
        next.turn,
        `${entity.name} neutralized! (+${entity.xpReward} XP${res.added ? `, recovered ${dropItem.name}` : ', pack full'}).`,
        'discovery'
      );
      next.logs = awardXp(next.player, entity.xpReward, next.logs, next.turn);
    }
  } else {
    sound.playMiss();
    next.logs = pushLog(
      next.logs,
      next.turn,
      `${roll.isFumble ? 'SNAKE EYES FUMBLE! ' : ''}Missed ${entity.name} (${roll.total} vs AC ${effectiveAC}).`,
      'warn'
    );
  }

  next.lastRoll = roll;
  return { world: advanceTurn(next, 0.9, 1.1), attacked: true };
}

export function performInteract(world: GameWorldState): {
  world: GameWorldState;
  openModal?: 'craft' | 'locker';
  activeLockerId?: string;
} {
  if (world.screen !== 'PLAYING') return { world };
  const next = cloneWorld(world);
  const info = getTargetInFront(next);

  // 1. Threshold Exit Gate
  if (info.frontTile?.kind === 'threshold_gate') {
    const hasKey = countTemplateInInventory(next.player.inventory, 'threshold_key') > 0;
    if (hasKey || next.exitUnlocked) {
      next.exitUnlocked = true;
      next.screen = 'VICTORY';
      sound.playVictory();
      next.logs = pushLog(
        next.logs,
        next.turn,
        'The Threshold Resonance Key harmonizes with the gate. Daylight breaks through — you step back into baseline reality!',
        'discovery'
      );
      return { world: next };
    }
    const fuses = countTemplateInInventory(next.player.inventory, 'quartz_fuse');
    next.logs = pushLog(
      next.logs,
      next.turn,
      `The Async Threshold Gate is sealed. Craft a Threshold Resonance Key (need 2 Resonance Fuses, 2 Copper Wire, 1 9V Cell — you have ${fuses} Fuses).`,
      'warn'
    );
    return { world: next };
  }

  // 2. Closed or Open Door
  if (info.frontTile?.kind === 'door_closed') {
    info.frontTile.kind = 'door_open';
    sound.playDoor();
    next.logs = pushLog(next.logs, next.turn, 'Opened door.', 'neutral');
    updateVisibility(next.tiles, next.player.x, next.player.y, 8);
    return { world: advanceTurn(next, 0.2, 0.3) };
  }
  if (info.frontTile?.kind === 'door_open') {
    // Allow closing door behind you to keep patrolling entities out!
    const occupied = next.entities.some(
      (e) => e.x === info.frontX && e.y === info.frontY
    );
    if (!occupied) {
      info.frontTile.kind = 'door_closed';
      sound.playDoor();
      next.logs = pushLog(next.logs, next.turn, 'Closed door securely.', 'neutral');
      updateVisibility(next.tiles, next.player.x, next.player.y, 8);
      return { world: advanceTurn(next, 0.2, 0.3) };
    }
  }

  // 3. Water Spring (Bathhouse / Dreamcore Pond)
  if (info.frontTile?.kind === 'water_spring') {
    next.player.thirst = 100;
    sound.playWater();
    // Purify any murky water in pack, or add a Purified Canteen
    const murkyCount = countTemplateInInventory(next.player.inventory, 'murky_water');
    if (murkyCount > 0) {
      next.player.inventory = consumeIngredients(next.player.inventory, [
        { templateId: 'murky_water', quantity: murkyCount },
      ]);
      const purified = createItemInstance('purified_water', murkyCount);
      next.player.inventory = addItemToInventory(
        next.player.inventory,
        purified,
        next.player.maxInventorySlots
      ).inventory;
      next.logs = pushLog(
        next.logs,
        next.turn,
        `Drank from the clear marble spring (Thirst 100%) and refilled ${murkyCount} clean canteen(s).`,
        'good'
      );
    } else {
      const refill = createItemInstance('purified_water', 1);
      const res = addItemToInventory(
        next.player.inventory,
        refill,
        next.player.maxInventorySlots
      );
      next.player.inventory = res.inventory;
      next.logs = pushLog(
        next.logs,
        next.turn,
        `Drank fresh spring water (Thirst 100%)${res.added ? ' and filled a Purified Canteen' : ''}.`,
        'good'
      );
    }
    return { world: advanceTurn(next, 0.3, 0) };
  }

  // 4. Scavenge Container
  if (info.frontContainer) {
    const cnt = info.frontContainer;
    if (cnt.searched) {
      next.logs = pushLog(next.logs, next.turn, `${cnt.name} has already been thoroughly searched.`, 'neutral');
      return { world: next };
    }

    sound.playDice();
    const roll = resolvePlayerSkillCheck(
      next.player,
      `Scavenge ${cnt.name}`,
      'perception',
      'scavenging',
      cnt.dc
    );
    cnt.searched = true;
    next.lastRoll = roll;

    const lootPoolByBiome: Record<string, string[]> = {
      hallways: ['scrap_metal', 'lumber_plank', 'tape_roll', 'copper_wire', 'almond_water', 'murky_water'],
      bathhouse: ['almond_water', 'purified_water', 'cloth_rag', 'bandage', 'scrap_metal'],
      apartments: ['canned_peaches', 'stale_crackers', 'purified_water', 'cloth_rag', 'lumber_plank', 'battery_cell'],
      dreamcore: ['mre_ration', 'almond_water', 'battery_cell', 'copper_wire', 'bandage'],
    };

    const foundNames: string[] = [];
    const itemsToGrant: string[] = [];

    if (roll.success) {
      if (cnt.guaranteedItems) itemsToGrant.push(...cnt.guaranteedItems);
      if (roll.isCrit || roll.isDoubles) {
        const bonusPool = lootPoolByBiome[cnt.biome];
        itemsToGrant.push(bonusPool[Math.floor(Math.random() * bonusPool.length)]);
      }
      sound.playScavenge();
    } else {
      // Partial salvage so scavenging stays rewarding even on a tough roll
      if (cnt.guaranteedItems && cnt.guaranteedItems.length > 0) {
        itemsToGrant.push(cnt.guaranteedItems[0]);
      } else {
        const pool = lootPoolByBiome[cnt.biome];
        itemsToGrant.push(pool[Math.floor(Math.random() * pool.length)]);
      }
    }

    for (const tplId of itemsToGrant) {
      const item = createItemInstance(tplId, 1);
      const res = addItemToInventory(
        next.player.inventory,
        item,
        next.player.maxInventorySlots
      );
      next.player.inventory = res.inventory;
      foundNames.push(res.added ? item.name : `${item.name} (pack full)`);
    }

    const xpGain = roll.success ? 15 : 5;
    next.logs = pushLog(
      next.logs,
      next.turn,
      `${roll.success ? 'Scavenged' : 'Rummaged'} ${cnt.name} (${roll.total} vs DC ${cnt.dc}): found ${foundNames.join(', ')}.`,
      roll.success ? 'discovery' : 'neutral'
    );
    next.logs = awardXp(next.player, xpGain, next.logs, next.turn);
    return { world: advanceTurn(next, 0.8, 0.9) };
  }

  // 5. Player-built Base Structures (front or standing on)
  const structure =
    info.frontStructure ??
    next.structures.find(
      (s) => s.x === next.player.x && s.y === next.player.y
    );

  if (structure) {
    if (structure.kind === 'cot') {
      // Safe Sleep recovery!
      const nearbyDanger = next.entities.some(
        (e) =>
          e.intent === 'alerted' &&
          Math.hypot(e.x - next.player.x, e.y - next.player.y) <= 4
      );
      if (nearbyDanger) {
        next.logs = pushLog(
          next.logs,
          next.turn,
          'Cannot sleep safely while an alerted entity is close by!',
          'warn'
        );
        return { world: next };
      }
      const healRoll = rollD6() + Math.max(0, next.player.stats.endurance) + 2;
      next.player.hp = Math.min(next.player.maxHp, next.player.hp + healRoll);
      next.player.statuses = next.player.statuses.filter(
        (s) => s.kind !== 'burning' && s.kind !== 'shocked'
      );
      next.player.statuses.push({ kind: 'well_rested', turns: 8 });
      sound.playWater();
      next.logs = pushLog(
        next.logs,
        next.turn,
        `Slept at your Field Camp Cot. Recovered ${healRoll} HP and gained Well-Rested (Advantage for 8 turns).`,
        'good'
      );
      return { world: advanceTurn(next, 5, 6) };
    }

    if (structure.kind === 'stove') {
      const murky = countTemplateInInventory(next.player.inventory, 'murky_water');
      if (murky > 0) {
        next.player.inventory = consumeIngredients(next.player.inventory, [
          { templateId: 'murky_water', quantity: murky },
        ]);
        next.player.inventory = addItemToInventory(
          next.player.inventory,
          createItemInstance('purified_water', murky),
          next.player.maxInventorySlots
        ).inventory;
        sound.playWater();
        next.logs = pushLog(
          next.logs,
          next.turn,
          `Boiled ${murky} Stagnant Bottle(s) into Purified Canteens on your Camp Stove.`,
          'good'
        );
      }
      return { world: next, openModal: 'craft' };
    }

    if (structure.kind === 'workbench') {
      return { world: next, openModal: 'craft' };
    }

    if (structure.kind === 'locker') {
      return { world: next, openModal: 'locker', activeLockerId: structure.id };
    }

    if (structure.kind === 'beacon') {
      const dist = Math.round(
        Math.hypot(next.exitPos.x - next.player.x, next.exitPos.y - next.player.y)
      );
      const ns = next.exitPos.y > next.player.y ? 'South' : next.exitPos.y < next.player.y ? 'North' : '';
      const ew = next.exitPos.x > next.player.x ? 'East' : next.exitPos.x < next.player.x ? 'West' : '';
      next.logs = pushLog(
        next.logs,
        next.turn,
        `Signal Beacon ping: Async Exit Gate detected ${dist} tiles ${ns}${ew ? `-${ew}` : ''} (Dreamcore Field).`,
        'discovery'
      );
      return { world: next };
    }
  }

  next.logs = pushLog(next.logs, next.turn, 'Nothing directly interactable ahead.', 'neutral');
  return { world: next };
}

export function performStealth(world: GameWorldState): GameWorldState {
  if (world.screen !== 'PLAYING') return world;
  const next = cloneWorld(world);
  sound.playDice();
  const roll = resolvePlayerSkillCheck(
    next.player,
    'Move Quietly (Stealth)',
    'agility',
    'stealth',
    8
  );
  next.lastRoll = roll;

  if (roll.success) {
    next.player.stealthTurns = roll.isCrit || roll.isDoubles ? 6 : 4;
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Stealth check passed (${roll.total} vs DC 8). Low profile for ${next.player.stealthTurns} turns (Advantage on next strike, reduced detection).`,
      'good'
    );
  } else {
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Stealth check failed (${roll.total} vs DC 8). Footsteps echo down the corridor.`,
      'warn'
    );
  }
  return advanceTurn(next, 0.5, 0.6);
}

export function performSurvey(world: GameWorldState): GameWorldState {
  if (world.screen !== 'PLAYING') return world;
  const next = cloneWorld(world);
  sound.playDice();
  const roll = resolvePlayerSkillCheck(
    next.player,
    'Survey & Cartography',
    'perception',
    'cartography',
    8
  );
  next.lastRoll = roll;

  const radius = roll.success ? (roll.isCrit ? 12 : 9) : 5;
  const mapped = revealRadiusOnMap(next.tiles, next.player.x, next.player.y, radius);
  next.player.tilesExploredCount += mapped;

  const dist = Math.round(
    Math.hypot(next.exitPos.x - next.player.x, next.exitPos.y - next.player.y)
  );
  const ns = next.exitPos.y > next.player.y ? 'South' : next.exitPos.y < next.player.y ? 'North' : '';
  const ew = next.exitPos.x > next.player.x ? 'East' : next.exitPos.x < next.player.x ? 'West' : '';

  next.logs = pushLog(
    next.logs,
    next.turn,
    roll.success
      ? `Cartography check passed (${roll.total} vs DC 8): Mapped ${mapped} tiles. Exit resonance reads ${dist} tiles ${ns}${ew ? `-${ew}` : ''}.`
      : `Cartography check partial (${roll.total} vs DC 8): Mapped ${mapped} nearby tiles.`,
    roll.success ? 'discovery' : 'neutral'
  );
  if (mapped > 0) {
    next.logs = awardXp(next.player, Math.min(20, mapped), next.logs, next.turn);
  }
  return advanceTurn(next, 0.6, 0.7);
}

export function performWait(world: GameWorldState): GameWorldState {
  if (world.screen !== 'PLAYING') return world;
  const next = cloneWorld(world);
  next.logs = pushLog(next.logs, next.turn, 'Held position and listened to the ambient hum.', 'neutral');
  return advanceTurn(next, 0.4, 0.5);
}

export function useInventoryItem(world: GameWorldState, itemId: string): GameWorldState {
  if (world.screen !== 'PLAYING') return world;
  const next = cloneWorld(world);
  const item = next.player.inventory.find((i) => i.id === itemId);
  if (!item) return world;

  if (item.category === 'weapon') {
    next.player.equippedWeaponId =
      next.player.equippedWeaponId === item.id ? null : item.id;
    next.logs = pushLog(
      next.logs,
      next.turn,
      next.player.equippedWeaponId ? `Equipped ${item.name}.` : `Unequipped ${item.name}.`,
      'neutral'
    );
    return next;
  }

  if (item.category === 'armor') {
    next.player.equippedArmorId =
      next.player.equippedArmorId === item.id ? null : item.id;
    next.logs = pushLog(
      next.logs,
      next.turn,
      next.player.equippedArmorId
        ? `Equipped ${item.name} (AC ${computePlayerAC(next.player)}).`
        : `Removed ${item.name}.`,
      'neutral'
    );
    return next;
  }

  if (item.category === 'shield') {
    // Unequip two-handed grip if equipping shield
    const eqWep = getEquippedWeapon(next.player);
    if (eqWep?.tags.includes('Two-Handed')) {
      next.logs = pushLog(
        next.logs,
        next.turn,
        `Cannot equip ${item.name} while wielding a [Two-Handed] weapon.`,
        'warn'
      );
      return next;
    }
    if (eqWep?.twoHandedGrip) eqWep.twoHandedGrip = false;

    next.player.equippedShieldId =
      next.player.equippedShieldId === item.id ? null : item.id;
    next.logs = pushLog(
      next.logs,
      next.turn,
      next.player.equippedShieldId
        ? `Equipped ${item.name} (AC ${computePlayerAC(next.player)}).`
        : `Stowed ${item.name}.`,
      'neutral'
    );
    return next;
  }

  if (item.category === 'consumable') {
    const c = item as ConsumableItem;
    if (c.hungerRestore) {
      next.player.hunger = Math.max(0, Math.min(100, next.player.hunger + c.hungerRestore));
    }
    if (c.thirstRestore) {
      next.player.thirst = Math.max(0, Math.min(100, next.player.thirst + c.thirstRestore));
    }
    if (c.hpRestore) {
      const bonus =
        c.templateId === 'bandage' && next.player.proficientSkills.includes('first_aid')
          ? getProficiencyBonus(next.player.level)
          : 0;
      next.player.hp = Math.min(next.player.maxHp, next.player.hp + c.hpRestore + bonus);
    }
    if (c.curesStatus) {
      next.player.statuses = next.player.statuses.filter(
        (s) => s.kind !== 'burning' && s.kind !== 'shocked'
      );
    }

    let note = `Used ${c.name}.`;
    if (c.isDirtyWater) {
      const roll = resolvePlayerSkillCheck(
        next.player,
        'Resist Stagnant Water',
        'endurance',
        'first_aid',
        8
      );
      next.lastRoll = roll;
      if (!roll.success) {
        next.player.hp = Math.max(1, next.player.hp - 2);
        note = `Drank ${c.name} — stomach turns (-2 HP). Purify murky water via Craft or Camp Stove!`;
      }
    }

    sound.playWater();
    c.quantity -= 1;
    if (c.quantity <= 0) {
      next.player.inventory = next.player.inventory.filter((i) => i.id !== c.id);
    }
    next.logs = pushLog(next.logs, next.turn, note, c.isDirtyWater ? 'warn' : 'good');
    return advanceTurn(next, 0.2, 0.2);
  }

  return next;
}

export function toggleVersatileGrip(world: GameWorldState): GameWorldState {
  const next = cloneWorld(world);
  const wep = getEquippedWeapon(next.player);
  if (!wep || !wep.tags.includes('Versatile')) return world;
  if (!wep.twoHandedGrip && next.player.equippedShieldId) {
    next.player.equippedShieldId = null;
  }
  wep.twoHandedGrip = !wep.twoHandedGrip;
  next.logs = pushLog(
    next.logs,
    next.turn,
    wep.twoHandedGrip
      ? `Switched ${wep.name} to Two-Handed grip (+1 damage).`
      : `Switched ${wep.name} to One-Handed grip.`,
    'neutral'
  );
  return next;
}

export function craftRecipe(world: GameWorldState, recipeId: string): GameWorldState {
  if (world.screen !== 'PLAYING') return world;
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return world;

  const next = cloneWorld(world);
  if (recipe.requiresStation && !isNearStation(next, recipe.requiresStation)) {
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Requires a built ${recipe.requiresStation === 'workbench' ? 'Field Workbench' : 'Camp Stove'} within 2 tiles.`,
      'warn'
    );
    return next;
  }

  if (!hasIngredients(next.player.inventory, recipe.ingredients)) {
    next.logs = pushLog(next.logs, next.turn, 'Missing required materials.', 'warn');
    return next;
  }

  sound.playDice();
  const roll = resolvePlayerSkillCheck(
    next.player,
    `Fabricate ${recipe.name}`,
    'craft',
    'fabrication',
    recipe.craftDc
  );
  next.lastRoll = roll;

  if (roll.success) {
    next.player.inventory = consumeIngredients(next.player.inventory, recipe.ingredients);
    const qty =
      (roll.isCrit || roll.isDoubles) &&
      ITEM_TEMPLATES[recipe.outputTemplateId]?.stackable
        ? recipe.outputQuantity + 1
        : recipe.outputQuantity;
    const created = createItemInstance(recipe.outputTemplateId, qty);
    const res = addItemToInventory(
      next.player.inventory,
      created,
      next.player.maxInventorySlots
    );
    next.player.inventory = res.inventory;
    sound.playBuild();
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Crafted ${qty > 1 ? `${qty}x ` : ''}${recipe.name} (${roll.total} vs DC ${recipe.craftDc})${qty > recipe.outputQuantity ? ' — Doubles Bonus!' : ''}.`,
      'good'
    );
    next.logs = awardXp(next.player, 18, next.logs, next.turn);
  } else {
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Fabrication stalled (${roll.total} vs DC ${recipe.craftDc}). Materials preserved — try again.`,
      'warn'
    );
  }

  return advanceTurn(next, 0.9, 1.0);
}

export function buildStructure(
  world: GameWorldState,
  kind: BaseStructureKind
): GameWorldState {
  if (world.screen !== 'PLAYING') return world;
  const blueprint = BUILD_BLUEPRINTS.find((b) => b.kind === kind);
  if (!blueprint) return world;

  const next = cloneWorld(world);
  if (!hasIngredients(next.player.inventory, blueprint.ingredients)) {
    next.logs = pushLog(next.logs, next.turn, 'Insufficient building materials.', 'warn');
    return next;
  }

  const { dx, dy } = dirDelta(next.player.dir);
  const tx = next.player.x + dx;
  const ty = next.player.y + dy;

  if (
    tx <= 0 ||
    ty <= 0 ||
    tx >= next.width - 1 ||
    ty >= next.height - 1 ||
    !isWalkableTile(next.tiles[ty][tx].kind) ||
    next.tiles[ty][tx].kind === 'door_open' ||
    next.entities.some((e) => e.x === tx && e.y === ty) ||
    next.containers.some((c) => c.x === tx && c.y === ty) ||
    next.structures.some((s) => s.x === tx && s.y === ty)
  ) {
    next.logs = pushLog(
      next.logs,
      next.turn,
      'Cannot build there. Face an unobstructed open floor tile ahead.',
      'warn'
    );
    return next;
  }

  next.player.inventory = consumeIngredients(next.player.inventory, blueprint.ingredients);
  const st: BaseStructure = {
    id: `struct-${kind}-${Date.now()}`,
    kind,
    name: blueprint.name,
    x: tx,
    y: ty,
    hp: blueprint.maxHp,
    maxHp: blueprint.maxHp,
    stash: kind === 'locker' ? [] : undefined,
  };
  next.structures.push(st);
  if (kind === 'barricade') {
    next.tiles[ty][tx].kind = 'barricade';
  }
  if (kind === 'beacon') {
    const mapped = revealRadiusOnMap(next.tiles, tx, ty, 10);
    next.player.tilesExploredCount += mapped;
  }

  next.player.structuresBuilt += 1;
  sound.playBuild();
  next.logs = pushLog(
    next.logs,
    next.turn,
    `Built ${blueprint.name} ahead.${kind === 'beacon' ? ' Wide sector mapped & safe perimeter active!' : ''}`,
    'discovery'
  );
  next.logs = awardXp(next.player, 25, next.logs, next.turn);
  return advanceTurn(next, 1.2, 1.2);
}

export function transferLockerItem(
  world: GameWorldState,
  lockerId: string,
  itemId: string,
  direction: 'to_locker' | 'to_player'
): GameWorldState {
  const next = cloneWorld(world);
  const locker = next.structures.find((s) => s.id === lockerId);
  if (!locker || !locker.stash) return world;

  if (direction === 'to_locker') {
    const idx = next.player.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return world;
    const item = next.player.inventory[idx];
    // Unequip if equipped
    if (next.player.equippedWeaponId === item.id) next.player.equippedWeaponId = null;
    if (next.player.equippedArmorId === item.id) next.player.equippedArmorId = null;
    if (next.player.equippedShieldId === item.id) next.player.equippedShieldId = null;
    next.player.inventory.splice(idx, 1);
    const res = addItemToInventory(locker.stash, item, 24);
    locker.stash = res.inventory;
  } else {
    const idx = locker.stash.findIndex((i) => i.id === itemId);
    if (idx === -1) return world;
    const item = locker.stash[idx];
    const res = addItemToInventory(
      next.player.inventory,
      item,
      next.player.maxInventorySlots
    );
    if (!res.added) return world;
    locker.stash.splice(idx, 1);
    next.player.inventory = res.inventory;
  }
  return next;
}

export function applyLevelUp(
  world: GameWorldState,
  choice: { type: 'stat'; stat: StatKey } | { type: 'skill'; skill: SkillKey }
): { world: GameWorldState; hpRolled: number; hpGained: number } {
  const next = cloneWorld(world);
  const hpRolled = rollD6();
  const hpGained = hpRolled + next.player.hpClassBonus;

  next.player.level += 1;
  next.player.xp -= next.player.xpToNext;
  next.player.xpToNext = 100 + (next.player.level - 1) * 60;
  next.player.pendingLevelUp = next.player.xp >= next.player.xpToNext;
  next.player.maxHp += hpGained;
  next.player.hp = Math.min(next.player.maxHp, next.player.hp + hpGained);

  if (choice.type === 'stat') {
    next.player.stats[choice.stat] = Math.min(3, next.player.stats[choice.stat] + 1);
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Advanced to Level ${next.player.level}! Rolled ${hpRolled} + ${next.player.hpClassBonus} = +${hpGained} Max HP, +1 ${choice.stat}.`,
      'discovery'
    );
  } else {
    if (!next.player.proficientSkills.includes(choice.skill)) {
      next.player.proficientSkills.push(choice.skill);
    }
    next.logs = pushLog(
      next.logs,
      next.turn,
      `Advanced to Level ${next.player.level}! Rolled ${hpRolled} + ${next.player.hpClassBonus} = +${hpGained} Max HP, gained proficiency in ${choice.skill}.`,
      'discovery'
    );
  }

  sound.playVictory();
  return { world: next, hpRolled, hpGained };
}

export function saveGameToStorage(world: GameWorldState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(world));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadGameFromStorage(): GameWorldState | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameWorldState;
    if (!parsed || !parsed.tiles || !parsed.player) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
