import { BiomeId, GameWorldState, TileData } from '../types/game';
import { getTextureAtlas } from './textures';

export const RENDER_W = 320;
export const RENDER_H = 204;

export interface CameraPose {
  x: number; // world float x (tile center = x + 0.5)
  y: number;
  angle: number; // radians: 0=North(-y), PI/2=East(+x), PI=South(+y), 3PI/2=West(-x)
}

export function dirToAngle(dir: number): number {
  switch (dir) {
    case 0:
      return -Math.PI / 2; // North (-y)
    case 1:
      return 0; // East (+x)
    case 2:
      return Math.PI / 2; // South (+y)
    case 3:
      return Math.PI; // West (-x)
    default:
      return 0;
  }
}

interface BiomeAtmosphere {
  ceilTop: [number, number, number];
  ceilHoriz: [number, number, number];
  floorHoriz: [number, number, number];
  floorNear: [number, number, number];
  fog: [number, number, number];
  fogDensity: number;
}

const BIOME_ATMOS: Record<BiomeId, BiomeAtmosphere> = {
  hallways: {
    ceilTop: [148, 138, 92],
    ceilHoriz: [82, 74, 44],
    floorHoriz: [72, 62, 34],
    floorNear: [122, 108, 62],
    fog: [62, 55, 30],
    fogDensity: 0.14,
  },
  bathhouse: {
    ceilTop: [192, 212, 212],
    ceilHoriz: [102, 146, 150],
    floorHoriz: [42, 114, 122],
    floorNear: [74, 174, 180],
    fog: [42, 92, 98],
    fogDensity: 0.1,
  },
  apartments: {
    ceilTop: [110, 102, 92],
    ceilHoriz: [54, 48, 44],
    floorHoriz: [52, 40, 32],
    floorNear: [104, 78, 56],
    fog: [36, 32, 29],
    fogDensity: 0.15,
  },
  dreamcore: {
    ceilTop: [90, 160, 224],
    ceilHoriz: [176, 216, 245],
    floorHoriz: [72, 128, 68],
    floorNear: [108, 172, 92],
    fog: [152, 198, 228],
    fogDensity: 0.055,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getWallTexKey(tile: TileData, exitUnlocked: boolean): string {
  if (tile.kind === 'threshold_gate') {
    return exitUnlocked ? 'threshold_unlocked' : 'threshold_locked';
  }
  if (tile.kind === 'barricade') return 'barricade';
  if (tile.kind === 'door_closed') return `${tile.biome}_door`;
  if (tile.kind === 'pillar') return `${tile.biome}_pillar`;
  return `${tile.biome}_wall_${tile.wallVariant % 4}`;
}

function isSolidForRay(tile: TileData): boolean {
  return (
    tile.kind === 'wall' ||
    tile.kind === 'pillar' ||
    tile.kind === 'door_closed' ||
    tile.kind === 'barricade' ||
    tile.kind === 'threshold_gate' ||
    tile.kind === 'void'
  );
}

export function renderFirstPersonView(
  ctx: CanvasRenderingContext2D,
  world: GameWorldState,
  pose: CameraPose,
  timeMs: number,
  attackFlash: number // 0..1
): void {
  const atlas = getTextureAtlas();
  const img = ctx.createImageData(RENDER_W, RENDER_H);
  const data = img.data;

  const px = pose.x;
  const py = pose.y;
  const dirX = Math.cos(pose.angle);
  const dirY = Math.sin(pose.angle);
  // FOV ~ 66 degrees
  const fovScale = 0.66;
  const planeX = -dirY * fovScale;
  const planeY = dirX * fovScale;

  const curTileX = Math.max(0, Math.min(world.width - 1, Math.floor(px)));
  const curTileY = Math.max(0, Math.min(world.height - 1, Math.floor(py)));
  const curTile = world.tiles[curTileY][curTileX];
  const biome = curTile.biome;
  const atmos = BIOME_ATMOS[biome];

  const halfH = Math.floor(RENDER_H / 2);

  // =========================================================================
  // 1. FLOOR & CEILING / FALSE DREAMCORE SKY CASTING
  // =========================================================================
  const rayDirX0 = dirX - planeX;
  const rayDirY0 = dirY - planeY;
  const rayDirX1 = dirX + planeX;
  const rayDirY1 = dirY + planeY;
  const posZ = 0.5 * RENDER_H;

  for (let y = 0; y < RENDER_H; y++) {
    const isFloor = y >= halfH;
    const p = isFloor ? y - halfH : halfH - y;
    const rowDistance = p === 0 ? 100 : posZ / p;
    const fogFactor = Math.min(1, rowDistance * atmos.fogDensity);

    if (!isFloor && biome === 'dreamcore') {
      // Uncanny Dreamcore False Open Sky with painted puffy clouds + faint projection dome seams!
      const t = y / halfH;
      const baseR = lerp(atmos.ceilTop[0], atmos.ceilHoriz[0], t);
      const baseG = lerp(atmos.ceilTop[1], atmos.ceilHoriz[1], t);
      const baseB = lerp(atmos.ceilTop[2], atmos.ceilHoriz[2], t);

      for (let x = 0; x < RENDER_W; x++) {
        const ang = pose.angle + ((x / RENDER_W) - 0.5) * 1.15;
        const skyU = ((ang / (Math.PI * 2)) * 16 + 100) % 16;
        const skyV = y / halfH;

        let r = baseR;
        let g = baseG;
        let b = baseB;

        // Crisp stylized static clouds
        const cloudWave =
          Math.sin(skyU * 2.4) * Math.cos(skyU * 1.1 + 0.8) +
          Math.sin(skyU * 5.2) * 0.25;
        if (skyV > 0.22 && skyV < 0.72 && cloudWave > 0.42 + Math.abs(skyV - 0.46) * 1.3) {
          r = 244;
          g = 249;
          b = 253;
        }

        // Subtle projection dome ceiling panel seams (gives away the "false sky"!)
        const seamU = Math.abs((skyU * 2) % 1);
        const seamV = Math.abs((skyV * 4) % 1);
        if (y < halfH - 8 && (seamU < 0.018 || seamV < 0.02)) {
          r *= 0.91;
          g *= 0.93;
          b *= 0.96;
        }

        const idx = (y * RENDER_W + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
      continue;
    }

    const floorStepX = (rowDistance * (rayDirX1 - rayDirX0)) / RENDER_W;
    const floorStepY = (rowDistance * (rayDirY1 - rayDirY0)) / RENDER_W;
    let floorX = px + rowDistance * rayDirX0;
    let floorY = py + rowDistance * rayDirY0;

    for (let x = 0; x < RENDER_W; x++) {
      const tx = Math.floor(floorX);
      const ty = Math.floor(floorY);
      const fx = ((floorX - tx) + 1) % 1;
      const fy = ((floorY - ty) + 1) % 1;

      const sampleTile =
        tx >= 0 && ty >= 0 && tx < world.width && ty < world.height
          ? world.tiles[ty][tx]
          : curTile;
      const sBiome = sampleTile.biome;

      let r = 0;
      let g = 0;
      let b = 0;

      if (isFloor) {
        if (sampleTile.kind === 'water_shallow') {
          // Animated rippling Greco-Roman turquoise pool floor
          const ripple = Math.sin(floorX * 7 + timeMs * 0.003) * Math.cos(floorY * 7 - timeMs * 0.002);
          const grid = fx < 0.07 || fy < 0.07;
          r = grid ? 44 : 68 + ripple * 16;
          g = grid ? 132 : 178 + ripple * 20;
          b = grid ? 142 : 186 + ripple * 18;
        } else if (sBiome === 'hallways') {
          // Moist speckled yellow-beige commercial carpet
          const speck = ((Math.floor(fx * 8) * 13 + Math.floor(fy * 8) * 29) % 7) - 3;
          r = 128 + speck * 4;
          g = 112 + speck * 3;
          b = 64 + speck * 2;
        } else if (sBiome === 'bathhouse') {
          // Travertine marble tiles
          const tileEdge = fx < 0.06 || fy < 0.06;
          const checker = (Math.floor(fx * 2) + Math.floor(fy * 2)) % 2 === 0;
          r = tileEdge ? 148 : checker ? 204 : 188;
          g = tileEdge ? 162 : checker ? 212 : 200;
          b = tileEdge ? 162 : checker ? 206 : 196;
        } else if (sBiome === 'apartments') {
          if (sampleTile.roomLabel === 'Kitchen') {
            const checker = (Math.floor(fx * 2) + Math.floor(fy * 2)) % 2 === 0;
            r = checker ? 182 : 76;
            g = checker ? 178 : 74;
            b = checker ? 168 : 70;
          } else {
            // Hardwood oak planks
            const plank = Math.floor(fy * 4);
            const seam = fy * 4 - plank < 0.1 || (fx < 0.05 && plank % 2 === 0);
            r = seam ? 64 : 112 + (plank % 2) * 10;
            g = seam ? 48 : 82 + (plank % 2) * 8;
            b = seam ? 34 : 56 + (plank % 2) * 5;
          }
        } else {
          // Dreamcore bright surreal meadow grass + tiny pixel wildflowers
          const patch = (Math.floor(fx * 6) + Math.floor(fy * 6)) % 3;
          const isFlower =
            Math.floor(fx * 12) === 5 && Math.floor(fy * 12) === 7 && (tx + ty) % 2 === 0;
          if (isFlower) {
            r = 244;
            g = 232;
            b = 148;
          } else {
            r = 88 + patch * 8;
            g = 152 + patch * 10;
            b = 76 + patch * 6;
          }
        }
      } else {
        // CEILING
        if (sBiome === 'hallways') {
          // Acoustic ceiling tiles with recessed fluorescent light panels!
          const grid = fx < 0.06 || fy < 0.06 || Math.abs(fx - 0.5) < 0.04;
          const isLightPanel =
            (tx + ty) % 2 === 0 && fx > 0.16 && fx < 0.84 && fy > 0.24 && fy < 0.76;
          if (isLightPanel) {
            const subtleHum = 1 - Math.sin(timeMs * 0.015 + tx) * 0.02;
            r = 248 * subtleHum;
            g = 245 * subtleHum;
            b = 204 * subtleHum;
          } else {
            r = grid ? 94 : 148;
            g = grid ? 88 : 138;
            b = grid ? 64 : 98;
          }
        } else if (sBiome === 'bathhouse') {
          // Vaulted pale limestone bathhouse ceiling with indirect skylights
          const skylight = (tx % 3 === 0) && fx > 0.25 && fx < 0.75 && fy > 0.25 && fy < 0.75;
          if (skylight) {
            r = 228;
            g = 246;
            b = 246;
          } else {
            const rib = fx < 0.08 || fy < 0.08;
            r = rib ? 148 : 194;
            g = rib ? 168 : 208;
            b = rib ? 170 : 206;
          }
        } else {
          // Apartments domestic ceiling with warm recessed bulbs
          const lamp = (tx + ty) % 3 === 0 && Math.hypot(fx - 0.5, fy - 0.5) < 0.14;
          if (lamp) {
            r = 245;
            g = 228;
            b = 186;
          } else {
            r = 122;
            g = 115;
            b = 104;
          }
        }
      }

      // Apply distance fog
      r = lerp(r, atmos.fog[0], fogFactor);
      g = lerp(g, atmos.fog[1], fogFactor);
      b = lerp(b, atmos.fog[2], fogFactor);

      const idx = (y * RENDER_W + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;

      floorX += floorStepX;
      floorY += floorStepY;
    }
  }

  // =========================================================================
  // 2. TEXTURED DDA WALL RAYCASTER
  // =========================================================================
  const zBuffer = new Float32Array(RENDER_W);

  for (let x = 0; x < RENDER_W; x++) {
    const cameraX = (2 * x) / RENDER_W - 1;
    const rayDirX = dirX + planeX * cameraX;
    const rayDirY = dirY + planeY * cameraX;

    let mapX = Math.floor(px);
    let mapY = Math.floor(py);

    const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
    const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

    let stepX = 0;
    let stepY = 0;
    let sideDistX = 0;
    let sideDistY = 0;

    if (rayDirX < 0) {
      stepX = -1;
      sideDistX = (px - mapX) * deltaDistX;
    } else {
      stepX = 1;
      sideDistX = (mapX + 1.0 - px) * deltaDistX;
    }

    if (rayDirY < 0) {
      stepY = -1;
      sideDistY = (py - mapY) * deltaDistY;
    } else {
      stepY = 1;
      sideDistY = (mapY + 1.0 - py) * deltaDistY;
    }

    let hit = false;
    let side = 0;
    let steps = 0;

    while (!hit && steps < 28) {
      steps++;
      if (sideDistX < sideDistY) {
        sideDistX += deltaDistX;
        mapX += stepX;
        side = 0;
      } else {
        sideDistY += deltaDistY;
        mapY += stepY;
        side = 1;
      }

      if (mapX < 0 || mapY < 0 || mapX >= world.width || mapY >= world.height) {
        hit = true;
        break;
      }
      if (isSolidForRay(world.tiles[mapY][mapX])) {
        hit = true;
      }
    }

    const perpWallDist = Math.max(
      0.12,
      side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY
    );
    zBuffer[x] = perpWallDist;

    if (!hit || mapX < 0 || mapY < 0 || mapX >= world.width || mapY >= world.height) {
      continue;
    }

    const hitTile = world.tiles[mapY][mapX];
    const texKey = getWallTexKey(hitTile, world.exitUnlocked);
    const texData = atlas.walls[texKey] ?? atlas.walls['hallways_wall_0'];

    const lineHeight = Math.floor(RENDER_H / perpWallDist);
    const drawStart = Math.max(0, Math.floor(-lineHeight / 2 + halfH));
    const drawEnd = Math.min(RENDER_H - 1, Math.floor(lineHeight / 2 + halfH));

    let wallX = side === 0 ? py + perpWallDist * rayDirY : px + perpWallDist * rayDirX;
    wallX -= Math.floor(wallX);

    let texX = Math.floor(wallX * 64);
    if ((side === 0 && rayDirX > 0) || (side === 1 && rayDirY < 0)) {
      texX = 64 - texX - 1;
    }
    texX = Math.max(0, Math.min(63, texX));

    const step = 64 / lineHeight;
    let texPos = (drawStart - halfH + lineHeight / 2) * step;

    const sideShade = side === 1 ? 0.82 : 1.0;
    const fogFactor = Math.min(1, perpWallDist * atmos.fogDensity);

    for (let y = drawStart; y <= drawEnd; y++) {
      const texY = Math.max(0, Math.min(63, Math.floor(texPos)));
      texPos += step;

      const tIdx = (texY * 64 + texX) * 4;
      let r = texData.data[tIdx] * sideShade;
      let g = texData.data[tIdx + 1] * sideShade;
      let b = texData.data[tIdx + 2] * sideShade;

      r = lerp(r, atmos.fog[0], fogFactor);
      g = lerp(g, atmos.fog[1], fogFactor);
      b = lerp(b, atmos.fog[2], fogFactor);

      const dIdx = (y * RENDER_W + x) * 4;
      data[dIdx] = r;
      data[dIdx + 1] = g;
      data[dIdx + 2] = b;
      data[dIdx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // =========================================================================
  // 3. DEPTH-SORTED PIXEL SPRITES (Entities, Containers, Springs, Structures)
  // =========================================================================
  interface SpriteDraw {
    x: number;
    y: number;
    dist: number;
    spriteKey: string;
    scale: number;
    yOffset: number;
    hpRatio?: number;
    intent?: string;
    dimmed?: boolean;
    bob?: number;
  }

  const spriteList: SpriteDraw[] = [];

  // Containers
  for (const c of world.containers) {
    const dist = Math.hypot(c.x + 0.5 - px, c.y + 0.5 - py);
    if (dist > 14) continue;
    spriteList.push({
      x: c.x + 0.5,
      y: c.y + 0.5,
      dist,
      spriteKey: c.spriteKey,
      scale: 0.78,
      yOffset: 16,
      dimmed: c.searched,
    });
  }

  // Water Springs
  for (let ty = Math.max(0, curTileY - 12); ty <= Math.min(world.height - 1, curTileY + 12); ty++) {
    for (let tx = Math.max(0, curTileX - 12); tx <= Math.min(world.width - 1, curTileX + 12); tx++) {
      if (world.tiles[ty][tx].kind === 'water_spring') {
        const dist = Math.hypot(tx + 0.5 - px, ty + 0.5 - py);
        if (dist <= 14) {
          spriteList.push({
            x: tx + 0.5,
            y: ty + 0.5,
            dist,
            spriteKey: 'water_spring',
            scale: 0.86,
            yOffset: 12,
          });
        }
      }
    }
  }

  // Player-built base structures (excluding barricade which renders as full wall)
  for (const st of world.structures) {
    if (st.kind === 'barricade') continue;
    const dist = Math.hypot(st.x + 0.5 - px, st.y + 0.5 - py);
    if (dist > 14) continue;
    spriteList.push({
      x: st.x + 0.5,
      y: st.y + 0.5,
      dist,
      spriteKey: st.kind,
      scale: 0.82,
      yOffset: 14,
    });
  }

  // Visible Entities
  for (const ent of world.entities) {
    const dist = Math.hypot(ent.x + 0.5 - px, ent.y + 0.5 - py);
    if (dist > 14) continue;
    const bob =
      ent.templateId === 'conduit_drone'
        ? Math.sin(timeMs * 0.005 + ent.x) * 5
        : Math.sin(timeMs * 0.0025 + ent.y) * 1.2;
    spriteList.push({
      x: ent.x + 0.5,
      y: ent.y + 0.5,
      dist,
      spriteKey: ent.spriteKey,
      scale: 0.96,
      yOffset: 4 + bob,
      hpRatio: ent.hp / ent.maxHp,
      intent: ent.intent,
    });
  }

  spriteList.sort((a, b) => b.dist - a.dist);

  const invDet = 1.0 / (planeX * dirY - dirX * planeY);

  for (const sp of spriteList) {
    const spriteCanvas = atlas.sprites[sp.spriteKey];
    if (!spriteCanvas) continue;

    const sx = sp.x - px;
    const sy = sp.y - py;

    const transformX = invDet * (dirY * sx - dirX * sy);
    const transformY = invDet * (-planeY * sx + planeX * sy);

    if (transformY <= 0.18) continue;

    const spriteScreenX = Math.floor((RENDER_W / 2) * (1 + transformX / transformY));
    const spriteHeight = Math.abs(Math.floor((RENDER_H / transformY) * sp.scale));
    const spriteWidth = spriteHeight;
    const vMove = Math.floor(sp.yOffset / transformY);

    const drawStartY = Math.floor(-spriteHeight / 2 + halfH + vMove);
    const drawStartX = Math.floor(-spriteWidth / 2 + spriteScreenX);
    const drawEndX = Math.floor(spriteWidth / 2 + spriteScreenX);

    // Draw sprite column-by-column against zBuffer so walls occlude sprites cleanly!
    const fogAlpha = Math.max(0.28, 1 - transformY * atmos.fogDensity * 0.75);
    ctx.save();
    ctx.globalAlpha = sp.dimmed ? fogAlpha * 0.55 : fogAlpha;

    let anyVisible = false;
    for (let stripe = Math.max(0, drawStartX); stripe < Math.min(RENDER_W, drawEndX); stripe++) {
      if (transformY < zBuffer[stripe]) {
        anyVisible = true;
        const srcX = Math.floor(((stripe - drawStartX) * spriteCanvas.width) / spriteWidth);
        ctx.drawImage(
          spriteCanvas,
          srcX,
          0,
          1,
          spriteCanvas.height,
          stripe,
          drawStartY,
          1,
          spriteHeight
        );
      }
    }
    ctx.restore();

    // Draw crisp minimal diegetic HP & intent bar above visible entities within 6 tiles
    if (anyVisible && sp.hpRatio !== undefined && transformY < 6.5) {
      const barW = Math.max(18, Math.min(44, Math.floor(spriteWidth * 0.55)));
      const barX = Math.floor(spriteScreenX - barW / 2);
      const barY = Math.max(8, drawStartY - 6);
      ctx.fillStyle = 'rgba(14, 17, 21, 0.85)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
      ctx.fillStyle =
        sp.intent === 'windup'
          ? '#EAB308'
          : sp.intent === 'alerted'
            ? '#DC4C4C'
            : '#8E99A6';
      ctx.fillRect(barX, barY, Math.max(1, Math.floor(barW * sp.hpRatio)), 3);
    }
  }

  // =========================================================================
  // 4. SUBTLE ATTACK SLASH / FEEDBACK OVERLAY
  // =========================================================================
  if (attackFlash > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(240, 200, 96, ${attackFlash * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(RENDER_W * 0.34, RENDER_H * 0.72);
    ctx.lineTo(RENDER_W * 0.66, RENDER_H * 0.34);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle dark archival vignette framing edges
  const grad = ctx.createRadialGradient(
    RENDER_W / 2,
    RENDER_H / 2,
    RENDER_H * 0.38,
    RENDER_W / 2,
    RENDER_H / 2,
    RENDER_W * 0.68
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(10, 12, 15, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, RENDER_W, RENDER_H);
}
