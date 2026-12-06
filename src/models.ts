import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { getTextures } from './textures';
import { CharacterId, EnemyType, PickupType } from './types';

export interface AnimatedHumanoid {
  root: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  bandanaTails?: THREE.Group;
  rightHandMount?: THREE.Group;
  alertBadge?: THREE.Sprite;
  materials: THREE.MeshLambertMaterial[];
}

function makeAlertSprite(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ff2222';
  ctx.fillRect(24, 6, 16, 36);
  ctx.fillRect(24, 48, 16, 12);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 6, 16, 36);
  ctx.strokeRect(24, 48, 16, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.75, 0.75, 1);
  sprite.position.set(0, 2.35, 0);
  sprite.visible = false;
  return sprite;
}

// Real 3D Minecraft Diamond Sword loader (OBJ + Diffuse.png texture, cached & cloned)
let diamondSwordPromise: Promise<THREE.Group> | null = null;

function loadDiamondSwordTemplate(): Promise<THREE.Group> {
  if (diamondSwordPromise) return diamondSwordPromise;

  diamondSwordPromise = new Promise((resolve, reject) => {
    const texLoader = new THREE.TextureLoader();
    const swordTex = texLoader.load('./models/diamond-sword/Diffuse.png');
    swordTex.magFilter = THREE.NearestFilter;
    swordTex.minFilter = THREE.NearestFilter;
    swordTex.generateMipmaps = false;
    swordTex.colorSpace = THREE.SRGBColorSpace;

    const swordMat = new THREE.MeshLambertMaterial({
      map: swordTex,
      emissive: 0x07262b,
      emissiveIntensity: 0.55
    });

    // Align diagonal XZ OBJ -> upright +Y blade, X crossguard width, Z thickness, grip at origin
    const s2 = Math.SQRT1_2;
    const orient = new THREE.Matrix4().set(
      s2, 0, -s2, 0,
      -s2, 0, -s2, 0,
      0, 1, 0, 0,
      0, 0, 0, 1
    );
    const scaleMat = new THREE.Matrix4().makeScale(0.025, 0.025, 0.025);
    const shiftMat = new THREE.Matrix4().makeTranslation(0, 0.37, 0);
    const transform = new THREE.Matrix4().multiplyMatrices(shiftMat, scaleMat).multiply(orient);

    const objLoader = new OBJLoader();
    objLoader.load(
      './models/diamond-sword/DiamondSword.obj',
      (obj) => {
        obj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.geometry.applyMatrix4(transform);
            mesh.geometry.computeVertexNormals();
            mesh.material = swordMat;
          }
        });
        resolve(obj);
      },
      undefined,
      (err) => reject(err)
    );
  });

  return diamondSwordPromise;
}

// Minecraft Diamond Sword (uses uploaded 3D OBJ model + Diffuse.png texture!)
export function createSwordMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();

  // Lightweight placeholder shown briefly until OBJ resolves
  const placeholder = new THREE.Group();
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0x4ee8e8, emissive: 0x0b3b42 });
  const guardMat = new THREE.MeshLambertMaterial({ color: 0x164e54 });
  const gripMat = new THREE.MeshLambertMaterial({ color: 0x4a3423 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.05), bladeMat);
  blade.position.y = 0.52;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.09), guardMat);
  guard.position.y = 0.14;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), gripMat);
  placeholder.add(blade, guard, grip);
  g.add(placeholder);

  loadDiamondSwordTemplate()
    .then((template) => {
      g.remove(placeholder);
      g.add(template.clone(true));
    })
    .catch(() => {
      // Keep fallback voxel sword if OBJ fails to load
    });

  g.scale.setScalar(scale);
  return g;
}

// Iconic MGS PSX SOCOM MK23 Pistol (Voxel style with Silencer + LAM Laser Module!)
export function createSocomMesh(scale = 1): { group: THREE.Group; muzzle: THREE.Object3D; laser: THREE.Mesh } {
  const g = new THREE.Group();
  const gunMetal = new THREE.MeshLambertMaterial({ color: 0x2a2f36 });
  const slideMat = new THREE.MeshLambertMaterial({ color: 0x3f4752 });
  const gripMat = new THREE.MeshLambertMaterial({ color: 0x1a1d22 });
  const silencerMat = new THREE.MeshLambertMaterial({ color: 0x22262c });
  const lamMat = new THREE.MeshLambertMaterial({ color: 0x353c45 });

  // Slide (points along +Z by default, caller orients it)
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.44), slideMat);
  slide.position.set(0, 0.12, 0.12);
  g.add(slide);

  // Lower frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.36), gunMetal);
  frame.position.set(0, 0.04, 0.09);
  g.add(frame);

  // Silencer (SOCOM iconic blocky suppressor)
  const silencer = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.34), silencerMat);
  silencer.position.set(0, 0.115, 0.5);
  g.add(silencer);

  // LAM (Laser Aiming Module under barrel!)
  const lam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.085, 0.2), lamMat);
  lam.position.set(0, -0.02, 0.2);
  g.add(lam);

  // Red laser emitter lens
  const lens = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.035, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xff2233 })
  );
  lens.position.set(0, -0.02, 0.31);
  g.add(lens);

  // Grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.24, 0.13), gripMat);
  grip.position.set(0, -0.06, -0.06);
  grip.rotation.x = -0.22;
  g.add(grip);

  // Muzzle point
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.115, 0.69);
  g.add(muzzle);

  // Red laser beam (visible when aiming or active!)
  const laserGeo = new THREE.BoxGeometry(0.012, 0.012, 16);
  laserGeo.translate(0, 0, 8);
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0xff1e2d,
    transparent: true,
    opacity: 0.65
  });
  const laser = new THREE.Mesh(laserGeo, laserMat);
  laser.position.set(0, -0.02, 0.32);
  laser.visible = false;
  g.add(laser);

  g.scale.setScalar(scale);
  return { group: g, muzzle, laser };
}

// Tactical Grenade (more damage than SOCOM!)
export function createGrenadeMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.18),
    new THREE.MeshLambertMaterial({ color: 0x365314, emissive: 0x1a2e05 })
  );
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.195, 0.05, 0.195),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  const fuse = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.08, 0.08),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
  );
  fuse.position.y = 0.14;
  const pin = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.03, 0.03),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  pin.position.set(0.06, 0.15, 0);
  g.add(body, band, fuse, pin);
  g.scale.setScalar(scale);
  return g;
}

// MINECRAFT TAMED WOLF (Loyal Pet Companion!) — faces +Z
export interface WolfRig {
  root: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[];
  materials: THREE.MeshLambertMaterial[];
}

export function createWolfModel(): WolfRig {
  const tex = getTextures();
  const root = new THREE.Group();
  const materials: THREE.MeshLambertMaterial[] = [];
  const reg = (m: THREE.MeshLambertMaterial) => {
    materials.push(m);
    return m;
  };

  const furLight = reg(new THREE.MeshLambertMaterial({ color: 0xd6d6d2 }));
  const furGrey = reg(new THREE.MeshLambertMaterial({ color: 0x9ca3af }));
  const collarRed = reg(new THREE.MeshLambertMaterial({ color: 0xef4444, emissive: 0x450a0a }));
  const faceMat = reg(new THREE.MeshLambertMaterial({ map: tex.wolfFace }));

  // Fluffy upper chest / mane
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.36), furGrey);
  mane.position.set(0, 0.52, 0.18);
  root.add(mane);

  // Rear body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.48), furLight);
  body.position.set(0, 0.5, -0.22);
  root.add(body);

  // Iconic Minecraft Tamed RED COLLAR!
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.1), collarRed);
  collar.position.set(0, 0.54, 0.38);
  root.add(collar);

  // Head + Snout + Pointy Ears
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.42);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.36), [
    furLight, furLight, furGrey, furLight, faceMat, furGrey
  ]);
  headBox.position.set(0, 0.04, 0.16);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), furLight);
  snout.position.set(0, -0.05, 0.4);
  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.06, 0.04),
    reg(new THREE.MeshLambertMaterial({ color: 0x18181b }))
  );
  nose.position.set(0, -0.01, 0.49);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.07), furGrey);
  earL.position.set(0.12, 0.27, 0.1);
  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.07), furGrey);
  earR.position.set(-0.12, 0.27, 0.1);
  head.add(headBox, snout, nose, earL, earR);
  root.add(head);

  // Wagging Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.56, -0.44);
  const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.42), furGrey);
  tailMesh.position.set(0, 0, -0.2);
  tailMesh.rotation.x = 0.25;
  tail.add(tailMesh);
  root.add(tail);

  // 4 Animated Paws
  const legCoords: [number, number][] = [
    [0.12, 0.24],
    [-0.12, 0.24],
    [0.11, -0.34],
    [-0.11, -0.34]
  ];
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.36, lz);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.12), furLight);
    paw.position.y = -0.18;
    leg.add(paw);
    root.add(leg);
    legs.push(leg);
  }

  return { root, head, tail, legs, materials };
}

// FLOOR LAVA TRAP (Hidden unless Trap Detector is active or player falls in! Jumpable!)
export interface LavaTrapRig {
  group: THREE.Group;
  cover: THREE.Mesh;
  lavaMesh: THREE.Mesh;
  warningFrame: THREE.Mesh;
}

export function createLavaTrapMesh(floorTexture: THREE.Texture): LavaTrapRig {
  const tex = getTextures();
  const group = new THREE.Group();

  // Camouflaged floor trapdoor cover (matches the phase floor so it's hidden without Trap Detector!)
  const coverMat = new THREE.MeshLambertMaterial({ map: floorTexture });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.05, 1.62), coverMat);
  cover.position.y = 0.026;
  group.add(cover);

  // Glowing Minecraft Lava pit underneath (revealed when Trap Detector is ON or trap opens!)
  const lavaMat = new THREE.MeshBasicMaterial({ map: tex.lava });
  const lavaMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.56), lavaMat);
  lavaMesh.rotation.x = -Math.PI / 2;
  lavaMesh.position.y = 0.055;
  lavaMesh.visible = false;
  group.add(lavaMesh);

  // Bright red/orange holographic warning border when Trap Detector is active
  const warningFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.08, 1.74),
    new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      wireframe: true,
      transparent: true,
      opacity: 0.92
    })
  );
  warningFrame.position.y = 0.07;
  warningFrame.visible = false;
  group.add(warningFrame);

  return { group, cover, lavaMesh, warningFrame };
}

// SECRET WALL DOOR (Matches wall; shimmers 1x every 4s without detector, always glowing with Secret Detector!)
export interface SecretDoorRig {
  group: THREE.Group;
  wallMesh: THREE.Mesh;
  shimmerMesh: THREE.Mesh;
  shimmerMat: THREE.MeshBasicMaterial;
}

export function createSecretDoorMesh(
  wallTexture: THREE.Texture,
  cellSize: number,
  wallHeight: number
): SecretDoorRig {
  const tex = getTextures();
  const group = new THREE.Group();

  const wallMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cellSize, wallHeight, cellSize),
    new THREE.MeshLambertMaterial({ map: wallTexture })
  );
  wallMesh.position.y = wallHeight / 2;
  group.add(wallMesh);

  const shimmerMat = new THREE.MeshBasicMaterial({
    map: tex.secretDoorGlow,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const shimmerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cellSize + 0.06, wallHeight - 0.1, cellSize + 0.06),
    shimmerMat
  );
  shimmerMesh.position.y = wallHeight / 2;
  group.add(shimmerMesh);

  return { group, wallMesh, shimmerMesh, shimmerMat };
}

// MGS Ration Pack
export function createRationMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.16),
    new THREE.MeshLambertMaterial({ color: 0x3b6e4c, emissive: 0x0b2113 })
  );
  g.add(body);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.06, 0.17),
    new THREE.MeshLambertMaterial({ color: 0xe89b2d })
  );
  stripe.position.y = 0.04;
  g.add(stripe);
  const crossV = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.13, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const crossH = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.05, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  g.add(crossV, crossH);
  g.scale.setScalar(scale);
  return g;
}

// SOLID SNAKE (MGS1 PSX in Minecraft Voxel Style) — faces +Z
export function createSolidSnakeModel(): AnimatedHumanoid {
  const tex = getTextures();
  const root = new THREE.Group();
  const materials: THREE.MeshLambertMaterial[] = [];

  const suitGrey = new THREE.MeshLambertMaterial({ color: 0x73808c });
  const suitDark = new THREE.MeshLambertMaterial({ color: 0x263240 });
  const hairMat = new THREE.MeshLambertMaterial({ color: 0x4a3525 });
  const bandanaMat = new THREE.MeshLambertMaterial({ color: 0x3a4d63 });
  const gloveMat = new THREE.MeshLambertMaterial({ color: 0x1d232b });
  const bootMat = new THREE.MeshLambertMaterial({ color: 0x1b2026 });
  const faceMat = new THREE.MeshLambertMaterial({ map: tex.snakeFace });
  const chestMat = new THREE.MeshLambertMaterial({ map: tex.snakeSuit });

  materials.push(suitGrey, suitDark, hairMat, bandanaMat, gloveMat, bootMat, faceMat, chestMat);

  // Head group (pivots at neck y=1.38)
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);
  const headMats = [
    hairMat, // +X
    hairMat, // -X
    hairMat, // +Y
    new THREE.MeshLambertMaterial({ color: 0xc29370 }), // -Y
    faceMat, // +Z (front)
    hairMat // -Z (back)
  ];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), headMats);
  headMesh.position.y = 0.24;
  head.add(headMesh);

  // Raised 3D Bandana wrap around head!
  const bandanaWrap = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.11, 0.51), bandanaMat);
  bandanaWrap.position.y = 0.34;
  head.add(bandanaWrap);

  // Mullet back hair block
  const mullet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.1), hairMat);
  mullet.position.set(0, 0.05, -0.22);
  head.add(mullet);

  // Flowing Bandana Tails behind head!
  const bandanaTails = new THREE.Group();
  bandanaTails.position.set(0, 0.33, -0.26);
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.04), bandanaMat);
  tail1.position.set(-0.07, -0.14, -0.05);
  tail1.rotation.x = 0.35;
  tail1.rotation.z = -0.14;
  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.04), bandanaMat);
  tail2.position.set(0.07, -0.11, -0.05);
  tail2.rotation.x = 0.45;
  tail2.rotation.z = 0.18;
  bandanaTails.add(tail1, tail2);
  head.add(bandanaTails);
  root.add(head);

  // Torso (y=0.72..1.38)
  const torsoMats = [suitDark, suitDark, suitDark, suitDark, chestMat, chestMat];
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.26), torsoMats);
  torso.position.y = 1.04;
  root.add(torso);

  // Tactical Shoulder Pads
  const lPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.28), suitDark);
  lPad.position.set(0.35, 1.32, 0);
  const rPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.28), suitDark);
  rPad.position.set(-0.35, 1.32, 0);
  root.add(lPad, rPad);

  // Arms
  const makeArm = (x: number, isRight: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.32, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.44, 0.2), suitGrey);
    upper.position.y = -0.22;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.22, 0.21), gloveMat);
    glove.position.y = -0.54;
    arm.add(upper, glove);
    if (isRight) {
      const mount = new THREE.Group();
      mount.position.set(0, -0.58, 0.14);
      arm.add(mount);
      return { arm, mount };
    }
    return { arm, mount: undefined };
  };

  const leftA = makeArm(0.35, false);
  const rightA = makeArm(-0.35, true);
  root.add(leftA.arm, rightA.arm);

  // Legs
  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.7, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.44, 0.24), suitDark);
    thigh.position.y = -0.22;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.1, 0.26), suitGrey);
    knee.position.y = -0.34;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.27), bootMat);
    boot.position.set(0, -0.57, 0.01);
    leg.add(thigh, knee, boot);
    return leg;
  };

  const leftLeg = makeLeg(0.13);
  const rightLeg = makeLeg(-0.13);
  root.add(leftLeg, rightLeg);

  return {
    root,
    head,
    leftArm: leftA.arm,
    rightArm: rightA.arm,
    leftLeg,
    rightLeg,
    bandanaTails,
    rightHandMount: rightA.mount,
    materials
  };
}

// Generic Helper for Playable Voxel Characters (Steve, El Basurero, Vegeta, Alex, Cyborg Ninja)
export function createCharacterModel(id: CharacterId): AnimatedHumanoid {
  if (id === 'snake') return createSolidSnakeModel();

  const tex = getTextures();
  const root = new THREE.Group();
  const materials: THREE.MeshLambertMaterial[] = [];

  const reg = (m: THREE.MeshLambertMaterial) => {
    materials.push(m);
    return m;
  };

  // Character-specific palette & geometry config
  let faceMat: THREE.MeshLambertMaterial;
  let headSideMat: THREE.MeshLambertMaterial;
  let headTopMat: THREE.MeshLambertMaterial;
  let headBackMat: THREE.MeshLambertMaterial;
  let chinMat: THREE.MeshLambertMaterial;
  let torsoFrontMat: THREE.MeshLambertMaterial;
  let torsoSideMat: THREE.MeshLambertMaterial;
  let upperArmMat: THREE.MeshLambertMaterial;
  let lowerArmMat: THREE.MeshLambertMaterial;
  let legMat: THREE.MeshLambertMaterial;
  let bootMat: THREE.MeshLambertMaterial;
  let armWidth = 0.2;

  if (id === 'steve') {
    faceMat = reg(new THREE.MeshLambertMaterial({ map: tex.steveFace }));
    headSideMat = reg(new THREE.MeshLambertMaterial({ color: 0x3b2416 }));
    headTopMat = headSideMat;
    headBackMat = headSideMat;
    chinMat = reg(new THREE.MeshLambertMaterial({ color: 0xb88463 }));
    torsoFrontMat = reg(new THREE.MeshLambertMaterial({ map: tex.steveShirt }));
    torsoSideMat = reg(new THREE.MeshLambertMaterial({ color: 0x009696 }));
    upperArmMat = torsoSideMat;
    lowerArmMat = chinMat;
    legMat = reg(new THREE.MeshLambertMaterial({ color: 0x2f3b94 }));
    bootMat = reg(new THREE.MeshLambertMaterial({ color: 0x4b5563 }));
  } else if (id === 'garrett') {
    // El Basurero (Garrett "The Garbage Man" Garrison — A Minecraft Movie)
    faceMat = reg(new THREE.MeshLambertMaterial({ map: tex.garrettFace }));
    headSideMat = reg(new THREE.MeshLambertMaterial({ color: 0x4a311e }));
    headTopMat = reg(new THREE.MeshLambertMaterial({ color: 0x5c3e26 }));
    headBackMat = headSideMat;
    chinMat = reg(new THREE.MeshLambertMaterial({ color: 0x3d2718 }));
    torsoFrontMat = reg(new THREE.MeshLambertMaterial({ map: tex.garrettJacket }));
    torsoSideMat = reg(new THREE.MeshLambertMaterial({ color: 0xe64d94 }));
    upperArmMat = reg(new THREE.MeshLambertMaterial({ color: 0xe64d94 }));
    lowerArmMat = reg(new THREE.MeshLambertMaterial({ color: 0x24262e }));
    legMat = reg(new THREE.MeshLambertMaterial({ color: 0x222938 }));
    bootMat = reg(new THREE.MeshLambertMaterial({ color: 0x1a1513 }));
  } else if (id === 'vegeta') {
    // Vegeta (Dragon Ball Z — Android / Cell Saga sleeveless white & gold armor)
    faceMat = reg(new THREE.MeshLambertMaterial({ map: tex.vegetaFace }));
    headSideMat = reg(new THREE.MeshLambertMaterial({ color: 0x111217 }));
    headTopMat = headSideMat;
    headBackMat = headSideMat;
    chinMat = reg(new THREE.MeshLambertMaterial({ color: 0xe0b28e }));
    torsoFrontMat = reg(new THREE.MeshLambertMaterial({ map: tex.vegetaArmor }));
    torsoSideMat = reg(new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
    upperArmMat = reg(new THREE.MeshLambertMaterial({ color: 0x19378a })); // Royal blue Saiyan undersuit
    lowerArmMat = reg(new THREE.MeshLambertMaterial({ color: 0xf1f5f9 })); // White Saiyan gloves
    legMat = upperArmMat;
    bootMat = reg(new THREE.MeshLambertMaterial({ color: 0xf1f5f9 })); // White Saiyan boots
  } else if (id === 'alex') {
    // Alex (Classic Minecraft with slim arms!)
    armWidth = 0.16;
    faceMat = reg(new THREE.MeshLambertMaterial({ map: tex.alexFace }));
    headSideMat = reg(new THREE.MeshLambertMaterial({ color: 0xcf6523 }));
    headTopMat = reg(new THREE.MeshLambertMaterial({ color: 0xdc732c }));
    headBackMat = headSideMat;
    chinMat = reg(new THREE.MeshLambertMaterial({ color: 0xe0b28e }));
    torsoFrontMat = reg(new THREE.MeshLambertMaterial({ map: tex.alexTunic }));
    torsoSideMat = reg(new THREE.MeshLambertMaterial({ color: 0x5ea338 }));
    upperArmMat = torsoSideMat;
    lowerArmMat = chinMat;
    legMat = reg(new THREE.MeshLambertMaterial({ color: 0x5c3e26 }));
    bootMat = reg(new THREE.MeshLambertMaterial({ color: 0x52525b }));
  } else {
    // Cyborg Ninja (Gray Fox — Metal Gear Solid PSX!)
    faceMat = reg(new THREE.MeshLambertMaterial({ map: tex.ninjaFace }));
    headSideMat = reg(new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
    headTopMat = reg(new THREE.MeshLambertMaterial({ color: 0xb6c2ce }));
    headBackMat = reg(new THREE.MeshLambertMaterial({ color: 0x475569 }));
    chinMat = headBackMat;
    torsoFrontMat = reg(new THREE.MeshLambertMaterial({ map: tex.ninjaArmor }));
    torsoSideMat = reg(new THREE.MeshLambertMaterial({ color: 0x3b4d5e }));
    upperArmMat = reg(new THREE.MeshLambertMaterial({ color: 0x45586b }));
    lowerArmMat = reg(new THREE.MeshLambertMaterial({ color: 0xd96b27 })); // Iconic orange gauntlets
    legMat = reg(new THREE.MeshLambertMaterial({ color: 0x394b5c }));
    bootMat = reg(new THREE.MeshLambertMaterial({ color: 0xd96b27 }));
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), [
    headSideMat,
    headSideMat,
    headTopMat,
    chinMat,
    faceMat,
    headBackMat
  ]);
  headMesh.position.y = 0.24;
  head.add(headMesh);

  // Character-specific 3D voxel head accessories!
  let animatedTail: THREE.Group | undefined;

  if (id === 'garrett') {
    // Long flowing 80s rocker hair down sides & back (Jason Momoa's Garrett!)
    const hairDark = reg(new THREE.MeshLambertMaterial({ color: 0x4a311e }));
    const hairLight = reg(new THREE.MeshLambertMaterial({ color: 0x735032 }));
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.14), hairDark);
    backHair.position.set(0, 0.04, -0.25);
    const leftLock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.22), hairLight);
    leftLock.position.set(0.26, 0.06, -0.02);
    const rightLock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.22), hairLight);
    rightLock.position.set(-0.26, 0.06, -0.02);
    const topFlow = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.52), hairLight);
    topFlow.position.set(0, 0.5, -0.02);
    head.add(backHair, leftLock, rightLock, topFlow);
  } else if (id === 'vegeta') {
    // Iconic towering flame-shaped black Saiyan hair crown!
    const hairBlack = reg(new THREE.MeshLambertMaterial({ color: 0x101116 }));
    const baseCrown = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.5), hairBlack);
    baseCrown.position.set(0, 0.55, -0.03);
    const midFlame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.38), hairBlack);
    midFlame.position.set(0, 0.72, -0.06);
    const topPeak = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), hairBlack);
    topPeak.position.set(0, 0.9, -0.08);
    const spikeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.18), hairBlack);
    spikeL.position.set(0.22, 0.72, -0.05);
    spikeL.rotation.z = -0.28;
    const spikeR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.18), hairBlack);
    spikeR.position.set(-0.22, 0.72, -0.05);
    spikeR.rotation.z = 0.28;
    const spikeBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.18), hairBlack);
    spikeBack.position.set(0, 0.66, -0.26);
    spikeBack.rotation.x = -0.3;
    head.add(baseCrown, midFlame, topPeak, spikeL, spikeR, spikeBack);
  } else if (id === 'alex') {
    // Classic Alex orange side ponytail resting over shoulder!
    const ponyMat = reg(new THREE.MeshLambertMaterial({ color: 0xcf6523 }));
    animatedTail = new THREE.Group();
    animatedTail.position.set(0.18, 0.16, -0.24);
    const pony = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.12), ponyMat);
    pony.position.set(0, -0.14, 0);
    animatedTail.add(pony);
    head.add(animatedTail);
  } else if (id === 'ninja') {
    // Cyborg Ninja (Gray Fox) helmet crest + glowing emissive red cyclops eye!
    const metalLight = reg(new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }));
    const orangeAccent = reg(new THREE.MeshLambertMaterial({ color: 0xd96b27 }));
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.54), metalLight);
    crest.position.set(0, 0.52, -0.01);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.18), orangeAccent);
    earL.position.set(0.27, 0.24, 0);
    const earR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.18), orangeAccent);
    earR.position.set(-0.27, 0.24, 0);
    const eyeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    eyeGlow.position.set(0, 0.26, 0.245);
    head.add(crest, earL, earR, eyeGlow);
  }

  root.add(head);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.26), [
    torsoSideMat,
    torsoSideMat,
    torsoSideMat,
    torsoSideMat,
    torsoFrontMat,
    id === 'garrett' ? torsoSideMat : torsoFrontMat
  ]);
  torso.position.y = 1.04;
  root.add(torso);

  // Character-specific torso details!
  if (id === 'garrett') {
    // Pink 80s jacket fringe & studded collar across back
    const pinkBright = reg(new THREE.MeshLambertMaterial({ color: 0xff7eb6 }));
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.3), pinkBright);
    collar.position.set(0, 1.36, 0);
    const backFringe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.06), pinkBright);
    backFringe.position.set(0, 0.84, -0.15);
    root.add(collar, backFringe);
  } else if (id === 'ninja') {
    // Armored orange shoulder pauldrons & cybernetic spine on back!
    const orangeArmor = reg(new THREE.MeshLambertMaterial({ color: 0xd96b27 }));
    const spineMetal = reg(new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
    const lPad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.3), orangeArmor);
    lPad.position.set(0.36, 1.32, 0);
    const rPad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.3), orangeArmor);
    rPad.position.set(-0.36, 1.32, 0);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.08), spineMetal);
    spine.position.set(0, 1.06, -0.16);
    root.add(lPad, rPad, spine);
  }

  // Arms
  const armOffsetX = 0.25 + armWidth / 2;
  const makeArm = (x: number, isRight: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.32, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(armWidth, 0.42, armWidth), upperArmMat);
    upper.position.y = -0.21;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(armWidth + 0.01, 0.24, armWidth + 0.01), lowerArmMat);
    lower.position.y = -0.54;
    arm.add(upper, lower);
    if (isRight) {
      const mount = new THREE.Group();
      mount.position.set(0, -0.58, 0.14);
      arm.add(mount);
      return { arm, mount };
    }
    return { arm, mount: undefined };
  };

  const leftA = makeArm(armOffsetX, false);
  const rightA = makeArm(-armOffsetX, true);
  root.add(leftA.arm, rightA.arm);

  // Legs
  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.7, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.44, 0.24), legMat);
    thigh.position.y = -0.22;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.27), bootMat);
    boot.position.set(0, -0.57, 0.01);
    leg.add(thigh, boot);

    if (id === 'vegeta') {
      // Iconic golden toe tips on Vegeta's white Saiyan boots!
      const goldTip = new THREE.Mesh(
        new THREE.BoxGeometry(0.245, 0.11, 0.1),
        reg(new THREE.MeshLambertMaterial({ color: 0xeab308 }))
      );
      goldTip.position.set(0, -0.64, 0.12);
      leg.add(goldTip);
    } else if (id === 'ninja') {
      // Armored cybernetic knee plates
      const knee = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.1, 0.28),
        reg(new THREE.MeshLambertMaterial({ color: 0x94a3b8 }))
      );
      knee.position.set(0, -0.34, 0.01);
      leg.add(knee);
    }
    return leg;
  };

  const leftLeg = makeLeg(0.13);
  const rightLeg = makeLeg(-0.13);
  root.add(leftLeg, rightLeg);

  return {
    root,
    head,
    leftArm: leftA.arm,
    rightArm: rightA.arm,
    leftLeg,
    rightLeg,
    bandanaTails: animatedTail,
    rightHandMount: rightA.mount,
    materials
  };
}

// MINECRAFT ENEMIES (Zombie, Creeper, Skeleton) — all face +Z
export function createEnemyModel(type: EnemyType): AnimatedHumanoid {
  const tex = getTextures();
  const root = new THREE.Group();
  const materials: THREE.MeshLambertMaterial[] = [];
  const alertBadge = makeAlertSprite();
  root.add(alertBadge);

  if (type === 'zombie') {
    const skinMat = new THREE.MeshLambertMaterial({ color: 0x4f7a3e });
    const faceMat = new THREE.MeshLambertMaterial({ map: tex.zombieFace });
    const shirtMat = new THREE.MeshLambertMaterial({ color: 0x2b8c8c });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x2d3a78 });
    materials.push(skinMat, faceMat, shirtMat, pantsMat);

    const head = new THREE.Group();
    head.position.set(0, 1.4, 0);
    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), [
      skinMat, skinMat, skinMat, skinMat, faceMat, skinMat
    ]);
    hMesh.position.y = 0.25;
    head.add(hMesh);
    root.add(head);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.26), shirtMat);
    torso.position.y = 1.05;
    root.add(torso);

    // Classic outstretched Zombie arms!
    const makeArm = (x: number) => {
      const arm = new THREE.Group();
      arm.position.set(x, 1.32, 0);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.22), skinMat);
      mesh.position.y = -0.28;
      arm.add(mesh);
      arm.rotation.x = -Math.PI * 0.45;
      return arm;
    };
    const leftArm = makeArm(0.36);
    const rightArm = makeArm(-0.36);
    root.add(leftArm, rightArm);

    const makeLeg = (x: number) => {
      const leg = new THREE.Group();
      leg.position.set(x, 0.7, 0);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.7, 0.24), pantsMat);
      mesh.position.y = -0.35;
      leg.add(mesh);
      return leg;
    };
    const leftLeg = makeLeg(0.13);
    const rightLeg = makeLeg(-0.13);
    root.add(leftLeg, rightLeg);

    return { root, head, leftArm, rightArm, leftLeg, rightLeg, alertBadge, materials };
  }

  if (type === 'creeper') {
    const bodyMat = new THREE.MeshLambertMaterial({ map: tex.creeperBody });
    const faceMat = new THREE.MeshLambertMaterial({ map: tex.creeperFace });
    materials.push(bodyMat, faceMat);

    const head = new THREE.Group();
    head.position.set(0, 1.24, 0);
    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), [
      bodyMat, bodyMat, bodyMat, bodyMat, faceMat, bodyMat
    ]);
    hMesh.position.y = 0.26;
    head.add(hMesh);
    root.add(head);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.3), bodyMat);
    torso.position.y = 0.84;
    root.add(torso);

    // 4 stubby Creeper feet!
    const makeFoot = (x: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.42, z);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.24), bodyMat);
      mesh.position.y = -0.21;
      g.add(mesh);
      return g;
    };
    const leftLeg = makeFoot(0.14, 0.18);
    const rightLeg = makeFoot(-0.14, 0.18);
    const leftArm = makeFoot(0.14, -0.18);
    const rightArm = makeFoot(-0.14, -0.18);
    root.add(leftLeg, rightLeg, leftArm, rightArm);

    alertBadge.position.set(0, 2.2, 0);
    return { root, head, leftArm, rightArm, leftLeg, rightLeg, alertBadge, materials };
  }

  // SKELETON
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xd6d6d0 });
  const faceMat = new THREE.MeshLambertMaterial({ map: tex.skeletonFace });
  const ribMat = new THREE.MeshLambertMaterial({ map: tex.skeletonRibs });
  const bowWood = new THREE.MeshLambertMaterial({ color: 0x7a512a });
  const bowString = new THREE.MeshLambertMaterial({ color: 0xeeeeee });
  materials.push(boneMat, faceMat, ribMat, bowWood);

  const head = new THREE.Group();
  head.position.set(0, 1.4, 0);
  const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), [
    boneMat, boneMat, boneMat, boneMat, faceMat, boneMat
  ]);
  hMesh.position.y = 0.24;
  head.add(hMesh);
  root.add(head);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.7, 0.22), [
    boneMat, boneMat, boneMat, boneMat, ribMat, ribMat
  ]);
  torso.position.y = 1.05;
  root.add(torso);

  const makeArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.32, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.12), boneMat);
    mesh.position.y = -0.3;
    arm.add(mesh);
    arm.rotation.x = -Math.PI * 0.42;
    return arm;
  };
  const leftArm = makeArm(0.31);
  const rightArm = makeArm(-0.31);

  // Voxel Minecraft Bow in Skeleton's right hand!
  const bow = new THREE.Group();
  const bowMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.08), bowWood);
  const bowTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), bowWood);
  bowTop.position.set(0, 0.25, -0.07);
  bowTop.rotation.x = 0.45;
  const bowBot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), bowWood);
  bowBot.position.set(0, -0.25, -0.07);
  bowBot.rotation.x = -0.45;
  const str = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.64, 0.02), bowString);
  str.position.set(0, 0, -0.14);
  bow.add(bowMid, bowTop, bowBot, str);
  bow.position.set(0, -0.6, 0.14);
  bow.rotation.x = Math.PI * 0.42;
  rightArm.add(bow);

  root.add(leftArm, rightArm);

  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.7, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.7, 0.13), boneMat);
    mesh.position.y = -0.35;
    leg.add(mesh);
    return leg;
  };
  const leftLeg = makeLeg(0.13);
  const rightLeg = makeLeg(-0.13);
  root.add(leftLeg, rightLeg);

  return { root, head, leftArm, rightArm, leftLeg, rightLeg, alertBadge, materials };
}

// PICKUPS (Qubit purple cube, Sword, SOCOM, Ammo, Ration)
export function createPickupMesh(type: PickupType): THREE.Group {
  const tex = getTextures();
  const group = new THREE.Group();

  if (type === 'qubit') {
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.42),
      new THREE.MeshLambertMaterial({
        map: tex.qubit,
        emissive: 0x6b21a8,
        emissiveIntensity: 0.75
      })
    );
    const aura = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.56, 0.56),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        wireframe: true,
        transparent: true,
        opacity: 0.55
      })
    );
    group.add(cube, aura);
    group.userData.inner = cube;
    group.userData.outer = aura;
    return group;
  }

  // Pedestal ring + light beacon for special items!
  const beaconColor =
    type === 'sword'
      ? 0x38bdf8
      : type === 'socom'
      ? 0xf59e0b
      : type === 'ammo'
      ? 0xa3e635
      : 0x22c55e;

  const ring = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.08, 0.75),
    new THREE.MeshBasicMaterial({ color: beaconColor, transparent: true, opacity: 0.45 })
  );
  ring.position.y = -0.82;
  group.add(ring);

  if (type === 'sword') {
    const sword = createSwordMesh(1.05);
    sword.rotation.z = -0.35;
    sword.position.y = -0.25;
    group.add(sword);
  } else if (type === 'socom') {
    const { group: socom } = createSocomMesh(1.35);
    socom.position.set(0, 0, -0.2);
    group.add(socom);
  } else if (type === 'ammo') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.36, 0.34),
      new THREE.MeshLambertMaterial({ map: tex.crate, emissive: 0x223311 })
    );
    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.09, 0.36),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    group.add(box, label);
  } else if (type === 'ration') {
    const ration = createRationMesh(1.35);
    group.add(ration);
  }

  return group;
}

// Minecraft + Shadow Moses Floor Pressure Plate (step on 8 to clear level!)
export interface PressurePlateRig {
  group: THREE.Group;
  pad: THREE.Mesh;
  padMat: THREE.MeshLambertMaterial;
  beam: THREE.Mesh;
}

export function createPressurePlateMesh(): PressurePlateRig {
  const group = new THREE.Group();

  // Heavy industrial border frame sitting flush on floor
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x263038 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 1.42), frameMat);
  frame.position.y = 0.03;
  group.add(frame);

  // Corner hazard bolts
  const boltMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  for (const [bx, bz] of [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.6],
    [0.6, 0.6]
  ]) {
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), boltMat);
    bolt.position.set(bx, 0.04, bz);
    group.add(bolt);
  }

  // Raised movable pressure plate pad (amber/orange when unpressed -> glowing green + depressed when stepped on!)
  const padMat = new THREE.MeshLambertMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.75
  });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.11, 1.12), padMat);
  pad.position.y = 0.1;
  group.add(pad);

  // Subtle vertical tactical holo-beacon so unpressed plates are easy to spot down corridors
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 1.8, 0.32),
    new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    })
  );
  beam.position.y = 0.96;
  group.add(beam);

  return { group, pad, padMat, beam };
}

// First-person Weapon Viewmodel Rig attached to Camera
export interface FirstPersonRig {
  root: THREE.Group;
  handsGroup: THREE.Group;
  swordGroup: THREE.Group;
  socomGroup: THREE.Group;
  socomLaser: THREE.Mesh;
  rationGroup: THREE.Group;
  grenadeGroup: THREE.Group;
  muzzleFlash: THREE.Mesh;
  sleeveMat: THREE.MeshLambertMaterial;
  gloveMat: THREE.MeshLambertMaterial;
}

export function createFirstPersonRig(): FirstPersonRig {
  const root = new THREE.Group();

  const gloveMat = new THREE.MeshLambertMaterial({ color: 0x202730 });
  const sleeveMat = new THREE.MeshLambertMaterial({ color: 0x73808c });

  // Bare Hands (Gloved Snake right fist)
  const handsGroup = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.42), sleeveMat);
  arm.position.set(0.34, -0.32, -0.45);
  arm.rotation.set(0.18, -0.22, 0);
  const fist = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.18), gloveMat);
  fist.position.set(0.3, -0.29, -0.66);
  handsGroup.add(arm, fist);
  root.add(handsGroup);

  // Sword in First Person
  const swordGroup = new THREE.Group();
  const sArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.36), gloveMat);
  sArm.position.set(0.36, -0.36, -0.42);
  const sword = createSwordMesh(0.76);
  sword.position.set(0.36, -0.28, -0.62);
  sword.rotation.set(-0.35, -0.35, 0.25);
  swordGroup.add(sArm, sword);
  swordGroup.visible = false;
  root.add(swordGroup);

  // SOCOM Pistol in First Person (aiming along -Z!)
  const socomGroup = new THREE.Group();
  const pArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.32), gloveMat);
  pArm.position.set(0.3, -0.34, -0.36);
  const { group: socom, laser } = createSocomMesh(0.85);
  socom.rotation.y = Math.PI; // flip +Z barrel to point along -Z camera forward!
  socom.position.set(0.28, -0.24, -0.52);
  socomGroup.add(pArm, socom);
  socomGroup.visible = false;
  root.add(socomGroup);

  // Muzzle flash
  const muzzleFlash = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xffe066 })
  );
  muzzleFlash.position.set(0.28, -0.15, -1.16);
  muzzleFlash.visible = false;
  socomGroup.add(muzzleFlash);

  // Ration in First Person
  const rationGroup = new THREE.Group();
  const ration = createRationMesh(0.95);
  ration.position.set(0.32, -0.28, -0.56);
  ration.rotation.set(0.2, -0.4, 0);
  rationGroup.add(ration);
  rationGroup.visible = false;
  root.add(rationGroup);

  // Tactical Grenade in First Person (active during 13s Grenade gadget!)
  const grenadeGroup = new THREE.Group();
  const gArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.34), gloveMat);
  gArm.position.set(0.34, -0.35, -0.4);
  const gren = createGrenadeMesh(1.05);
  gren.position.set(0.31, -0.23, -0.58);
  grenadeGroup.add(gArm, gren);
  grenadeGroup.visible = false;
  root.add(grenadeGroup);

  return {
    root,
    handsGroup,
    swordGroup,
    socomGroup,
    socomLaser: laser,
    rationGroup,
    grenadeGroup,
    muzzleFlash,
    sleeveMat,
    gloveMat
  };
}
