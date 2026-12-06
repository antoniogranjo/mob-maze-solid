import * as THREE from 'three';

function createPixelCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function makeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

// Deterministic pseudo-random for crisp PSX pixel dithering
function hash(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function addPsxNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  intensity: number,
  seed: number
) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const n = (hash(x, y, seed) - 0.5) * 2 * intensity;
      // PSX-style subtle Bayer-like quantization feel
      const bayer = ((x & 1) ^ (y & 1)) ? 3 : -3;
      d[idx] = Math.max(0, Math.min(255, d[idx] + n + bayer));
      d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + n + bayer));
      d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + n + bayer));
    }
  }
  ctx.putImageData(img, 0, 0);
}

export interface TexturePack {
  walls: Record<'helipad' | 'hangar' | 'warhead' | 'rex', THREE.CanvasTexture>;
  floors: Record<'snow' | 'hangar' | 'warhead' | 'rex', THREE.CanvasTexture>;
  ceilings: Record<'hangar' | 'warhead' | 'rex', THREE.CanvasTexture>;
  qubit: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  cardboardBox: THREE.CanvasTexture;
  exitLocked: THREE.CanvasTexture;
  exitOpen: THREE.CanvasTexture;
  snakeFace: THREE.CanvasTexture;
  snakeSuit: THREE.CanvasTexture;
  steveFace: THREE.CanvasTexture;
  steveShirt: THREE.CanvasTexture;
  garrettFace: THREE.CanvasTexture;
  garrettJacket: THREE.CanvasTexture;
  vegetaFace: THREE.CanvasTexture;
  vegetaArmor: THREE.CanvasTexture;
  alexFace: THREE.CanvasTexture;
  alexTunic: THREE.CanvasTexture;
  ninjaFace: THREE.CanvasTexture;
  ninjaArmor: THREE.CanvasTexture;
  zombieFace: THREE.CanvasTexture;
  creeperFace: THREE.CanvasTexture;
  creeperBody: THREE.CanvasTexture;
  skeletonFace: THREE.CanvasTexture;
  skeletonRibs: THREE.CanvasTexture;
  wolfFace: THREE.CanvasTexture;
  lava: THREE.CanvasTexture;
  secretDoorGlow: THREE.CanvasTexture;
}

let cachedPack: TexturePack | null = null;

export function getTextures(): TexturePack {
  if (cachedPack) return cachedPack;

  // 1. SHADOW MOSES HELIPAD WALL (Cold snowy concrete + rivets + blue-grey PSX panels + snow trim)
  const buildHelipadWall = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#4a5a68';
    ctx.fillRect(0, 0, 64, 64);
    // Horizontal concrete slabs
    for (let y = 0; y < 64; y += 16) {
      ctx.fillStyle = '#36434f';
      ctx.fillRect(0, y, 64, 2);
      ctx.fillStyle = '#5c6f7f';
      ctx.fillRect(0, y + 2, 64, 1);
    }
    // Vertical seam & bolts
    ctx.fillStyle = '#2d3843';
    ctx.fillRect(31, 0, 2, 64);
    ctx.fillStyle = '#232c35';
    for (const bx of [5, 26, 37, 58]) {
      for (const by of [6, 22, 38, 54]) {
        ctx.fillRect(bx, by, 2, 2);
      }
    }
    // Classic Shadow Moses weathered vent / stencil strip
    ctx.fillStyle = '#29343e';
    ctx.fillRect(8, 22, 18, 12);
    for (let vy = 24; vy < 33; vy += 2) {
      ctx.fillStyle = '#182028';
      ctx.fillRect(10, vy, 14, 1);
    }
    // Caution stripe near base
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = (x / 8) % 2 === 0 ? '#b89f38' : '#24292e';
      ctx.fillRect(x, 56, 8, 5);
    }
    // Snow crust at top & bottom edge
    ctx.fillStyle = '#d4e4f0';
    for (let x = 0; x < 64; x++) {
      const topH = 3 + Math.floor(hash(x, 1, 7) * 4);
      ctx.fillRect(x, 0, 1, topH);
      const botH = 2 + Math.floor(hash(x, 2, 9) * 3);
      ctx.fillRect(x, 64 - botH, 1, botH);
    }
    addPsxNoise(ctx, 64, 64, 14, 11);
    return makeTexture(c);
  };

  // 2. TANK HANGAR WALL (Steel blue-teal Shadow Moses PSX interior + hazard stripes + pipes)
  const buildHangarWall = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#3b4e57';
    ctx.fillRect(0, 0, 64, 64);
    // Steel wall panels
    ctx.fillStyle = '#4a606b';
    ctx.fillRect(2, 2, 28, 42);
    ctx.fillRect(34, 2, 28, 42);
    ctx.fillStyle = '#26343b';
    ctx.fillRect(0, 46, 64, 18);
    // Recessed conduit pipes
    ctx.fillStyle = '#5c7480';
    ctx.fillRect(0, 8, 64, 3);
    ctx.fillStyle = '#293840';
    ctx.fillRect(0, 11, 64, 2);
    // Hazard stripes
    for (let x = -16; x < 80; x += 8) {
      ctx.fillStyle = '#c8a832';
      ctx.beginPath();
      ctx.moveTo(x, 48);
      ctx.lineTo(x + 4, 48);
      ctx.lineTo(x + 1, 55);
      ctx.lineTo(x - 3, 55);
      ctx.closePath();
      ctx.fill();
    }
    // Small glowing blue status LED
    ctx.fillStyle = '#1b262c';
    ctx.fillRect(44, 18, 10, 14);
    ctx.fillStyle = '#4ad8c9';
    ctx.fillRect(46, 20, 6, 3);
    ctx.fillStyle = '#d9483b';
    ctx.fillRect(46, 25, 2, 2);
    addPsxNoise(ctx, 64, 64, 13, 22);
    return makeTexture(c);
  };

  // 3. NUCLEAR WARHEAD STORAGE WALL (Olive-drab military steel + radiation yellow accents + heavy seams)
  const buildWarheadWall = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#38463e';
    ctx.fillRect(0, 0, 64, 64);
    // Heavy armor plates
    ctx.fillStyle = '#46574d';
    ctx.fillRect(3, 3, 58, 25);
    ctx.fillRect(3, 32, 27, 29);
    ctx.fillRect(34, 32, 27, 29);
    // Rivets
    ctx.fillStyle = '#232e28';
    for (let x = 6; x <= 58; x += 10) {
      ctx.fillRect(x, 5, 2, 2);
      ctx.fillRect(x, 24, 2, 2);
    }
    // Radiation / caution placard
    ctx.fillStyle = '#d6b436';
    ctx.fillRect(24, 10, 16, 12);
    ctx.fillStyle = '#1b211d';
    ctx.fillRect(26, 12, 12, 8);
    ctx.fillStyle = '#e5c644';
    ctx.fillRect(30, 14, 4, 4);
    // Vent louvers bottom right
    for (let y = 37; y < 56; y += 3) {
      ctx.fillStyle = '#1e2722';
      ctx.fillRect(38, y, 19, 2);
    }
    addPsxNoise(ctx, 64, 64, 14, 33);
    return makeTexture(c);
  };

  // 4. UNDERGROUND REX HANGAR WALL (Dark industrial gunmetal + crimson alert conduits)
  const buildRexWall = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#2c2930';
    ctx.fillRect(0, 0, 64, 64);
    // Ribbed blast plating
    for (let x = 0; x < 64; x += 16) {
      ctx.fillStyle = '#3b3640';
      ctx.fillRect(x + 2, 2, 12, 60);
      ctx.fillStyle = '#1c1920';
      ctx.fillRect(x, 0, 2, 64);
    }
    // Horizontal steel beam + red alert light bar
    ctx.fillStyle = '#1f1c24';
    ctx.fillRect(0, 26, 64, 12);
    ctx.fillStyle = '#cc2936';
    ctx.fillRect(4, 30, 24, 4);
    ctx.fillRect(36, 30, 24, 4);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(6, 31, 20, 2);
    ctx.fillRect(38, 31, 20, 2);
    // Hazard base
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = (x / 8) % 2 === 0 ? '#a83333' : '#1b181f';
      ctx.fillRect(x, 57, 8, 7);
    }
    addPsxNoise(ctx, 64, 64, 14, 44);
    return makeTexture(c);
  };

  // FLOORS
  const buildSnowFloor = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#b9ccd9';
    ctx.fillRect(0, 0, 64, 64);
    // Faint concrete tiles peeking through snow
    ctx.fillStyle = '#8fa4b3';
    ctx.fillRect(0, 31, 64, 2);
    ctx.fillRect(31, 0, 2, 64);
    // Snow drifts / footprints texture
    for (let i = 0; i < 180; i++) {
      const x = Math.floor(hash(i, 1, 51) * 64);
      const y = Math.floor(hash(i, 2, 51) * 64);
      ctx.fillStyle = i % 3 === 0 ? '#dbe8f2' : '#9bb1c0';
      ctx.fillRect(x, y, 3, 2);
    }
    addPsxNoise(ctx, 64, 64, 12, 52);
    return makeTexture(c);
  };

  const buildHangarFloor = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#2d3a42';
    ctx.fillRect(0, 0, 64, 64);
    // Metal grating grid
    ctx.fillStyle = '#212b31';
    for (let i = 0; i < 64; i += 8) {
      ctx.fillRect(i, 0, 1, 64);
      ctx.fillRect(0, i, 64, 1);
    }
    // Diamond tread dots
    ctx.fillStyle = '#40525c';
    for (let y = 3; y < 64; y += 8) {
      for (let x = 3; x < 64; x += 8) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Yellow walkway line
    ctx.fillStyle = '#8f7d32';
    ctx.fillRect(0, 0, 64, 2);
    addPsxNoise(ctx, 64, 64, 10, 61);
    return makeTexture(c);
  };

  const buildWarheadFloor = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#29332d';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#344139';
    ctx.fillRect(2, 2, 28, 28);
    ctx.fillRect(34, 34, 28, 28);
    ctx.fillStyle = '#1e2621';
    ctx.fillRect(0, 31, 64, 2);
    ctx.fillRect(31, 0, 2, 64);
    addPsxNoise(ctx, 64, 64, 11, 71);
    return makeTexture(c);
  };

  const buildRexFloor = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#1e1b22';
    ctx.fillRect(0, 0, 64, 64);
    // Industrial steel grates with subtle crimson reactor underglow
    for (let y = 4; y < 64; y += 16) {
      for (let x = 4; x < 64; x += 16) {
        ctx.fillStyle = '#3a1a20';
        ctx.fillRect(x, y, 10, 10);
        ctx.fillStyle = '#2b2730';
        ctx.fillRect(x + 2, y, 2, 10);
        ctx.fillRect(x + 6, y, 2, 10);
        ctx.fillRect(x, y + 4, 10, 2);
      }
    }
    addPsxNoise(ctx, 64, 64, 10, 81);
    return makeTexture(c);
  };

  // CEILINGS
  const buildCeiling = (base: string, light: string, seed: number) => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#14191e';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillRect(0, 60, 64, 4);
    ctx.fillRect(0, 0, 4, 64);
    ctx.fillRect(60, 0, 4, 64);
    // Fluorescent light strip
    ctx.fillStyle = '#1c242b';
    ctx.fillRect(14, 26, 36, 12);
    ctx.fillStyle = light;
    ctx.fillRect(16, 28, 32, 8);
    addPsxNoise(ctx, 64, 64, 10, seed);
    return makeTexture(c);
  };

  // QUBIT (Glowing purple crystalline quantum cube!)
  const buildQubit = () => {
    const [c, ctx] = createPixelCanvas(32, 32);
    ctx.fillStyle = '#5a189a';
    ctx.fillRect(0, 0, 32, 32);
    // Bright neon violet border
    ctx.fillStyle = '#c77dff';
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillRect(0, 30, 32, 2);
    ctx.fillRect(0, 0, 2, 32);
    ctx.fillRect(30, 0, 2, 32);
    // Inner glowing quantum glyph
    ctx.fillStyle = '#7b2cbf';
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = '#e0aaff';
    ctx.fillRect(10, 10, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 13, 6, 6);
    // Circuit traces
    ctx.fillStyle = '#9d4edd';
    ctx.fillRect(15, 2, 2, 8);
    ctx.fillRect(15, 22, 2, 8);
    ctx.fillRect(2, 15, 8, 2);
    ctx.fillRect(22, 15, 8, 2);
    return makeTexture(c);
  };

  // MILITARY CRATE
  const buildCrate = () => {
    const [c, ctx] = createPixelCanvas(32, 32);
    ctx.fillStyle = '#4c5b43';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#364230';
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillRect(0, 29, 32, 3);
    ctx.fillRect(0, 0, 3, 32);
    ctx.fillRect(29, 0, 3, 32);
    ctx.fillRect(3, 14, 26, 3);
    ctx.fillStyle = '#c9b449';
    ctx.fillRect(8, 7, 16, 4);
    addPsxNoise(ctx, 32, 32, 12, 91);
    return makeTexture(c);
  };

  // ICONIC MGS CARDBOARD BOX
  const buildCardboardBox = () => {
    const [c, ctx] = createPixelCanvas(32, 32);
    ctx.fillStyle = '#b58b55';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#9c7442';
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillRect(0, 30, 32, 2);
    ctx.fillRect(0, 15, 32, 2);
    // Tape strip
    ctx.fillStyle = '#d1ae77';
    ctx.fillRect(13, 0, 6, 32);
    // Stencil mark ("THE ORANGE" tribute pixel stripes)
    ctx.fillStyle = '#3b2c1a';
    ctx.fillRect(4, 6, 8, 2);
    ctx.fillRect(4, 10, 6, 2);
    ctx.fillRect(20, 20, 8, 5);
    addPsxNoise(ctx, 32, 32, 10, 95);
    return makeTexture(c);
  };

  // EXIT BLAST DOORS
  const buildExitDoor = (unlocked: boolean) => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.fillStyle = '#242c33';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = unlocked ? '#10b981' : '#dc2626';
    ctx.fillRect(6, 6, 52, 52);
    ctx.fillStyle = unlocked ? '#064e3b' : '#450a0a';
    ctx.fillRect(10, 10, 44, 44);
    // Chevron / door split
    ctx.fillStyle = unlocked ? '#34d399' : '#ef4444';
    ctx.fillRect(30, 10, 4, 44);
    ctx.fillRect(16, 24, 32, 16);
    ctx.fillStyle = unlocked ? '#ecfdf5' : '#fecaca';
    ctx.fillRect(20, 28, 24, 8);
    addPsxNoise(ctx, 64, 64, 10, unlocked ? 102 : 101);
    return makeTexture(c);
  };

  // SOLID SNAKE (MGS1 PSX MINECRAFT STYLE) FACE
  const buildSnakeFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    // Skin base (PSX warm tan)
    ctx.fillStyle = '#d9a984';
    ctx.fillRect(0, 0, 16, 16);
    // Hair top (brown mullet top)
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(0, 0, 16, 3);
    ctx.fillRect(0, 3, 2, 3);
    ctx.fillRect(14, 3, 2, 3);
    // ICONIC BANDANA across forehead!
    ctx.fillStyle = '#3a4a5e';
    ctx.fillRect(0, 3, 16, 3);
    ctx.fillStyle = '#536882';
    ctx.fillRect(0, 4, 16, 1);
    // Heavy PSX shadowed eyebrows (no super detailed eyes — true MGS PSX + Minecraft!)
    ctx.fillStyle = '#3b281c';
    ctx.fillRect(2, 7, 5, 1);
    ctx.fillRect(9, 7, 5, 1);
    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 8, 3, 2);
    ctx.fillRect(10, 8, 3, 2);
    ctx.fillStyle = '#1f2d3d';
    ctx.fillRect(4, 8, 2, 2);
    ctx.fillRect(10, 8, 2, 2);
    // Nose bridge shadow
    ctx.fillStyle = '#b98863';
    ctx.fillRect(7, 8, 2, 3);
    // Stubble jaw & stern mouth
    ctx.fillStyle = '#b38361';
    ctx.fillRect(2, 12, 12, 4);
    ctx.fillStyle = '#6b4936';
    ctx.fillRect(5, 13, 6, 1);
    return makeTexture(c);
  };

  // SOLID SNAKE SNEAKING SUIT CHEST
  const buildSnakeSuit = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    // Light grey sneaking suit torso
    ctx.fillStyle = '#7b8794';
    ctx.fillRect(0, 0, 16, 16);
    // Dark navy tactical vest chest plates (classic MGS1 Shadow Moses suit!)
    ctx.fillStyle = '#253240';
    ctx.fillRect(1, 1, 14, 9);
    ctx.fillStyle = '#334659';
    ctx.fillRect(2, 2, 5, 6);
    ctx.fillRect(9, 2, 5, 6);
    // Center zipper & collar
    ctx.fillStyle = '#18212b';
    ctx.fillRect(7, 0, 2, 16);
    // Tactical belt & pouches
    ctx.fillStyle = '#1e252c';
    ctx.fillRect(0, 12, 16, 3);
    ctx.fillStyle = '#4e5d6c';
    ctx.fillRect(2, 12, 3, 3);
    ctx.fillRect(11, 12, 3, 3);
    ctx.fillStyle = '#a3b1bf';
    ctx.fillRect(7, 12, 2, 2);
    return makeTexture(c);
  };

  // STEVE (Classic Minecraft)
  const buildSteveFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#c4906e';
    ctx.fillRect(0, 0, 16, 16);
    // Classic brown hair
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillRect(0, 4, 2, 2);
    ctx.fillRect(14, 4, 2, 2);
    // Classic white + indigo eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 8, 2, 2);
    ctx.fillRect(12, 8, 2, 2);
    ctx.fillStyle = '#4c3ca8';
    ctx.fillRect(4, 8, 2, 2);
    ctx.fillRect(10, 8, 2, 2);
    // Nose
    ctx.fillStyle = '#a67456';
    ctx.fillRect(6, 10, 4, 2);
    // Classic Steve goatee/smile
    ctx.fillStyle = '#5c3824';
    ctx.fillRect(4, 12, 2, 4);
    ctx.fillRect(10, 12, 2, 4);
    ctx.fillRect(6, 14, 4, 2);
    ctx.fillStyle = '#8c5a40';
    ctx.fillRect(6, 12, 4, 2);
    return makeTexture(c);
  };

  const buildSteveShirt = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#00a8a8';
    ctx.fillRect(0, 0, 16, 16);
    // Collar V-neck skin pixel
    ctx.fillStyle = '#c4906e';
    ctx.fillRect(6, 0, 4, 2);
    // Subtle cyan shading
    ctx.fillStyle = '#008c8c';
    ctx.fillRect(0, 13, 16, 3);
    ctx.fillRect(0, 0, 2, 16);
    ctx.fillRect(14, 0, 2, 16);
    return makeTexture(c);
  };

  // EL BASURERO (Garrett "The Garbage Man" Garrison — A Minecraft Movie!)
  const buildGarrettFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#d49d7a';
    ctx.fillRect(0, 0, 16, 16);
    // Long tousled brown/sun-streaked hair framing face
    ctx.fillStyle = '#4a311e';
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillRect(0, 4, 2, 12);
    ctx.fillRect(14, 4, 2, 12);
    ctx.fillStyle = '#6e4b2e';
    ctx.fillRect(3, 1, 4, 2);
    ctx.fillRect(10, 2, 3, 2);
    // 80s rockstar eyes & thick brows
    ctx.fillStyle = '#332014';
    ctx.fillRect(3, 6, 4, 1);
    ctx.fillRect(9, 6, 4, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 7, 3, 2);
    ctx.fillRect(10, 7, 3, 2);
    ctx.fillStyle = '#2c221b';
    ctx.fillRect(4, 7, 2, 2);
    ctx.fillRect(10, 7, 2, 2);
    // Full rugged mustache & beard!
    ctx.fillStyle = '#3d2718';
    ctx.fillRect(2, 11, 12, 5);
    ctx.fillStyle = '#573923';
    ctx.fillRect(4, 11, 8, 2);
    // Grin inside beard
    ctx.fillStyle = '#c9886b';
    ctx.fillRect(6, 13, 4, 1);
    return makeTexture(c);
  };

  const buildGarrettJacket = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    // Iconic 80s PINK leather jacket (open over dark rock graphic tee!)
    ctx.fillStyle = '#e64d94';
    ctx.fillRect(0, 0, 16, 16);
    // Jacket lapels & brighter pink highlights
    ctx.fillStyle = '#ff7eb6';
    ctx.fillRect(1, 1, 3, 13);
    ctx.fillRect(12, 1, 3, 13);
    // Dark rock shirt in center
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(5, 0, 6, 16);
    // Retro 80s lightning/cube print on shirt
    ctx.fillStyle = '#facc15';
    ctx.fillRect(7, 4, 2, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(6, 7, 4, 2);
    // Metallic studs / fringe bottom
    ctx.fillStyle = '#cbd5e1';
    for (let y = 3; y <= 12; y += 3) {
      ctx.fillRect(4, y, 1, 1);
      ctx.fillRect(11, y, 1, 1);
    }
    return makeTexture(c);
  };

  // VEGETA (Dragon Ball Z — Android / Cell Saga Battle Armor!)
  const buildVegetaFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#f0c29e';
    ctx.fillRect(0, 0, 16, 16);
    // Iconic Widow's Peak black hairline!
    ctx.fillStyle = '#111217';
    ctx.fillRect(0, 0, 16, 3);
    ctx.fillRect(0, 3, 3, 2);
    ctx.fillRect(13, 3, 3, 2);
    ctx.fillRect(6, 3, 4, 2);
    ctx.fillRect(7, 5, 2, 1);
    // Fierce angled Saiyan eyebrows
    ctx.fillStyle = '#111217';
    ctx.fillRect(2, 6, 4, 1);
    ctx.fillRect(5, 7, 2, 1);
    ctx.fillRect(10, 6, 4, 1);
    ctx.fillRect(9, 7, 2, 1);
    // Intense sharp Saiyan eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 8, 4, 2);
    ctx.fillRect(10, 8, 4, 2);
    ctx.fillStyle = '#111217';
    ctx.fillRect(4, 8, 2, 2);
    ctx.fillRect(10, 8, 2, 2);
    // Stern smirk/scowl
    ctx.fillStyle = '#9e6c4f';
    ctx.fillRect(5, 13, 6, 1);
    return makeTexture(c);
  };

  const buildVegetaArmor = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    // Royal blue Saiyan bodysuit base
    ctx.fillStyle = '#19378a';
    ctx.fillRect(0, 0, 16, 16);
    // Sleeveless WHITE Cell-Saga Battle Armor vest (NO shoulder pads!)
    ctx.fillStyle = '#edf2f7';
    ctx.fillRect(2, 1, 12, 13);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(2, 1, 1, 13);
    ctx.fillRect(13, 1, 1, 13);
    // Golden-yellow chest straps & ribbed armor plates (exact Android/Cell saga look!)
    ctx.fillStyle = '#eab308';
    ctx.fillRect(3, 0, 2, 4);
    ctx.fillRect(11, 0, 2, 4);
    // Golden horizontal armor ribs across chest & waist
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(3, 5, 10, 2);
    ctx.fillRect(3, 9, 10, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(3, 5, 10, 1);
    ctx.fillRect(3, 9, 10, 1);
    // Center armor seam
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(7, 3, 2, 10);
    return makeTexture(c);
  };

  // ALEX (Classic Minecraft)
  const buildAlexFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#e6ba97';
    ctx.fillRect(0, 0, 16, 16);
    // Iconic orange-ginger hair bangs
    ctx.fillStyle = '#cf6523';
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillRect(0, 4, 4, 2);
    ctx.fillRect(0, 6, 2, 4);
    ctx.fillRect(14, 4, 2, 4);
    ctx.fillStyle = '#e67e22';
    ctx.fillRect(2, 1, 5, 2);
    ctx.fillRect(10, 2, 4, 2);
    // Bright green Alex eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 8, 2, 2);
    ctx.fillRect(12, 8, 2, 2);
    ctx.fillStyle = '#2d8a3e';
    ctx.fillRect(4, 8, 2, 2);
    ctx.fillRect(10, 8, 2, 2);
    // Soft smile
    ctx.fillStyle = '#c4836e';
    ctx.fillRect(6, 12, 4, 2);
    return makeTexture(c);
  };

  const buildAlexTunic = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#5ea338';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#74bd48';
    ctx.fillRect(2, 2, 12, 9);
    // Neckline
    ctx.fillStyle = '#e6ba97';
    ctx.fillRect(6, 0, 4, 2);
    // Brown belt with buckle
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(0, 11, 16, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(7, 11, 2, 3);
    return makeTexture(c);
  };

  // CYBORG NINJA (Gray Fox — Metal Gear Solid PSX!)
  const buildNinjaFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    // Metallic pale steel-white helmet faceplate
    ctx.fillStyle = '#aeb9c4';
    ctx.fillRect(0, 0, 16, 16);
    // Dark cybernetic seams / jaw vent
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 13, 16, 3);
    ctx.fillRect(2, 4, 12, 6);
    // Diagonal helmet plate edges
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(1, 2, 14, 2);
    ctx.fillRect(2, 10, 12, 3);
    // ICONIC GLOWING CRIMSON SINGLE CYCLOPS VISOR EYE!
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(5, 5, 6, 4);
    ctx.fillStyle = '#ff2222';
    ctx.fillRect(6, 6, 4, 2);
    ctx.fillStyle = '#ffaaaa';
    ctx.fillRect(7, 6, 2, 1);
    // Chin vents
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(5, 11, 6, 1);
    ctx.fillRect(6, 13, 4, 1);
    return makeTexture(c);
  };

  const buildNinjaArmor = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    // Dark synthetic muscle undersuit
    ctx.fillStyle = '#293542';
    ctx.fillRect(0, 0, 16, 16);
    // Blue-grey metallic chest exoskeleton plates
    ctx.fillStyle = '#5c7287';
    ctx.fillRect(1, 1, 14, 7);
    // Iconic MGS PSX ORANGE armored chest / rib accents!
    ctx.fillStyle = '#d96b27';
    ctx.fillRect(2, 2, 5, 4);
    ctx.fillRect(9, 2, 5, 4);
    ctx.fillRect(6, 8, 4, 5);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(3, 3, 3, 1);
    ctx.fillRect(10, 3, 3, 1);
    // Central spine/core line
    ctx.fillStyle = '#1a222b';
    ctx.fillRect(7, 0, 2, 16);
    // Waist belt
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 13, 16, 3);
    return makeTexture(c);
  };

  // MINECRAFT ZOMBIE FACE
  const buildZombieFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#4f7a3e';
    ctx.fillRect(0, 0, 16, 16);
    // Mottled green pixels
    for (let y = 0; y < 16; y += 2) {
      for (let x = 0; x < 16; x += 2) {
        if (hash(x, y, 201) > 0.65) {
          ctx.fillStyle = '#3f6431';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    // Dark hair top
    ctx.fillStyle = '#2f4d24';
    ctx.fillRect(0, 0, 16, 3);
    // Classic hollow dark eyes
    ctx.fillStyle = '#141d11';
    ctx.fillRect(2, 7, 4, 2);
    ctx.fillRect(10, 7, 4, 2);
    // Nose & mouth
    ctx.fillStyle = '#335227';
    ctx.fillRect(6, 9, 4, 2);
    ctx.fillStyle = '#1e3317';
    ctx.fillRect(5, 12, 6, 2);
    return makeTexture(c);
  };

  // MINECRAFT CREEPER FACE & BODY
  const buildCreeperBody = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    const palette = ['#48a83b', '#5bc24c', '#3c9131', '#75d665', '#2e7525'];
    for (let y = 0; y < 16; y += 2) {
      for (let x = 0; x < 16; x += 2) {
        ctx.fillStyle = palette[Math.floor(hash(x, y, 301) * palette.length)];
        ctx.fillRect(x, y, 2, 2);
      }
    }
    return makeTexture(c);
  };

  const buildCreeperFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    const palette = ['#48a83b', '#5bc24c', '#3c9131', '#75d665'];
    for (let y = 0; y < 16; y += 2) {
      for (let x = 0; x < 16; x += 2) {
        ctx.fillStyle = palette[Math.floor(hash(x, y, 302) * palette.length)];
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Iconic Creeper black face!
    ctx.fillStyle = '#0c120b';
    ctx.fillRect(2, 3, 4, 4);
    ctx.fillRect(10, 3, 4, 4);
    ctx.fillRect(6, 7, 4, 4);
    ctx.fillRect(4, 9, 8, 4);
    ctx.fillRect(4, 13, 2, 2);
    ctx.fillRect(10, 13, 2, 2);
    return makeTexture(c);
  };

  // MINECRAFT SKELETON FACE & RIBS
  const buildSkeletonFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#d8d8d4';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 2) {
      for (let x = 0; x < 16; x += 2) {
        if (hash(x, y, 401) > 0.7) {
          ctx.fillStyle = '#c0c0ba';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    ctx.fillStyle = '#222222';
    ctx.fillRect(2, 7, 4, 2);
    ctx.fillRect(10, 7, 4, 2);
    ctx.fillStyle = '#666662';
    ctx.fillRect(6, 9, 4, 2);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(2, 12, 12, 2);
    return makeTexture(c);
  };

  const buildSkeletonRibs = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#262626';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#d4d4ce';
    ctx.fillRect(7, 0, 2, 16);
    for (let y = 2; y <= 12; y += 3) {
      ctx.fillRect(2, y, 12, 2);
    }
    return makeTexture(c);
  };

  // MINECRAFT TAMED WOLF FACE
  const buildWolfFace = () => {
    const [c, ctx] = createPixelCanvas(16, 16);
    ctx.fillStyle = '#d4d4d0';
    ctx.fillRect(0, 0, 16, 16);
    // Grey forehead fur
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, 16, 6);
    ctx.fillRect(5, 6, 6, 2);
    // Friendly Minecraft tamed wolf eyes (white + dark pupil)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 7, 3, 2);
    ctx.fillRect(11, 7, 3, 2);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(3, 7, 2, 2);
    ctx.fillRect(11, 7, 2, 2);
    // Snout & black nose
    ctx.fillStyle = '#e5e5e0';
    ctx.fillRect(4, 10, 8, 6);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(6, 10, 4, 2);
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(6, 13, 4, 1);
    return makeTexture(c);
  };

  // MINECRAFT PIXELATED LAVA
  const buildLava = () => {
    const [c, ctx] = createPixelCanvas(32, 32);
    const palette = ['#dc2626', '#ea580c', '#f97316', '#facc15', '#fef08a', '#991b1b'];
    for (let y = 0; y < 32; y += 2) {
      for (let x = 0; x < 32; x += 2) {
        const v = hash(x, y, 505);
        const idx = v > 0.88 ? 4 : v > 0.7 ? 3 : v > 0.45 ? 2 : v > 0.2 ? 1 : v > 0.08 ? 0 : 5;
        ctx.fillStyle = palette[idx];
        ctx.fillRect(x, y, 2, 2);
      }
    }
    return makeTexture(c);
  };

  // SECRET DOOR SHIMMER OVERLAY (golden-cyan glowing hidden door glyph)
  const buildSecretDoorGlow = () => {
    const [c, ctx] = createPixelCanvas(64, 64);
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 56, 56);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 10, 40, 48);
    // Door seam & glowing keyhole diamond
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.fillRect(14, 12, 36, 44);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(30, 12, 4, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(26, 28, 12, 12);
    return makeTexture(c);
  };

  cachedPack = {
    walls: {
      helipad: buildHelipadWall(),
      hangar: buildHangarWall(),
      warhead: buildWarheadWall(),
      rex: buildRexWall()
    },
    floors: {
      snow: buildSnowFloor(),
      hangar: buildHangarFloor(),
      warhead: buildWarheadFloor(),
      rex: buildRexFloor()
    },
    ceilings: {
      hangar: buildCeiling('#232e35', '#bfefff', 111),
      warhead: buildCeiling('#222b25', '#e8f5b8', 112),
      rex: buildCeiling('#1d1820', '#ff6e6e', 113)
    },
    qubit: buildQubit(),
    crate: buildCrate(),
    cardboardBox: buildCardboardBox(),
    exitLocked: buildExitDoor(false),
    exitOpen: buildExitDoor(true),
    snakeFace: buildSnakeFace(),
    snakeSuit: buildSnakeSuit(),
    steveFace: buildSteveFace(),
    steveShirt: buildSteveShirt(),
    garrettFace: buildGarrettFace(),
    garrettJacket: buildGarrettJacket(),
    vegetaFace: buildVegetaFace(),
    vegetaArmor: buildVegetaArmor(),
    alexFace: buildAlexFace(),
    alexTunic: buildAlexTunic(),
    ninjaFace: buildNinjaFace(),
    ninjaArmor: buildNinjaArmor(),
    zombieFace: buildZombieFace(),
    creeperFace: buildCreeperFace(),
    creeperBody: buildCreeperBody(),
    skeletonFace: buildSkeletonFace(),
    skeletonRibs: buildSkeletonRibs(),
    wolfFace: buildWolfFace(),
    lava: buildLava(),
    secretDoorGlow: buildSecretDoorGlow()
  };

  return cachedPack;
}
