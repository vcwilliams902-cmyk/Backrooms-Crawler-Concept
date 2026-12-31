import { BiomeId } from '../types/game';

export interface TextureAtlas {
  walls: Record<string, ImageData>;
  sprites: Record<string, HTMLCanvasElement>;
  portraits: Record<string, string>;
}

const TEX_SIZE = 64;
const SPRITE_SIZE = 48;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function hash2(x: number, y: number, seed: number): number {
  let n = x * 374761393 + y * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function drawYellowWallpaper(variant: number): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  // Base Kane Parsons damp yellow wallpaper
  ctx.fillStyle = '#c8b667';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Subtle vertical striped/arrow mono-yellow motif
  for (let x = 0; x < TEX_SIZE; x += 8) {
    ctx.fillStyle = '#bda856';
    ctx.fillRect(x, 0, 2, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y += 12) {
      ctx.fillStyle = '#b49e4d';
      ctx.fillRect(x + 4, y + 2, 2, 5);
      ctx.fillRect(x + 3, y + 4, 4, 1);
    }
  }

  // Damp grain & subtle water stain at lower wall
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const n = hash2(x, y, variant + 11);
      if (n > 0.86) {
        ctx.fillStyle = 'rgba(70, 58, 22, 0.14)';
        ctx.fillRect(x, y, 1, 1);
      } else if (n < 0.08) {
        ctx.fillStyle = 'rgba(245, 232, 165, 0.12)';
        ctx.fillRect(x, y, 1, 1);
      }
      if (y > 46 && hash2(x, y, 91) > 0.45) {
        ctx.fillStyle = 'rgba(65, 52, 20, 0.18)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Ceiling trim & rubber baseboard
  ctx.fillStyle = '#9c8b49';
  ctx.fillRect(0, 0, TEX_SIZE, 2);
  ctx.fillStyle = '#6b5e36';
  ctx.fillRect(0, TEX_SIZE - 6, TEX_SIZE, 6);
  ctx.fillStyle = '#4f4528';
  ctx.fillRect(0, TEX_SIZE - 2, TEX_SIZE, 2);

  // Variant details: electrical outlet or Async directional stencil
  if (variant === 1) {
    ctx.fillStyle = '#dcd4b0';
    ctx.fillRect(28, 46, 7, 9);
    ctx.fillStyle = '#3c3626';
    ctx.fillRect(30, 48, 3, 2);
    ctx.fillRect(30, 52, 3, 2);
  } else if (variant === 2) {
    // Faded Async directional arrow painted on wallpaper
    ctx.fillStyle = 'rgba(34, 32, 26, 0.65)';
    ctx.fillRect(18, 26, 22, 3);
    ctx.fillRect(36, 23, 3, 9);
    ctx.fillRect(39, 25, 3, 5);
    ctx.fillRect(42, 27, 2, 1);
  } else if (variant === 3) {
    // Damp vertical water leak streak
    ctx.fillStyle = 'rgba(84, 72, 30, 0.35)';
    ctx.fillRect(14, 0, 5, 38);
    ctx.fillRect(15, 38, 3, 18);
  }

  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

function drawBathhouseWall(variant: number): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  // Crisp white/ivory ceramic bathhouse tiles
  ctx.fillStyle = '#d9e5e4';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Grout grid (8x8 tiles)
  ctx.fillStyle = '#8fa9ab';
  for (let i = 0; i < TEX_SIZE; i += 8) {
    ctx.fillRect(i, 0, 1, TEX_SIZE);
    ctx.fillRect(0, i, TEX_SIZE, 1);
  }

  // Tile luminance variation
  for (let ty = 0; ty < 8; ty++) {
    for (let tx = 0; tx < 8; tx++) {
      const v = hash2(tx, ty, variant + 33);
      if (v > 0.65) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(tx * 8 + 1, ty * 8 + 1, 7, 7);
      } else if (v < 0.25) {
        ctx.fillStyle = 'rgba(72, 148, 156, 0.14)';
        ctx.fillRect(tx * 8 + 1, ty * 8 + 1, 7, 7);
      }
    }
  }

  // Greco-Roman turquoise meander / key frieze near top
  ctx.fillStyle = '#2d8b92';
  ctx.fillRect(0, 4, TEX_SIZE, 8);
  ctx.fillStyle = '#d6ecef';
  for (let x = 2; x < TEX_SIZE; x += 8) {
    ctx.fillRect(x, 6, 5, 1);
    ctx.fillRect(x + 4, 6, 1, 4);
    ctx.fillRect(x + 2, 9, 3, 1);
    ctx.fillRect(x + 2, 7, 1, 2);
  }

  // Warm marble dado & subtle aqua water reflection along bottom
  ctx.fillStyle = '#5ebcc2';
  ctx.fillRect(0, TEX_SIZE - 10, TEX_SIZE, 10);
  ctx.fillStyle = '#2f7f87';
  ctx.fillRect(0, TEX_SIZE - 11, TEX_SIZE, 1);
  for (let x = 0; x < TEX_SIZE; x += 6) {
    ctx.fillStyle = 'rgba(220, 250, 252, 0.32)';
    ctx.fillRect(x + (variant % 3), TEX_SIZE - 7, 3, 1);
    ctx.fillRect(x + 2, TEX_SIZE - 3, 4, 1);
  }

  if (variant === 2) {
    // Arched recessed stone niche
    ctx.fillStyle = '#7c9a9e';
    ctx.fillRect(20, 18, 24, 30);
    ctx.fillStyle = '#526f73';
    ctx.fillRect(22, 20, 20, 28);
  }

  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

function drawApartmentWall(variant: number): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  // Muted domestic taupe/cream/sage drywall
  const baseColors = ['#b9b0a1', '#b2b6a8', '#c1b5a4', '#a9a296'];
  ctx.fillStyle = baseColors[variant % baseColors.length];
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Fine plaster grain
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const n = hash2(x, y, variant + 77);
      if (n > 0.85) {
        ctx.fillStyle = 'rgba(0,0,0,0.06)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Painted white crown molding & baseboard
  ctx.fillStyle = '#dbd7ce';
  ctx.fillRect(0, 0, TEX_SIZE, 3);
  ctx.fillRect(0, TEX_SIZE - 7, TEX_SIZE, 7);
  ctx.fillStyle = '#999287';
  ctx.fillRect(0, TEX_SIZE - 7, TEX_SIZE, 1);

  if (variant === 1) {
    // Framed uncanny empty painting
    ctx.fillStyle = '#574332';
    ctx.fillRect(18, 16, 28, 22);
    ctx.fillStyle = '#d4ccb8';
    ctx.fillRect(21, 19, 22, 16);
    ctx.fillStyle = '#6c8aa0';
    ctx.fillRect(23, 21, 18, 7);
    ctx.fillStyle = '#6b8255';
    ctx.fillRect(23, 28, 18, 5);
  } else if (variant === 2) {
    // Curtained false apartment window glowing faintly
    ctx.fillStyle = '#dedad0';
    ctx.fillRect(14, 12, 36, 32);
    ctx.fillStyle = '#8fa4b0';
    ctx.fillRect(17, 15, 30, 26);
    // Window crossbars
    ctx.fillStyle = '#dedad0';
    ctx.fillRect(31, 15, 2, 26);
    ctx.fillRect(17, 27, 30, 2);
    // Soft beige curtains on sides
    ctx.fillStyle = '#8f8474';
    ctx.fillRect(14, 12, 7, 32);
    ctx.fillRect(43, 12, 7, 32);
  } else if (variant === 3) {
    // Kitchen tile backsplash stripe
    ctx.fillStyle = '#d5d2c8';
    ctx.fillRect(0, 32, TEX_SIZE, 16);
    ctx.fillStyle = '#9e9b90';
    for (let y = 32; y <= 48; y += 4) ctx.fillRect(0, y, TEX_SIZE, 1);
    for (let x = 0; x < TEX_SIZE; x += 8) ctx.fillRect(x, 32, 1, 16);
  }

  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

function drawDreamcoreWall(variant: number): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  // Surreal Dreamcore painted sky-panel boundary with white picket fence below!
  // Upper half: bright painted blue dome sky panel with subtle square seam
  ctx.fillStyle = '#73b3e6';
  ctx.fillRect(0, 0, TEX_SIZE, 36);
  ctx.fillStyle = '#8dc4ee';
  ctx.fillRect(0, 20, TEX_SIZE, 16);
  // Painted static cloud puff
  ctx.fillStyle = '#eef6fc';
  ctx.fillRect(10 + (variant * 6) % 24, 10, 18, 6);
  ctx.fillRect(14 + (variant * 6) % 24, 7, 10, 4);
  // Subtle dome wall panel seam (Truman Show / Async projection wall)
  ctx.fillStyle = 'rgba(42, 74, 106, 0.22)';
  ctx.fillRect(0, 0, 1, 36);
  ctx.fillRect(0, 18, TEX_SIZE, 1);

  // Lower half: crisp white picket fence over bright meadow backdrop
  ctx.fillStyle = '#53944f';
  ctx.fillRect(0, 36, TEX_SIZE, 28);
  // Horizontal fence rails
  ctx.fillStyle = '#e7ece8';
  ctx.fillRect(0, 42, TEX_SIZE, 3);
  ctx.fillRect(0, 56, TEX_SIZE, 3);
  // Vertical pickets
  for (let x = 2; x < TEX_SIZE; x += 8) {
    ctx.fillStyle = '#f6f8f5';
    ctx.fillRect(x, 35, 5, 29);
    ctx.fillRect(x + 1, 33, 3, 2);
    ctx.fillStyle = '#c9d4cc';
    ctx.fillRect(x + 4, 35, 1, 29);
  }
  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

function drawPillarWall(biome: BiomeId): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  if (biome === 'bathhouse') {
    // Fluted Greco-Roman marble column
    ctx.fillStyle = '#e2e6e1';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    for (let x = 4; x < TEX_SIZE; x += 8) {
      ctx.fillStyle = '#c2cbc6';
      ctx.fillRect(x, 8, 3, TEX_SIZE - 16);
      ctx.fillStyle = '#f5f7f4';
      ctx.fillRect(x + 3, 8, 2, TEX_SIZE - 16);
    }
    // Capital & plinth
    ctx.fillStyle = '#cad2cc';
    ctx.fillRect(0, 0, TEX_SIZE, 9);
    ctx.fillRect(0, TEX_SIZE - 9, TEX_SIZE, 9);
    ctx.fillStyle = '#3a8f96';
    ctx.fillRect(0, 8, TEX_SIZE, 2);
    ctx.fillRect(0, TEX_SIZE - 10, TEX_SIZE, 2);
  } else if (biome === 'dreamcore') {
    // White surreal gazebo / monolith arch column
    ctx.fillStyle = '#eef1ec';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.fillStyle = '#cbd6cf';
    ctx.fillRect(0, 0, 6, TEX_SIZE);
    ctx.fillRect(TEX_SIZE - 6, 0, 6, TEX_SIZE);
    ctx.fillStyle = '#c4524a'; // Red-roof gazebo accent trim
    ctx.fillRect(0, 0, TEX_SIZE, 8);
    ctx.fillStyle = '#993b35';
    ctx.fillRect(0, 8, TEX_SIZE, 2);
  } else if (biome === 'apartments') {
    ctx.fillStyle = '#a3988a';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.fillStyle = '#d8d2c6';
    ctx.fillRect(0, 0, 4, TEX_SIZE);
    ctx.fillRect(TEX_SIZE - 4, 0, 4, TEX_SIZE);
    ctx.fillRect(0, TEX_SIZE - 7, TEX_SIZE, 7);
  } else {
    // Level 0 structural drywall pillar
    ctx.fillStyle = '#bfa95c';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.fillStyle = '#9a8744';
    ctx.fillRect(0, 0, 5, TEX_SIZE);
    ctx.fillRect(TEX_SIZE - 5, 0, 5, TEX_SIZE);
    ctx.fillStyle = '#5c512c';
    ctx.fillRect(0, TEX_SIZE - 6, TEX_SIZE, 6);
  }
  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

function drawDoorWall(biome: BiomeId): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  // Outer wall frame
  ctx.fillStyle =
    biome === 'bathhouse'
      ? '#cfdcd9'
      : biome === 'apartments'
        ? '#b8afa0'
        : biome === 'dreamcore'
          ? '#e8ece6'
          : '#c0ae62';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Door jamb
  ctx.fillStyle = '#3f3830';
  ctx.fillRect(10, 6, 44, 58);

  // Door leaf
  ctx.fillStyle =
    biome === 'bathhouse'
      ? '#497378'
      : biome === 'apartments'
        ? '#7b583d'
        : '#6e6556';
  ctx.fillRect(13, 9, 38, 55);

  // Recessed door panels
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(17, 14, 30, 18);
  ctx.fillRect(17, 37, 30, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(18, 15, 28, 16);
  ctx.fillRect(18, 38, 28, 18);

  // Wired vision slit for hallway/utility doors
  if (biome === 'hallways') {
    ctx.fillStyle = '#252b30';
    ctx.fillRect(26, 16, 12, 14);
    ctx.fillStyle = '#4e5d66';
    ctx.fillRect(27, 17, 10, 12);
  }

  // Brass door handle
  ctx.fillStyle = '#d9b14a';
  ctx.fillRect(43, 34, 5, 3);
  ctx.fillRect(46, 35, 2, 5);

  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

function drawBarricadeWall(): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  ctx.fillStyle = '#22262b';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  // Horizontal salvaged planks
  const ys = [6, 18, 31, 45, 56];
  for (const y of ys) {
    ctx.fillStyle = '#8b6843';
    ctx.fillRect(0, y, TEX_SIZE, 9);
    ctx.fillStyle = '#694d30';
    ctx.fillRect(0, y + 7, TEX_SIZE, 2);
    // Nail heads
    ctx.fillStyle = '#c5ccd4';
    ctx.fillRect(8, y + 3, 2, 2);
    ctx.fillRect(54, y + 3, 2, 2);
  }
  // Diagonal steel conduit brace
  ctx.strokeStyle = '#7e8994';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, 60);
  ctx.lineTo(60, 4);
  ctx.stroke();
  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

function drawThresholdGate(unlocked: boolean): ImageData {
  const [, ctx] = makeCanvas(TEX_SIZE, TEX_SIZE);
  // Heavy Async blast surround
  ctx.fillStyle = '#333b44';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Hazard calibration stripes on border
  ctx.fillStyle = '#d99b26';
  for (let i = 0; i < TEX_SIZE; i += 8) {
    ctx.fillRect(i, 0, 4, 5);
    ctx.fillRect(i, TEX_SIZE - 5, 4, 5);
  }

  // Steel inner frame
  ctx.fillStyle = '#55616e';
  ctx.fillRect(8, 8, 48, 48);
  ctx.fillStyle = '#1b2128';
  ctx.fillRect(12, 12, 40, 40);

  // Portal energy field
  const outer = unlocked ? '#2ea87c' : '#9c6821';
  const mid = unlocked ? '#67e0b0' : '#d99b26';
  const core = unlocked ? '#e6fff4' : '#ffe3a3';

  ctx.fillStyle = outer;
  ctx.fillRect(15, 15, 34, 34);
  ctx.fillStyle = mid;
  ctx.fillRect(20, 20, 24, 24);
  ctx.fillStyle = core;
  ctx.fillRect(26, 26, 12, 12);

  // Horizontal scan lines inside threshold
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 15; y < 49; y += 3) {
    ctx.fillRect(15, y, 34, 1);
  }

  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

// =========================================================================
// PIXEL ART SPRITE GENERATORS (48x48)
// =========================================================================
function makeSprite(drawFn: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  drawFn(ctx);
  return c;
}

function buildSprites(): Record<string, HTMLCanvasElement> {
  const sprites: Record<string, HTMLCanvasElement> = {};

  // --- ENTITIES ---
  // Wireframe Stalker (Kane Parsons Bacteria silhouette)
  sprites['bacteria'] = makeSprite((ctx) => {
    ctx.fillStyle = '#111214';
    // Head / gnarled wire crown
    ctx.fillRect(20, 6, 8, 8);
    ctx.fillRect(17, 4, 3, 4);
    ctx.fillRect(28, 3, 3, 5);
    ctx.fillRect(23, 2, 2, 4);
    // Elongated wiry torso & ribs
    ctx.fillRect(22, 14, 4, 15);
    ctx.fillRect(18, 17, 12, 2);
    ctx.fillRect(19, 21, 10, 2);
    // Long jagged arms
    ctx.fillRect(14, 16, 4, 3);
    ctx.fillRect(12, 19, 3, 14);
    ctx.fillRect(10, 31, 3, 5);
    ctx.fillRect(30, 16, 4, 3);
    ctx.fillRect(33, 19, 3, 14);
    ctx.fillRect(35, 31, 3, 5);
    // Long legs
    ctx.fillRect(19, 29, 3, 17);
    ctx.fillRect(26, 29, 3, 17);
    // Subtle dark-ochre wireframe highlight
    ctx.fillStyle = '#474336';
    ctx.fillRect(21, 8, 2, 2);
    ctx.fillRect(25, 8, 2, 2);
    ctx.fillRect(23, 16, 1, 12);
  });

  // Ballast Automaton
  sprites['drone'] = makeSprite((ctx) => {
    // Floating industrial fluorescent ballast box
    ctx.fillStyle = '#535e69';
    ctx.fillRect(12, 12, 24, 12);
    ctx.fillStyle = '#7b8794';
    ctx.fillRect(14, 14, 20, 8);
    // Glowing humming tube
    ctx.fillStyle = '#eef5c4';
    ctx.fillRect(15, 17, 18, 3);
    // Dangling sparking copper wires
    ctx.fillStyle = '#b56e35';
    ctx.fillRect(16, 24, 2, 12);
    ctx.fillRect(23, 24, 2, 15);
    ctx.fillRect(30, 24, 2, 11);
    // Spark tips
    ctx.fillStyle = '#f5c242';
    ctx.fillRect(15, 35, 4, 3);
    ctx.fillRect(22, 38, 4, 3);
    ctx.fillRect(29, 34, 4, 3);
  });

  // Bathhouse Marble Sentinel
  sprites['sentinel'] = makeSprite((ctx) => {
    // Cracked Greco-Roman marble humanoid
    ctx.fillStyle = '#cfd8d5';
    ctx.fillRect(19, 7, 10, 10); // Head
    ctx.fillRect(15, 17, 18, 15); // Broad draped shoulders/torso
    ctx.fillRect(11, 18, 4, 16); // Left arm
    ctx.fillRect(33, 18, 4, 16); // Right arm
    ctx.fillRect(17, 32, 6, 14); // Left leg
    ctx.fillRect(25, 32, 6, 14); // Right leg
    // Marble shading & cracks
    ctx.fillStyle = '#7f9391';
    ctx.fillRect(21, 10, 2, 2); // Hollow eye
    ctx.fillRect(25, 10, 2, 2);
    ctx.fillRect(18, 20, 12, 2);
    ctx.fillRect(23, 18, 2, 12); // Crack down chest
    // Turquoise toga stripe & water splash
    ctx.fillStyle = '#38999e';
    ctx.fillRect(16, 24, 16, 4);
    ctx.fillRect(14, 43, 20, 3);
  });

  // Static Tenant (CRT Head figure)
  sprites['tenant'] = makeSprite((ctx) => {
    // Dark trench/cardigan body
    ctx.fillStyle = '#2c2f36';
    ctx.fillRect(16, 19, 16, 16);
    ctx.fillRect(12, 20, 4, 14);
    ctx.fillRect(32, 20, 4, 14);
    ctx.fillRect(18, 35, 5, 11);
    ctx.fillRect(25, 35, 5, 11);
    // CRT TV Head
    ctx.fillStyle = '#5c544b';
    ctx.fillRect(15, 6, 18, 13);
    ctx.fillStyle = '#9bb2bd';
    ctx.fillRect(17, 8, 12, 9);
    // Static noise pixels on screen
    ctx.fillStyle = '#e8f4f8';
    ctx.fillRect(18, 9, 3, 2);
    ctx.fillRect(23, 11, 4, 2);
    ctx.fillRect(19, 14, 5, 2);
    ctx.fillStyle = '#22262b';
    ctx.fillRect(30, 9, 2, 2);
    ctx.fillRect(30, 13, 2, 2);
    // Rabbit-ear antennas
    ctx.fillStyle = '#8b96a3';
    ctx.fillRect(19, 2, 1, 4);
    ctx.fillRect(28, 2, 1, 4);
  });

  // Horizon Walker (Dreamcore Surveyor)
  sprites['walker'] = makeSprite((ctx) => {
    // Pale uncanny elongated figure
    ctx.fillStyle = '#e6e4dc';
    ctx.fillRect(20, 4, 8, 9); // Blank pale head
    ctx.fillStyle = '#b9b4a4';
    ctx.fillRect(16, 13, 16, 22); // Long pale coat
    ctx.fillRect(12, 15, 4, 19);
    ctx.fillRect(32, 15, 4, 19);
    ctx.fillStyle = '#737065';
    ctx.fillRect(19, 35, 4, 11);
    ctx.fillRect(25, 35, 4, 11);
    // Dark collar & briefcase/instrument
    ctx.fillStyle = '#3b424a';
    ctx.fillRect(20, 13, 8, 3);
    ctx.fillRect(32, 32, 7, 6);
  });

  // --- CONTAINERS & WORLD OBJECTS ---
  sprites['supply_crate'] = makeSprite((ctx) => {
    ctx.fillStyle = '#5a6351';
    ctx.fillRect(10, 22, 28, 22);
    ctx.fillStyle = '#727d66';
    ctx.fillRect(12, 24, 24, 18);
    ctx.fillStyle = '#3d4537';
    ctx.fillRect(10, 31, 28, 3);
    ctx.fillStyle = '#d99b26';
    ctx.fillRect(19, 27, 10, 3);
  });

  sprites['fridge'] = makeSprite((ctx) => {
    ctx.fillStyle = '#cfd6d9';
    ctx.fillRect(13, 8, 22, 36);
    ctx.fillStyle = '#e6ecee';
    ctx.fillRect(15, 10, 18, 12);
    ctx.fillRect(15, 24, 18, 18);
    ctx.fillStyle = '#808b91';
    ctx.fillRect(13, 22, 22, 2);
    ctx.fillRect(30, 13, 2, 6);
    ctx.fillRect(30, 27, 2, 9);
  });

  sprites['cabinet'] = makeSprite((ctx) => {
    ctx.fillStyle = '#8c694a';
    ctx.fillRect(10, 20, 28, 24);
    ctx.fillStyle = '#d4d0c5';
    ctx.fillRect(9, 18, 30, 4); // Countertop
    ctx.fillStyle = '#6e5036';
    ctx.fillRect(23, 22, 2, 20);
    ctx.fillStyle = '#d9b559';
    ctx.fillRect(20, 30, 2, 4);
    ctx.fillRect(26, 30, 2, 4);
  });

  sprites['amphora'] = makeSprite((ctx) => {
    ctx.fillStyle = '#b57b56';
    ctx.fillRect(18, 16, 12, 4);
    ctx.fillRect(20, 20, 8, 4);
    ctx.fillRect(14, 24, 20, 14);
    ctx.fillRect(17, 38, 14, 6);
    ctx.fillStyle = '#d19871';
    ctx.fillRect(16, 26, 6, 10);
    ctx.fillStyle = '#3b7b80';
    ctx.fillRect(14, 29, 20, 3);
  });

  sprites['maintenance_box'] = makeSprite((ctx) => {
    ctx.fillStyle = '#4e5863';
    ctx.fillRect(12, 16, 24, 28);
    ctx.fillStyle = '#6c7782';
    ctx.fillRect(14, 18, 20, 24);
    ctx.fillStyle = '#d99b26';
    ctx.fillRect(20, 23, 8, 6);
    ctx.fillStyle = '#252b30';
    ctx.fillRect(23, 24, 2, 4);
  });

  sprites['nightstand'] = makeSprite((ctx) => {
    ctx.fillStyle = '#73543a';
    ctx.fillRect(12, 24, 24, 20);
    ctx.fillStyle = '#5c412b';
    ctx.fillRect(14, 27, 20, 6);
    ctx.fillRect(14, 35, 20, 6);
    ctx.fillStyle = '#d9b559';
    ctx.fillRect(22, 29, 4, 2);
    ctx.fillRect(22, 37, 4, 2);
    // Bedside lamp
    ctx.fillStyle = '#d9caa3';
    ctx.fillRect(19, 14, 10, 7);
    ctx.fillStyle = '#a38d65';
    ctx.fillRect(23, 21, 2, 3);
  });

  sprites['tv_stand'] = makeSprite((ctx) => {
    ctx.fillStyle = '#6e4f35';
    ctx.fillRect(10, 30, 28, 14);
    // Retro CRT TV
    ctx.fillStyle = '#3d3c3a';
    ctx.fillRect(13, 14, 22, 16);
    ctx.fillStyle = '#8faab8';
    ctx.fillRect(15, 16, 15, 12);
    ctx.fillStyle = '#dcebf2';
    ctx.fillRect(17, 19, 11, 2);
    ctx.fillRect(16, 23, 8, 2);
  });

  sprites['gazebo_cache'] = makeSprite((ctx) => {
    ctx.fillStyle = '#dfe5e0';
    ctx.fillRect(10, 20, 28, 24);
    ctx.fillStyle = '#b84b44';
    ctx.fillRect(9, 18, 30, 6);
    ctx.fillStyle = '#d99b26';
    ctx.fillRect(21, 24, 6, 5);
  });

  sprites['water_spring'] = makeSprite((ctx) => {
    // Greco-Roman carved marble fountain basin
    ctx.fillStyle = '#d9e0dc';
    ctx.fillRect(8, 26, 32, 18);
    ctx.fillStyle = '#b5c2bc';
    ctx.fillRect(12, 32, 24, 12);
    // Sparkling clean water pool
    ctx.fillStyle = '#4ad1d9';
    ctx.fillRect(10, 24, 28, 5);
    ctx.fillStyle = '#b5f7fa';
    ctx.fillRect(22, 12, 4, 14);
    ctx.fillRect(18, 18, 12, 3);
    ctx.fillRect(14, 25, 6, 2);
    ctx.fillRect(28, 26, 5, 2);
  });

  // --- PLAYER-BUILT BASE STRUCTURES ---
  sprites['cot'] = makeSprite((ctx) => {
    ctx.fillStyle = '#737f8c';
    ctx.fillRect(8, 36, 3, 8);
    ctx.fillRect(37, 36, 3, 8);
    ctx.fillStyle = '#8b9976';
    ctx.fillRect(7, 30, 34, 7);
    ctx.fillStyle = '#dce0d5';
    ctx.fillRect(9, 27, 9, 4); // Pillow
    ctx.fillStyle = '#5a6b52';
    ctx.fillRect(19, 30, 20, 6); // Folded blanket
  });

  sprites['stove'] = makeSprite((ctx) => {
    ctx.fillStyle = '#4e5863';
    ctx.fillRect(12, 28, 24, 16);
    ctx.fillStyle = '#333a42';
    ctx.fillRect(14, 30, 20, 10);
    // Glowing blue/amber burner & steel kettle
    ctx.fillStyle = '#f0a63a';
    ctx.fillRect(18, 26, 12, 3);
    ctx.fillStyle = '#9eaab5';
    ctx.fillRect(17, 18, 14, 9);
    ctx.fillStyle = '#6c7782';
    ctx.fillRect(31, 20, 3, 5);
  });

  sprites['workbench'] = makeSprite((ctx) => {
    ctx.fillStyle = '#8a6540';
    ctx.fillRect(6, 22, 36, 6);
    ctx.fillStyle = '#63472c';
    ctx.fillRect(8, 28, 4, 16);
    ctx.fillRect(36, 28, 4, 16);
    ctx.fillRect(8, 36, 32, 3);
    // Tools on top
    ctx.fillStyle = '#b4c0cc';
    ctx.fillRect(11, 18, 9, 4);
    ctx.fillStyle = '#d99b26';
    ctx.fillRect(26, 17, 8, 5);
  });

  sprites['locker'] = makeSprite((ctx) => {
    ctx.fillStyle = '#45515e';
    ctx.fillRect(12, 8, 24, 36);
    ctx.fillStyle = '#5c6b7a';
    ctx.fillRect(14, 10, 20, 32);
    ctx.fillStyle = '#252d36';
    ctx.fillRect(17, 14, 14, 2);
    ctx.fillRect(17, 18, 14, 2);
    ctx.fillStyle = '#d99b26';
    ctx.fillRect(30, 24, 2, 6);
  });

  sprites['beacon'] = makeSprite((ctx) => {
    // Tripod Async harmonic signal beacon
    ctx.fillStyle = '#677482';
    ctx.fillRect(22, 16, 4, 22);
    ctx.fillRect(15, 36, 4, 8);
    ctx.fillRect(29, 36, 4, 8);
    ctx.fillRect(17, 32, 14, 4);
    // Amber glowing signal dome
    ctx.fillStyle = '#d99b26';
    ctx.fillRect(19, 10, 10, 7);
    ctx.fillStyle = '#ffe594';
    ctx.fillRect(21, 11, 6, 4);
    // Antenna
    ctx.fillStyle = '#b0bcc7';
    ctx.fillRect(23, 3, 2, 7);
  });

  return sprites;
}

function buildPortraits(): Record<string, string> {
  const specs: Record<
    string,
    { bg: string; coat: string; skin: string; hair: string; accent: string; visor?: boolean }
  > = {
    researcher: {
      bg: '#232b34',
      coat: '#c9c5b7',
      skin: '#d9b192',
      hair: '#3d2c22',
      accent: '#d99b26',
    },
    hazmat: {
      bg: '#242921',
      coat: '#c7a438',
      skin: '#cfa488',
      hair: '#4f3e2e',
      accent: '#3c4952',
      visor: true,
    },
    explorer: {
      bg: '#232830',
      coat: '#49635a',
      skin: '#dcb89a',
      hair: '#1d1f26',
      accent: '#c46c44',
    },
    specialist: {
      bg: '#2b2424',
      coat: '#3d4854',
      skin: '#c49678',
      hair: '#524b44',
      accent: '#8a99a8',
    },
  };

  const out: Record<string, string> = {};
  for (const [key, s] of Object.entries(specs)) {
    const [c, ctx] = makeCanvas(32, 32);
    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, 32, 32);

    // Subtle archival grid lines behind portrait
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 32; i += 8) {
      ctx.fillRect(i, 0, 1, 32);
      ctx.fillRect(0, i, 32, 1);
    }

    // Shoulders & gear coat
    ctx.fillStyle = s.coat;
    ctx.fillRect(5, 22, 22, 10);
    ctx.fillStyle = s.accent;
    ctx.fillRect(11, 22, 10, 4);
    ctx.fillRect(7, 25, 3, 5);

    if (s.visor) {
      // Yellow Async Hazmat hood & dark visor
      ctx.fillStyle = s.coat;
      ctx.fillRect(9, 6, 14, 16);
      ctx.fillStyle = '#25313a';
      ctx.fillRect(11, 10, 10, 6);
      ctx.fillStyle = '#6d8a9c';
      ctx.fillRect(12, 11, 4, 2);
      ctx.fillStyle = '#333b42';
      ctx.fillRect(13, 18, 6, 3);
    } else {
      // Neck & head
      ctx.fillStyle = s.skin;
      ctx.fillRect(13, 19, 6, 4);
      ctx.fillRect(10, 8, 12, 12);
      // Hair
      ctx.fillStyle = s.hair;
      ctx.fillRect(9, 6, 14, 5);
      ctx.fillRect(9, 9, 2, 6);
      ctx.fillRect(21, 9, 2, 6);
      // Eyes & expression
      ctx.fillStyle = '#1b1d21';
      ctx.fillRect(12, 13, 2, 2);
      ctx.fillRect(18, 13, 2, 2);
      ctx.fillStyle = '#996a54';
      ctx.fillRect(14, 17, 4, 1);
    }

    // Crisp inner frame
    ctx.strokeStyle = '#3e4957';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 32, 32);

    out[key] = c.toDataURL();
  }
  return out;
}

let cachedAtlas: TextureAtlas | null = null;

export function getTextureAtlas(): TextureAtlas {
  if (cachedAtlas) return cachedAtlas;

  const walls: Record<string, ImageData> = {};
  for (let v = 0; v < 4; v++) {
    walls[`hallways_wall_${v}`] = drawYellowWallpaper(v);
    walls[`bathhouse_wall_${v}`] = drawBathhouseWall(v);
    walls[`apartments_wall_${v}`] = drawApartmentWall(v);
    walls[`dreamcore_wall_${v}`] = drawDreamcoreWall(v);
  }

  const biomes: BiomeId[] = ['hallways', 'bathhouse', 'apartments', 'dreamcore'];
  for (const b of biomes) {
    walls[`${b}_pillar`] = drawPillarWall(b);
    walls[`${b}_door`] = drawDoorWall(b);
  }
  walls['barricade'] = drawBarricadeWall();
  walls['threshold_locked'] = drawThresholdGate(false);
  walls['threshold_unlocked'] = drawThresholdGate(true);

  cachedAtlas = {
    walls,
    sprites: buildSprites(),
    portraits: buildPortraits(),
  };
  return cachedAtlas;
}
