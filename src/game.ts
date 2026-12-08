import * as THREE from 'three';
import { SoundEngine } from './audio';
import { getCharacterById } from './characters';
import { InputManager } from './input';
import { cellToWorld, generateMaze, MazeData, worldToCell } from './maze';
import {
  AnimatedHumanoid,
  createCharacterModel,
  createEnemyModel,
  createFirstPersonRig,
  createGrenadeMesh,
  createLavaTrapMesh,
  createPickupMesh,
  createPressurePlateMesh,
  createRationMesh,
  createSecretDoorMesh,
  createSocomMesh,
  createSwordMesh,
  createWolfModel,
  FirstPersonRig,
  LavaTrapRig,
  PressurePlateRig,
  SecretDoorRig,
  WolfRig
} from './models';
import { PHASES } from './phases';
import { RadarPickup, RadarPlate, RadarWolf, SolitonRadar } from './radar';
import { ACTIVE_GADGET_ORDER, addQubitsToWallet, GADGET_DURATION_SEC, getShopState, hasShopItem, SHOP_ITEMS } from './shop';
import { getTextures } from './textures';
import {
  AlertState,
  CameraMode,
  CharacterConfig,
  CharacterId,
  EnemyType,
  HotbarSlotId,
  InputState,
  PhaseConfig,
  PickupType,
  ShopItemId
} from './types';

export type GameScreen = 'menu' | 'briefing' | 'playing' | 'paused' | 'phase_clear' | 'gameover' | 'victory';

interface WorldPlate {
  id: number;
  x: number;
  z: number;
  rig: PressurePlateRig;
  activated: boolean;
  secretRoomId?: number;
}

interface WorldPickup {
  id: number;
  type: PickupType;
  x: number;
  z: number;
  baseY: number;
  mesh: THREE.Group;
  collected: boolean;
  secretRoomId?: number;
}

interface WorldLavaTrap {
  id: number;
  x: number;
  z: number;
  rig: LavaTrapRig;
  triggered: boolean;
}

interface WorldSecretDoor {
  id: number;
  doorCol: number;
  doorRow: number;
  chamberCol: number;
  chamberRow: number;
  x: number;
  z: number;
  rig: SecretDoorRig;
  opened: boolean;
  openProgress: number;
}

interface WorldWolf {
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  rig: WolfRig;
  walkCycle: number;
  biteCooldown: number;
  hitFlash: number;
}

interface ThrownGrenade {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  mesh: THREE.Group;
}

export interface GadgetHudState {
  id: ShopItemId;
  owned: boolean;
  used: boolean;
  remaining: number; // 0..13
  selected: boolean;
}

interface WorldEnemy {
  id: number;
  type: EnemyType;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  model: AnimatedHumanoid;
  alerted: boolean;
  alertTimer: number;
  attackCooldown: number;
  hitFlash: number;
  walkCycle: number;
  patrolDir: { x: number; z: number };
  patrolTimer: number;
  // Creeper specific
  fuseTimer: number;
  fusing: boolean;
  // Pathfinding cache
  pathTarget: { x: number; z: number } | null;
  pathTimer: number;
}

interface Projectile {
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  mesh: THREE.Mesh;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  phase: PhaseConfig;
  character: CharacterConfig;
  hp: number;
  maxHp: number;
  hasWolf: boolean;
  wolfHp: number;
  wolfMaxHp: number;
  wolfAlive: boolean;
  platesActivated: number;
  platesTotal: number;
  qubitsCollected: number;
  qubitsTotal: number;
  walletQubits: number;
  gadgets: GadgetHudState[];
  invisible: boolean;
  superSpeed: boolean;
  shielded: boolean;
  deathCause: 'enemy' | 'lava';
  hasSword: boolean;
  hasSocom: boolean;
  socomMag: number;
  socomMaxMag: number;
  socomReserve: number;
  reloading: boolean;
  rations: number;
  activeSlot: HotbarSlotId;
  cameraMode: CameraMode;
  alertState: AlertState;
  crouching: boolean;
  sprinting: boolean;
  aiming: boolean;
  kills: number;
  elapsed: number;
  score: number;
  gamepadConnected: boolean;
  gamepadName: string;
  toastText: string;
  toastColor: string;
  muted: boolean;
  sensitivity: number;
}

export class MobMazeSolidGame {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldGroup: THREE.Group;
  private snowPoints: THREE.Points | null = null;

  private playerModel: AnimatedHumanoid;
  private shieldAura: THREE.Mesh;
  private fpRig: FirstPersonRig;
  private thirdPersonSword: THREE.Group;
  private thirdPersonSocom: THREE.Group;
  private thirdPersonRation: THREE.Group;

  public input: InputManager;
  public sound: SoundEngine;
  private radar: SolitonRadar;

  private screen: GameScreen = 'menu';
  private phaseIndex = 0;
  private characterId: CharacterId = 'snake';
  private maze!: MazeData;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 0;
  private pvy = 0;
  private yaw = 0;
  private pitch = 0;
  private grounded = true;
  private crouching = false;
  private sprinting = false;
  private aiming = false;
  private walkCycle = 0;
  private stepTimer = 0;

  private hp = 100;
  private maxHp = 100;
  private invulnTimer = 0;
  private damageFlash = 0;
  private cameraShake = 0;

  // Inventory
  private hasSword = false;
  private hasSocom = false;
  private socomMag = 0;
  private readonly socomMaxMag = 12;
  private socomReserve = 0;
  private reloadTimer = 0;
  private rations = 0;
  private activeSlot: HotbarSlotId = 'hands';
  private cameraMode: CameraMode = 'first';

  // Combat anims
  private attackCooldown = 0;
  private swingTimer = 0;
  private recoilTimer = 0;
  private muzzleTimer = 0;

  // Entities
  private plates: WorldPlate[] = [];
  private traps: WorldLavaTrap[] = [];
  private secretDoors: WorldSecretDoor[] = [];
  private openedSecretRooms = new Set<number>();
  private openedSecretCells = new Set<string>();
  private pickups: WorldPickup[] = [];
  private enemies: WorldEnemy[] = [];
  private projectiles: Projectile[] = [];
  private grenades: ThrownGrenade[] = [];
  private particles: Particle[] = [];
  private wolf: WorldWolf | null = null;

  // Shop 13-second gadgets state (reset each mission)
  private gadgetRemaining: Record<ShopItemId, number> = {
    secret_detector: 0,
    trap_detector: 0,
    grenades: 0,
    tactical_ration: 0,
    invisibility: 0,
    super_speed: 0,
    shield: 0,
    wolf: 0
  };
  private gadgetUsed: Record<ShopItemId, boolean> = {
    secret_detector: false,
    trap_detector: false,
    grenades: false,
    tactical_ration: false,
    invisibility: false,
    super_speed: false,
    shield: false,
    wolf: false
  };
  private selectedGadgetIdx = 0;
  private deathCause: 'enemy' | 'lava' = 'enemy';

  // Progress / Stats
  private platesActivated = 0;
  private platesTotal = 8;
  private qubitsCollected = 0;
  private qubitsTotal = 0;
  private qubitCombo = 0;
  private qubitComboTimer = 0;
  private kills = 0;
  private elapsed = 0;
  private score = 0;
  private alertState: AlertState = 'NORMAL';
  private cautionTimer = 0;

  // Toast message
  private toastText = '';
  private toastColor = '#72efdd';
  private toastTimer = 0;

  // Menu preview
  private menuTime = 0;
  private lastTime = 0;
  private hudTimer = 0;
  private animFrameId = 0;

  // Callbacks to UI layer
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onMenuNav: (input: InputState) => void;
  private onDamageFlash: (alpha: number) => void;

  private readonly slotOrder: HotbarSlotId[] = ['hands', 'sword', 'socom', 'ration', 'grenade'];

  constructor(
    private canvas: HTMLCanvasElement,
    radarCanvas: HTMLCanvasElement,
    callbacks: {
      onHudUpdate: (snap: HudSnapshot) => void;
      onMenuNav: (input: InputState) => void;
      onDamageFlash: (alpha: number) => void;
    }
  ) {
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onMenuNav = callbacks.onMenuNav;
    this.onDamageFlash = callbacks.onDamageFlash;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 110);
    this.scene.add(this.camera);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    // Player 3D voxel character
    this.thirdPersonSword = createSwordMesh(0.85);
    this.thirdPersonSword.rotation.x = Math.PI * 0.45;
    this.thirdPersonSword.position.set(0, 0, 0.16);
    this.thirdPersonSocom = createSocomMesh(0.9).group;
    this.thirdPersonSocom.position.set(0, 0.04, 0.1);
    this.thirdPersonRation = createRationMesh(0.9);
    this.thirdPersonRation.position.set(0, 0, 0.12);

    this.playerModel = createCharacterModel(this.characterId);
    this.playerModel.rightHandMount?.add(
      this.thirdPersonSword,
      this.thirdPersonSocom,
      this.thirdPersonRation
    );
    this.scene.add(this.playerModel.root);

    // 3D Energy Shield Aura (visible around character during 13s Shield ability!)
    this.shieldAura = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 2.08, 1.18),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.72
      })
    );
    this.shieldAura.visible = false;
    this.scene.add(this.shieldAura);

    // First-person rig attached to camera
    this.fpRig = createFirstPersonRig();
    this.camera.add(this.fpRig.root);
    this.applyCharacterRigColors();

    this.sound = new SoundEngine();
    this.radar = new SolitonRadar(radarCanvas);
    this.input = new InputManager(canvas, (connected, name) => {
      if (connected) {
        this.showToast(`MANDO XBOX CONECTADO: ${name.slice(0, 28)}`, '#4ade80', 3.5);
      } else {
        this.showToast('Mando desconectado — usando Teclado + Ratón', '#fbbf24', 3.0);
      }
      this.pushHud();
    });

    window.addEventListener('resize', () => this.onResize());

    // Load Phase 1 backdrop for the start menu preview!
    this.buildPhaseWorld(0, true);
    this.syncEquippedMeshes();
  }

  public start() {
    this.pushHud();
    this.lastTime = performance.now();
    this.animFrameId = requestAnimationFrame(this.loop);
  }

  private onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  public getScreen(): GameScreen {
    return this.screen;
  }

  public getPhaseIndex(): number {
    return this.phaseIndex;
  }

  public getCharacterId(): CharacterId {
    return this.characterId;
  }

  private applyCharacterRigColors() {
    const ch = getCharacterById(this.characterId);
    this.fpRig.sleeveMat.color.setHex(ch.sleeveColor);
    this.fpRig.gloveMat.color.setHex(ch.gloveColor);
  }

  public setCharacter(id: CharacterId) {
    if (this.characterId === id) return;
    this.characterId = id;
    this.scene.remove(this.playerModel.root);
    this.playerModel = createCharacterModel(id);
    this.playerModel.rightHandMount?.add(
      this.thirdPersonSword,
      this.thirdPersonSocom,
      this.thirdPersonRation
    );
    this.playerModel.root.position.set(this.px, this.py, this.pz);
    this.playerModel.root.rotation.y = this.yaw + Math.PI;
    this.scene.add(this.playerModel.root);
    this.applyCharacterRigColors();
    this.syncEquippedMeshes();
    this.pushHud();
  }

  public setSensitivity(val: number) {
    this.input.sensitivity = Math.max(0.4, Math.min(2.5, val));
    this.pushHud();
  }

  public toggleMute() {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.isMuted());
    this.pushHud();
  }

  public selectPhaseAndBriefing(index: number) {
    this.sound.unlock();
    this.sound.playCodecBeep();
    this.phaseIndex = Math.max(0, Math.min(PHASES.length - 1, index));
    this.buildPhaseWorld(this.phaseIndex, false);
    this.screen = 'briefing';
    this.input.exitPointerLock();
    this.pushHud();
  }

  public startMission() {
    this.sound.unlock();
    this.sound.playCodecBeep();
    this.sound.setMusicMode('gameplay');
    this.sound.pickRandomTrack();
    this.screen = 'playing';
    this.syncEquippedMeshes();
    if (!this.input.getGamepadStatus().connected) {
      this.input.requestPointerLock();
    }
    this.showToast('MISIÓN INICIADA · PISA LAS 8 PLACAS PARA SUPERAR LA FASE', '#fb923c', 3.4);
    this.pushHud();
  }

  public resumeGame() {
    if (this.screen !== 'paused') return;
    this.sound.unlock();
    this.screen = 'playing';
    this.syncEquippedMeshes();
    if (!this.input.getGamepadStatus().connected) {
      this.input.requestPointerLock();
    }
    this.pushHud();
  }

  public pauseGame() {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.input.exitPointerLock();
    this.pushHud();
  }

  public returnToMenu() {
    this.screen = 'menu';
    this.sound.setAlertMode(false);
    this.sound.setMusicMode('title');
    this.input.exitPointerLock();
    this.buildPhaseWorld(this.phaseIndex, true);
    this.pushHud();
  }

  public restartCurrentPhase() {
    this.sound.unlock();
    this.buildPhaseWorld(this.phaseIndex, false);
    this.screen = 'playing';
    this.syncEquippedMeshes();
    if (!this.input.getGamepadStatus().connected) {
      this.input.requestPointerLock();
    }
    this.showToast('REINICIANDO SECTOR...', '#72efdd', 2.4);
    this.pushHud();
  }

  public nextPhase() {
    if (this.phaseIndex + 1 < PHASES.length) {
      this.selectPhaseAndBriefing(this.phaseIndex + 1);
    } else {
      this.screen = 'victory';
      this.input.exitPointerLock();
      this.pushHud();
    }
  }

  public showToast(text: string, color = '#72efdd', duration = 2.6) {
    this.toastText = text;
    this.toastColor = color;
    this.toastTimer = duration;
  }

  private clearWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.plates = [];
    this.traps = [];
    this.secretDoors = [];
    this.openedSecretRooms.clear();
    this.openedSecretCells.clear();
    this.pickups = [];
    this.enemies = [];
    this.projectiles = [];
    this.grenades = [];
    this.particles = [];
    this.wolf = null;
    this.snowPoints = null;
  }

  private buildPhaseWorld(index: number, isMenuPreview: boolean) {
    this.clearWorld();
    const phase = PHASES[index];
    const tex = getTextures();
    // Always deterministic layout per phase so Lava Traps & Secret Doors stay in the exact same places!
    this.maze = generateMaze(phase);

    // Fog & sky backdrop
    this.scene.background = new THREE.Color(phase.theme.fogColor);
    this.scene.fog = new THREE.Fog(phase.theme.fogColor, phase.theme.fogNear, phase.theme.fogFar);

    // Lighting
    const ambient = new THREE.AmbientLight(phase.theme.ambientColor, phase.theme.ambientIntensity);
    this.worldGroup.add(ambient);

    const dirLight = new THREE.DirectionalLight(phase.theme.dirLightColor, phase.theme.dirLightIntensity);
    dirLight.position.set(18, 32, 14);
    this.worldGroup.add(dirLight);

    const hemi = new THREE.HemisphereLight(phase.theme.accentLightColor, 0x101820, 0.4);
    this.worldGroup.add(hemi);

    const cs = this.maze.cellSize;
    const wh = phase.wallHeight;
    const totalW = this.maze.cols * cs;
    const totalD = this.maze.rows * cs;

    // Floor plane with tiled PSX Shadow Moses pixel texture
    const floorTex = tex.floors[phase.theme.floorType].clone();
    floorTex.needsUpdate = true;
    floorTex.repeat.set(this.maze.cols * 2, this.maze.rows * 2);
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(totalW, totalD),
      new THREE.MeshLambertMaterial({ map: floorTex })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set((this.maze.cols - 1) * cs * 0.5, 0, (this.maze.rows - 1) * cs * 0.5);
    this.worldGroup.add(floorMesh);

    // Ceiling (for indoor phases: Tank Hangar, Warhead Storage, Underground REX)
    if (!phase.theme.openSky && phase.theme.ceilingType !== 'night_sky') {
      const ceilTex = tex.ceilings[phase.theme.ceilingType].clone();
      ceilTex.needsUpdate = true;
      ceilTex.repeat.set(this.maze.cols, this.maze.rows);
      const ceilMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(totalW, totalD),
        new THREE.MeshLambertMaterial({ map: ceilTex })
      );
      ceilMesh.rotation.x = Math.PI / 2;
      ceilMesh.position.set((this.maze.cols - 1) * cs * 0.5, wh, (this.maze.rows - 1) * cs * 0.5);
      this.worldGroup.add(ceilMesh);
    }

    // Wall blocks (InstancedMesh for crisp 60fps performance!)
    const wallCoords: { x: number; z: number }[] = [];
    for (let r = 0; r < this.maze.rows; r++) {
      for (let c = 0; c < this.maze.cols; c++) {
        if (this.maze.grid[r][c] === 1) {
          wallCoords.push(cellToWorld(c, r, cs));
        }
      }
    }
    const wallGeo = new THREE.BoxGeometry(cs, wh, cs);
    const wallMat = new THREE.MeshLambertMaterial({ map: tex.walls[phase.theme.wallType] });
    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, wallCoords.length);
    const dummy = new THREE.Object3D();
    wallCoords.forEach((pos, idx) => {
      dummy.position.set(pos.x, wh / 2, pos.z);
      dummy.updateMatrix();
      wallInst.setMatrixAt(idx, dummy.matrix);
    });
    wallInst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(wallInst);

    // Accent corridor point lights (PSX Shadow Moses mood!)
    let lightCount = 0;
    for (let r = 2; r < this.maze.rows - 1; r += 4) {
      for (let c = 2; c < this.maze.cols - 1; c += 4) {
        if (this.maze.grid[r][c] === 0 && lightCount < 10) {
          const pos = cellToWorld(c, r, cs);
          const pt = new THREE.PointLight(phase.theme.accentLightColor, 1.35, 13);
          pt.position.set(pos.x, wh - 0.6, pos.z);
          this.worldGroup.add(pt);
          lightCount++;
        }
      }
    }

    // Shadow Moses Helipad Snow Particles (Phase 1!)
    if (phase.theme.hasSnow) {
      const count = 900;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = Math.random() * totalW;
        positions[i * 3 + 1] = Math.random() * 14;
        positions[i * 3 + 2] = Math.random() * totalD;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const snowMat = new THREE.PointsMaterial({
        color: 0xdbeeff,
        size: 0.14,
        transparent: true,
        opacity: 0.85
      });
      this.snowPoints = new THREE.Points(snowGeo, snowMat);
      this.worldGroup.add(this.snowPoints);
    }

    // Shadow Moses Props (Cardboard Boxes & Crates)
    const boxGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    const cardboardMat = new THREE.MeshLambertMaterial({ map: tex.cardboardBox });
    const crateMat = new THREE.MeshLambertMaterial({ map: tex.crate });
    for (const prop of this.maze.props) {
      const pos = cellToWorld(prop.col, prop.row, cs);
      const mesh = new THREE.Mesh(boxGeo, prop.kind === 'cardboard' ? cardboardMat : crateMat);
      mesh.position.set(pos.x + prop.offsetX, 0.46, pos.z + prop.offsetZ);
      this.worldGroup.add(mesh);
    }

    // 8 Normal Pressure Plates (+ bonus plates inside Secret Rooms; any 8 clear the phase!)
    let plId = 1;
    for (const pl of this.maze.plates) {
      const pos = cellToWorld(pl.col, pl.row, cs);
      const rig = createPressurePlateMesh();
      const px = pos.x + (pl.offsetX ?? 0);
      const pz = pos.z + (pl.offsetZ ?? 0);
      rig.group.position.set(px, 0, pz);
      this.worldGroup.add(rig.group);
      this.plates.push({
        id: plId++,
        x: px,
        z: pz,
        rig,
        activated: false,
        secretRoomId: pl.secretRoomId
      });
    }

    // Fixed Lava Floor Traps (hidden until Trap Detector is active; jumpable; lethal on contact!)
    let trId = 1;
    const trapFloorTex = tex.floors[phase.theme.floorType];
    for (const tr of this.maze.traps) {
      const pos = cellToWorld(tr.col, tr.row, cs);
      const rig = createLavaTrapMesh(trapFloorTex);
      rig.group.position.set(pos.x, 0, pos.z);
      this.worldGroup.add(rig.group);
      this.traps.push({
        id: trId++,
        x: pos.x,
        z: pos.z,
        rig,
        triggered: false
      });
    }

    // Secret Doors (appear 1x every 4s without detector, always illuminated with Secret Door Detector!)
    const wallTex = tex.walls[phase.theme.wallType];
    for (const sd of this.maze.secretDoors) {
      const pos = cellToWorld(sd.doorCol, sd.doorRow, cs);
      const rig = createSecretDoorMesh(wallTex, cs, wh);
      rig.group.position.set(pos.x, 0, pos.z);
      this.worldGroup.add(rig.group);
      this.secretDoors.push({
        id: sd.id,
        doorCol: sd.doorCol,
        doorRow: sd.doorRow,
        chamberCol: sd.chamberCol,
        chamberRow: sd.chamberRow,
        x: pos.x,
        z: pos.z,
        rig,
        opened: false,
        openProgress: 0
      });
    }

    // Pickups (Qubits, Sword, SOCOM, Ammo, Rations — including Secret Room treasure!)
    let pid = 1;
    let qubitCount = 0;
    for (const sp of this.maze.pickups) {
      const pos = cellToWorld(sp.col, sp.row, cs);
      const mesh = createPickupMesh(sp.type);
      const baseY = sp.type === 'qubit' ? 1.05 : 0.92;
      const wx = pos.x + (sp.offsetX ?? 0);
      const wz = pos.z + (sp.offsetZ ?? 0);
      mesh.position.set(wx, baseY, wz);
      this.worldGroup.add(mesh);
      this.pickups.push({
        id: pid++,
        type: sp.type,
        x: wx,
        z: wz,
        baseY,
        mesh,
        collected: false,
        secretRoomId: sp.secretRoomId
      });
      if (sp.type === 'qubit') qubitCount++;
    }

    // Enemies (Zombie, Creeper, Skeleton)
    let eid = 1;
    for (const se of this.maze.enemies) {
      const pos = cellToWorld(se.col, se.row, cs);
      const model = createEnemyModel(se.type);
      model.root.position.set(pos.x, 0, pos.z);
      this.worldGroup.add(model.root);

      const baseHp = se.type === 'zombie' ? 75 : se.type === 'creeper' ? 65 : 60;
      const baseSpeed = se.type === 'zombie' ? 2.55 : se.type === 'creeper' ? 2.85 : 2.35;

      this.enemies.push({
        id: eid++,
        type: se.type,
        x: pos.x,
        z: pos.z,
        vx: 0,
        vz: 0,
        yaw: Math.random() * Math.PI * 2,
        hp: baseHp,
        maxHp: baseHp,
        speed: baseSpeed * phase.enemySpeedScale,
        model,
        alerted: false,
        alertTimer: 0,
        attackCooldown: 0.5,
        hitFlash: 0,
        walkCycle: Math.random() * 6,
        patrolDir: { x: 1, z: 0 },
        patrolTimer: 0,
        fuseTimer: 0,
        fusing: false,
        pathTarget: null,
        pathTimer: 0
      });
    }

    // Reset Player state at start cell, facing first open corridor!
    const startW = cellToWorld(this.maze.start.col, this.maze.start.row, cs);
    this.px = startW.x;
    this.py = 0;
    this.pz = startW.z;
    this.pvy = 0;
    this.grounded = true;
    this.pitch = 0;
    this.yaw = this.findInitialYaw();

    this.hp = this.maxHp;
    this.invulnTimer = 0;
    this.damageFlash = 0;
    this.cameraShake = 0;

    // Reset phase inventory (player finds Sword & SOCOM in each Shadow Moses sector!)
    this.hasSword = false;
    this.hasSocom = false;
    this.socomMag = 0;
    this.socomReserve = 0;
    this.reloadTimer = 0;
    this.rations = 1; // Snake starts with 1 emergency Ration
    this.activeSlot = 'hands';

    this.platesActivated = 0;
    this.platesTotal = phase.plateCount; // Always 8 plates to finish the phase!
    this.qubitsCollected = 0;
    this.qubitsTotal = qubitCount;
    this.qubitCombo = 0;
    this.kills = 0;
    this.elapsed = 0;
    this.alertState = 'NORMAL';
    this.cautionTimer = 0;
    this.deathCause = 'enemy';
    this.sound.setAlertMode(false);

    // Reset 13-second gadgets for the new mission
    for (const gid of ACTIVE_GADGET_ORDER) {
      this.gadgetRemaining[gid] = 0;
      this.gadgetUsed[gid] = false;
    }

    // Spawn Loyal Pet Minecraft Wolf if purchased in the Qubit Shop! (Permanent all mission!)
    if (!isMenuPreview && hasShopItem('wolf')) {
      const wolfRig = createWolfModel();
      wolfRig.root.position.set(this.px + 0.85, 0, this.pz + 0.4);
      this.worldGroup.add(wolfRig.root);
      this.wolf = {
        x: this.px + 0.85,
        z: this.pz + 0.4,
        yaw: this.yaw + Math.PI,
        hp: 100,
        maxHp: 100,
        alive: true,
        rig: wolfRig,
        walkCycle: 0,
        biteCooldown: 0,
        hitFlash: 0
      };
    }

    this.playerModel.root.position.set(this.px, 0, this.pz);
    this.playerModel.root.rotation.y = this.yaw + Math.PI;
    this.setPlayerOpacity(1);
    this.syncEquippedMeshes();
  }

  private findInitialYaw(): number {
    const { col, row } = this.maze.start;
    // Camera forward is (-sin(yaw), -cos(yaw))
    if (this.maze.grid[row][col + 1] === 0) return -Math.PI / 2; // East (+X)
    if (this.maze.grid[row + 1][col] === 0) return Math.PI; // South (+Z)
    if (this.maze.grid[row - 1][col] === 0) return 0; // North (-Z)
    return Math.PI / 2; // West (-X)
  }

  private syncEquippedMeshes() {
    const inFirst = this.cameraMode === 'first' && this.screen === 'playing';
    this.fpRig.root.visible = inFirst;
    this.playerModel.root.visible = !inFirst;

    this.fpRig.handsGroup.visible = this.activeSlot === 'hands';
    this.fpRig.swordGroup.visible = this.activeSlot === 'sword' && this.hasSword;
    this.fpRig.socomGroup.visible = this.activeSlot === 'socom' && this.hasSocom;
    this.fpRig.rationGroup.visible = this.activeSlot === 'ration' && this.rations > 0;
    this.fpRig.grenadeGroup.visible = this.activeSlot === 'grenade' && this.gadgetRemaining.grenades > 0;

    this.thirdPersonSword.visible = this.activeSlot === 'sword' && this.hasSword;
    this.thirdPersonSocom.visible = this.activeSlot === 'socom' && this.hasSocom;
    this.thirdPersonRation.visible = this.activeSlot === 'ration' && this.rations > 0;
  }

  private setPlayerOpacity(opacity: number) {
    const isTrans = opacity < 0.99;
    for (const m of this.playerModel.materials) {
      m.transparent = isTrans;
      m.opacity = opacity;
    }
    this.fpRig.sleeveMat.transparent = isTrans;
    this.fpRig.sleeveMat.opacity = opacity;
    this.fpRig.gloveMat.transparent = isTrans;
    this.fpRig.gloveMat.opacity = opacity;
  }

  public activateGadget(id: ShopItemId) {
    if (this.screen !== 'playing' || id === 'wolf') return;
    if (!hasShopItem(id)) {
      this.showToast('COMPRA ESTE OBJETO EN LA TIENDA DE QUBITS', '#fbbf24', 1.8);
      return;
    }
    if (this.gadgetRemaining[id] > 0) return;
    if (this.gadgetUsed[id]) {
      this.showToast('YA USADO EN ESTA MISIÓN (13s MÁX./MISIÓN)', '#f87171', 1.8);
      return;
    }

    this.gadgetUsed[id] = true;
    this.gadgetRemaining[id] = GADGET_DURATION_SEC;
    this.sound.playGadgetActivate();
    this.input.rumble(0.25, 0.45, 110);

    const meta = SHOP_ITEMS.find((i) => i.id === id);
    if (id === 'grenades') {
      this.activeSlot = 'grenade';
      this.syncEquippedMeshes();
      this.showToast('💣 ¡GRANADAS ACTIVAS 13s! PULSA RT / ATACAR PARA LANZAR', '#facc15', 2.8);
    } else if (id === 'tactical_ration') {
      this.hp = Math.min(this.maxHp, this.hp + 35);
      if (this.wolf && this.wolf.alive) {
        this.wolf.hp = Math.min(this.wolf.maxHp, this.wolf.hp + 35);
      }
      this.showToast('🍱 ¡RACIÓN PRO ACTIVA! +35 HP Y REGENERACIÓN 13s', '#4ade80', 2.6);
    } else if (id === 'invisibility') {
      this.setPlayerOpacity(0.28);
      for (const e of this.enemies) {
        e.alerted = false;
        e.fusing = false;
      }
      this.showToast('👻 ¡CAMUFLAJE ÓPTICO ACTIVO 13s! ERES INVISIBLE', '#a78bfa', 2.6);
    } else if (id === 'super_speed') {
      this.showToast('⚡ ¡SUPER VELOCIDAD ACTIVA 13s!', '#38bdf8', 2.4);
    } else if (id === 'shield') {
      this.showToast('🛡️ ¡ESCUDO ACTIVO 13s! INMUNE A ENEMIGOS', '#38bdf8', 2.6);
    } else if (id === 'trap_detector') {
      this.showToast('🔥 ¡DETECTOR DE TRAMPAS ACTIVO 13s! SALTA LA LAVA', '#fb923c', 2.6);
    } else if (id === 'secret_detector') {
      this.showToast('🚪 ¡DETECTOR DE PUERTAS SECRETAS ACTIVO 13s!', '#fde047', 2.6);
    } else if (meta) {
      this.showToast(`${meta.icon} ${meta.name.toUpperCase()} (13s)`, '#72efdd', 2.2);
    }
    this.pushHud();
  }

  private cycleSlot(dir: number) {
    const available: HotbarSlotId[] = ['hands'];
    if (this.hasSword) available.push('sword');
    if (this.hasSocom) available.push('socom');
    if (this.rations > 0) available.push('ration');
    if (this.gadgetRemaining.grenades > 0) available.push('grenade');

    const curIdx = available.indexOf(this.activeSlot);
    const nextIdx = (curIdx + dir + available.length) % available.length;
    this.activeSlot = available[nextIdx];
    this.syncEquippedMeshes();
  }

  private selectDirectSlot(idx: number) {
    const target = this.slotOrder[idx];
    if (!target) return;
    if (target === 'sword' && !this.hasSword) return;
    if (target === 'socom' && !this.hasSocom) return;
    if (target === 'ration' && this.rations <= 0) return;
    if (target === 'grenade' && this.gadgetRemaining.grenades <= 0) return;
    this.activeSlot = target;
    this.syncEquippedMeshes();
  }

  private isWallAt(wx: number, wz: number, radius = 0.34): boolean {
    const cs = this.maze.cellSize;
    const checks = [
      [wx - radius, wz - radius],
      [wx + radius, wz - radius],
      [wx - radius, wz + radius],
      [wx + radius, wz + radius]
    ];
    for (const [cx, cz] of checks) {
      const col = Math.round(cx / cs);
      const row = Math.round(cz / cs);
      if (row < 0 || row >= this.maze.rows || col < 0 || col >= this.maze.cols) return true;
      if (this.maze.grid[row][col] !== 0) return true;
    }
    return false;
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const steps = Math.ceil(dist / 0.45);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + dx * t;
      const sz = z1 + dz * t;
      const cell = worldToCell(sx, sz, this.maze.cellSize);
      if (
        cell.row < 0 ||
        cell.row >= this.maze.rows ||
        cell.col < 0 ||
        cell.col >= this.maze.cols ||
        this.maze.grid[cell.row][cell.col] !== 0
      ) {
        return false;
      }
    }
    return true;
  }

  // Grid BFS next step so enemies smoothly navigate around Shadow Moses corridors!
  private findNextStepWorld(fromX: number, fromZ: number, toX: number, toZ: number): { x: number; z: number } | null {
    const cs = this.maze.cellSize;
    const start = worldToCell(fromX, fromZ, cs);
    const goal = worldToCell(toX, toZ, cs);
    if (start.col === goal.col && start.row === goal.row) return { x: toX, z: toZ };

    const rows = this.maze.rows;
    const cols = this.maze.cols;
    const visited = new Uint8Array(rows * cols);
    const parent = new Int32Array(rows * cols).fill(-1);
    const queue: number[] = [];

    const startIdx = start.row * cols + start.col;
    const goalIdx = goal.row * cols + goal.col;
    if (startIdx < 0 || startIdx >= rows * cols || goalIdx < 0 || goalIdx >= rows * cols) return null;

    visited[startIdx] = 1;
    queue.push(startIdx);

    let found = false;
    let steps = 0;
    while (queue.length > 0 && steps < 180) {
      steps++;
      const cur = queue.shift()!;
      if (cur === goalIdx) {
        found = true;
        break;
      }
      const cr = Math.floor(cur / cols);
      const cc = cur % cols;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ];
      for (const [dc, dr] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && this.maze.grid[nr][nc] === 0) {
          const ni = nr * cols + nc;
          if (!visited[ni]) {
            visited[ni] = 1;
            parent[ni] = cur;
            queue.push(ni);
          }
        }
      }
    }

    if (!found) return null;
    let trace = goalIdx;
    while (parent[trace] !== -1 && parent[trace] !== startIdx) {
      trace = parent[trace];
    }
    const tr = Math.floor(trace / cols);
    const tc = trace % cols;
    return cellToWorld(tc, tr, cs);
  }

  private spawnParticles(x: number, y: number, z: number, color: number, count = 10, speed = 4) {
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.worldGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed * 2,
        vy: Math.random() * speed * 1.1 + 1.0,
        vz: (Math.random() - 0.5) * speed * 2,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  private damagePlayer(amount: number, knockX = 0, knockZ = 0) {
    if (this.invulnTimer > 0 || this.screen !== 'playing') return;

    // 13-second Shield ability completely protects from all enemy attacks (0 damage!)
    if (this.gadgetRemaining.shield > 0) {
      this.invulnTimer = 0.45;
      this.sound.playCodecBeep();
      this.input.rumble(0.22, 0.35, 80);
      this.spawnParticles(this.px, this.py + 1.1, this.pz, 0x38bdf8, 12, 3.6);
      this.showToast('🛡️ ¡ESCUDO BLOQUEÓ EL ATAQUE! (0 DAÑO)', '#38bdf8', 1.2);
      return;
    }

    // Blocking with Sword (LT / Right Click) halves damage!
    let finalDmg = amount;
    if (this.activeSlot === 'sword' && this.aiming) {
      finalDmg = Math.ceil(amount * 0.45);
      this.showToast('¡BLOQUEO CON ESPADA!', '#38bdf8', 1.1);
    }

    this.hp = Math.max(0, this.hp - finalDmg);
    this.invulnTimer = 0.55;
    this.damageFlash = 0.72;
    this.cameraShake = 0.25;
    this.sound.playPlayerHurt();
    this.input.rumble(0.85, 0.5, 190);

    // Slight knockback
    const nx = this.px + knockX * 0.45;
    const nz = this.pz + knockZ * 0.45;
    if (!this.isWallAt(nx, this.pz)) this.px = nx;
    if (!this.isWallAt(this.px, nz)) this.pz = nz;

    if (this.hp <= 0) {
      this.screen = 'gameover';
      this.sound.setAlertMode(false);
      this.input.exitPointerLock();
      this.pushHud();
    }
  }

  private damageEnemy(enemy: WorldEnemy, dmg: number, knockX: number, knockZ: number) {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.16;
    enemy.alerted = true;
    enemy.alertTimer = 10;
    this.sound.playEnemyHit();
    this.input.rumble(0.35, 0.2, 75);

    const kLen = Math.hypot(knockX, knockZ) || 1;
    const kx = (knockX / kLen) * 0.65;
    const kz = (knockZ / kLen) * 0.65;
    if (!this.isWallAt(enemy.x + kx, enemy.z, 0.4)) enemy.x += kx;
    if (!this.isWallAt(enemy.x, enemy.z + kz, 0.4)) enemy.z += kz;

    this.spawnParticles(
      enemy.x,
      1.1,
      enemy.z,
      enemy.type === 'skeleton' ? 0xe5e5e5 : enemy.type === 'creeper' ? 0x4ade80 : 0xef4444,
      8,
      3.5
    );

    if (enemy.hp <= 0) {
      this.worldGroup.remove(enemy.model.root);
      this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
      this.kills++;
      this.score += enemy.type === 'creeper' ? 250 : enemy.type === 'skeleton' ? 220 : 150;
      this.spawnParticles(enemy.x, 1.0, enemy.z, 0xfbbf24, 14, 4.5);
      const names: Record<EnemyType, string> = {
        zombie: 'ZOMBIE ELIMINADO',
        creeper: 'CREEPER NEUTRALIZADO',
        skeleton: 'ESQUELETO ABATIDO'
      };
      this.showToast(`${names[enemy.type]} +${enemy.type === 'creeper' ? 250 : enemy.type === 'skeleton' ? 220 : 150}`, '#fbbf24', 1.7);
    }
  }

  private triggerAttack() {
    if (this.attackCooldown > 0) return;

    if (this.activeSlot === 'ration') {
      this.useRation();
      return;
    }

    if (this.activeSlot === 'grenade' && this.gadgetRemaining.grenades > 0) {
      this.attackCooldown = 0.55;
      this.swingTimer = 0.22;
      this.sound.playSwordSwing();
      this.input.rumble(0.35, 0.25, 70);

      const eyeY = this.py + (this.crouching ? 1.18 : 1.52);
      const dir = new THREE.Vector3(0, 0, -1);
      dir.applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')).normalize();

      const mesh = createGrenadeMesh(1.1);
      mesh.position.set(this.px + dir.x * 0.55, eyeY - 0.1, this.pz + dir.z * 0.55);
      this.worldGroup.add(mesh);

      this.grenades.push({
        x: mesh.position.x,
        y: mesh.position.y,
        z: mesh.position.z,
        vx: dir.x * 13.5,
        vy: dir.y * 10.5 + 3.8,
        vz: dir.z * 13.5,
        fuse: 0.95,
        mesh
      });
      return;
    }

    if (this.activeSlot === 'socom' && this.hasSocom) {
      if (this.reloadTimer > 0) return;
      if (this.socomMag <= 0) {
        if (this.socomReserve > 0) {
          this.startReload();
        } else {
          this.sound.playEmptyClick();
          this.showToast('SIN MUNICIÓN SOCOM — BUSCA CAJAS', '#f87171', 1.6);
        }
        return;
      }

      this.socomMag--;
      this.attackCooldown = 0.24;
      this.recoilTimer = 0.13;
      this.muzzleTimer = 0.05;
      this.sound.playSocomShot();
      this.input.rumble(0.45, 0.25, 70);

      // Spawn fast SOCOM bullet from eye direction
      const eyeY = this.py + (this.crouching ? 1.18 : 1.56);
      const dir = new THREE.Vector3(0, 0, -1);
      dir.applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')).normalize();

      const bulletMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, 0.32),
        new THREE.MeshBasicMaterial({ color: 0xffe066 })
      );
      bulletMesh.position.set(this.px + dir.x * 0.5, eyeY - 0.08 + dir.y * 0.5, this.pz + dir.z * 0.5);
      bulletMesh.lookAt(bulletMesh.position.clone().add(dir));
      this.worldGroup.add(bulletMesh);

      this.projectiles.push({
        fromPlayer: true,
        x: bulletMesh.position.x,
        y: bulletMesh.position.y,
        z: bulletMesh.position.z,
        vx: dir.x * 38,
        vy: dir.y * 38,
        vz: dir.z * 38,
        damage: this.aiming ? 42 : 34,
        life: 1.2,
        mesh: bulletMesh
      });

      if (this.socomMag === 0 && this.socomReserve > 0) {
        this.startReload();
      }
      return;
    }

    // Melee: Sword or Bare CQC Hands
    const isSword = this.activeSlot === 'sword' && this.hasSword;
    this.attackCooldown = isSword ? 0.36 : 0.32;
    this.swingTimer = 0.24;
    this.sound.playSwordSwing();

    const reach = isSword ? 2.75 : 1.9;
    const dmg = isSword ? 45 : 18;
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);

    for (const enemy of [...this.enemies]) {
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= reach) {
        const dot = (dx * fwdX + dz * fwdZ) / (dist || 1);
        if (dot > 0.35 || dist < 1.1) {
          this.damageEnemy(enemy, dmg, dx, dz);
        }
      }
    }
  }

  private startReload() {
    if (!this.hasSocom || this.reloadTimer > 0) return;
    if (this.socomMag >= this.socomMaxMag || this.socomReserve <= 0) return;
    this.reloadTimer = 0.95;
    this.sound.playReload();
    this.showToast('RECARGANDO SOCOM...', '#facc15', 1.0);
  }

  private useRation() {
    if (this.rations <= 0) {
      this.showToast('SIN RACIONES', '#f87171', 1.3);
      return;
    }
    if (this.hp >= this.maxHp) {
      this.showToast('SALUD AL MÁXIMO', '#4ade80', 1.2);
      return;
    }
    this.rations--;
    this.hp = Math.min(this.maxHp, this.hp + 45);
    if (this.wolf && this.wolf.alive) {
      this.wolf.hp = Math.min(this.wolf.maxHp, this.wolf.hp + 30);
    }
    this.sound.playItemPickup();
    this.showToast('RACIÓN USADA · +45 SALUD', '#4ade80', 2.0);
    if (this.rations === 0 && this.activeSlot === 'ration') {
      this.activeSlot = this.hasSword ? 'sword' : this.hasSocom ? 'socom' : 'hands';
      this.syncEquippedMeshes();
    }
  }

  private updateSnow(dt: number) {
    if (!this.snowPoints) return;
    const pos = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const totalW = this.maze.cols * this.maze.cellSize;
    const totalD = this.maze.rows * this.maze.cellSize;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 2.4;
      let x = pos.getX(i) + Math.sin(this.elapsed * 0.7 + i) * dt * 0.35;
      if (y < 0) {
        y = 13.5;
        x = Math.random() * totalW;
        pos.setZ(i, Math.random() * totalD);
      }
      pos.setX(i, x);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  private updatePlaying(dt: number, inp: InputState) {
    this.elapsed += dt;
    const phase = PHASES[this.phaseIndex];

    if (inp.pausePressed) {
      this.pauseGame();
      return;
    }

    // Camera toggle (1st <-> 3rd person)
    if (inp.toggleCameraPressed) {
      this.cameraMode = this.cameraMode === 'first' ? 'third' : 'first';
      this.syncEquippedMeshes();
      const chName = getCharacterById(this.characterId).name.toUpperCase();
      this.showToast(
        this.cameraMode === 'first' ? 'CÁMARA: 1ª PERSONA (MINECRAFT)' : `CÁMARA: 3ª PERSONA (${chName})`,
        '#72efdd',
        1.8
      );
    }

    // Hotbar switching (Xbox LB / RB or Keys 1-4)
    if (inp.slotPrevPressed) this.cycleSlot(-1);
    if (inp.slotNextPressed) this.cycleSlot(1);
    if (inp.slotDirect !== null) this.selectDirectSlot(inp.slotDirect);

    // 13-Second Shop Gadgets activation (Keys 5-0 or Xbox D-Pad Left/Right + Down)
    const ownedGadgets = ACTIVE_GADGET_ORDER.filter((id) => hasShopItem(id));
    if (ownedGadgets.length > 0) {
      if (inp.gadgetPrevPressed) {
        this.selectedGadgetIdx = (this.selectedGadgetIdx - 1 + ownedGadgets.length) % ownedGadgets.length;
      } else if (inp.gadgetNextPressed) {
        this.selectedGadgetIdx = (this.selectedGadgetIdx + 1) % ownedGadgets.length;
      }
      if (inp.gadgetActivatePressed) {
        const chosen = ownedGadgets[this.selectedGadgetIdx % ownedGadgets.length];
        if (chosen) this.activateGadget(chosen);
      }
    }
    if (inp.gadgetDirect !== null) {
      const targetId = ACTIVE_GADGET_ORDER[inp.gadgetDirect];
      if (targetId) this.activateGadget(targetId);
    }

    // Tick active 13-second gadget timers
    for (const gid of ACTIVE_GADGET_ORDER) {
      if (this.gadgetRemaining[gid] > 0) {
        this.gadgetRemaining[gid] = Math.max(0, this.gadgetRemaining[gid] - dt);
        if (gid === 'tactical_ration' && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + 4.2 * dt);
        }
        if (this.gadgetRemaining[gid] === 0) {
          if (gid === 'invisibility') {
            this.setPlayerOpacity(1);
            this.showToast('CAMUFLAJE ÓPTICO AGOTADO', '#94a3b8', 1.6);
          } else if (gid === 'grenades' && this.activeSlot === 'grenade') {
            this.activeSlot = this.hasSocom ? 'socom' : this.hasSword ? 'sword' : 'hands';
            this.syncEquippedMeshes();
            this.showToast('GRANADAS AGOTADAS (13s)', '#94a3b8', 1.6);
          } else if (gid === 'super_speed') {
            this.showToast('SUPER VELOCIDAD AGOTADA', '#94a3b8', 1.5);
          } else if (gid === 'shield') {
            this.showToast('🛡️ ESCUDO AGOTADO (13s)', '#94a3b8', 1.6);
          }
        }
      }
    }

    // Reload & Ration shortcuts
    if (inp.reloadPressed) this.startReload();
    if (inp.useRationPressed) this.useRation();

    // Look rotation (Xbox Right Stick or Mouse)
    if (inp.isMouseLook) {
      this.yaw -= inp.lookX;
      this.pitch -= inp.lookY;
    } else {
      this.yaw -= inp.lookX * dt;
      this.pitch -= inp.lookY * dt;
    }
    this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch));

    // Crouch / Sprint / Aim
    this.crouching = inp.crouchHeld;
    this.sprinting = inp.sprintHeld && !this.crouching && inp.moveY > 0.25;
    this.aiming = inp.aimHeld;

    // Horizontal movement (Xbox Left Stick or WASD + Super Speed boost!)
    const speedMult = this.gadgetRemaining.super_speed > 0 ? 1.72 : 1.0;
    const speed = (this.crouching ? 2.8 : this.sprinting ? 7.2 : 5.0) * speedMult;
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const vx = (fwdX * inp.moveY + rightX * inp.moveX) * speed;
    const vz = (fwdZ * inp.moveY + rightZ * inp.moveX) * speed;

    const nextX = this.px + vx * dt;
    if (!this.isWallAt(nextX, this.pz, 0.36)) {
      this.px = nextX;
    }
    const nextZ = this.pz + vz * dt;
    if (!this.isWallAt(this.px, nextZ, 0.36)) {
      this.pz = nextZ;
    }

    // Jump & Gravity (Xbox A / Space — jump cleanly clears Lava Traps!)
    if (inp.jumpPressed && this.grounded) {
      this.pvy = this.gadgetRemaining.super_speed > 0 ? 8.6 : 7.4;
      this.grounded = false;
    }
    this.pvy -= 21 * dt;
    this.py += this.pvy * dt;
    if (this.py <= 0) {
      this.py = 0;
      this.pvy = 0;
      this.grounded = true;
    }

    // Walk cycle & footsteps
    const moveMag = Math.hypot(inp.moveX, inp.moveY);
    if (moveMag > 0.1 && this.grounded) {
      this.walkCycle += dt * (this.sprinting ? 13 : this.crouching ? 6 : 9.5);
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.sprinting ? 0.28 : this.crouching ? 0.56 : 0.4;
        this.sound.playStep(phase.theme.floorType === 'snow');
      }
    }

    // Combat timers & actions
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.recoilTimer > 0) this.recoilTimer -= dt;
    if (this.muzzleTimer > 0) this.muzzleTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    if (this.qubitComboTimer > 0) {
      this.qubitComboTimer -= dt;
      if (this.qubitComboTimer <= 0) this.qubitCombo = 0;
    }

    // Reload finish
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = this.socomMaxMag - this.socomMag;
        const take = Math.min(needed, this.socomReserve);
        this.socomMag += take;
        this.socomReserve -= take;
        this.sound.playReload();
      }
    }

    // Trigger attack (RT / Left Click)
    if (inp.attackPressed || (inp.attackHeld && this.activeSlot === 'sword')) {
      this.triggerAttack();
    }

    // Update Pickups (spin, float, collect)
    for (const p of this.pickups) {
      if (p.collected) continue;
      p.mesh.position.y = p.baseY + Math.sin(this.elapsed * 3.2 + p.id) * 0.14;
      p.mesh.rotation.y += dt * (p.type === 'qubit' ? 2.3 : 1.5);
      if (p.type === 'qubit' && p.mesh.userData.outer) {
        (p.mesh.userData.outer as THREE.Mesh).rotation.x += dt * 1.6;
        (p.mesh.userData.outer as THREE.Mesh).rotation.z -= dt * 1.2;
      }

      const d = Math.hypot(p.x - this.px, p.z - this.pz);
      if (d < 1.15) {
        p.collected = true;
        p.mesh.visible = false;
        this.handlePickup(p);
      }
    }

    // Update 8 Pressure Plates (step on each plate to activate; 8/8 finishes the level!)
    for (const pl of this.plates) {
      if (!pl.activated) {
        pl.rig.beam.rotation.y += dt * 1.4;
        const pulse = 0.55 + 0.4 * Math.sin(this.elapsed * 4.5 + pl.id);
        pl.rig.padMat.emissiveIntensity = pulse;

        const d = Math.hypot(pl.x - this.px, pl.z - this.pz);
        if (d < 0.92 && this.py < 0.35) {
          pl.activated = true;
          this.platesActivated++;
          this.score += 200;
          // Depress Minecraft-style pressure plate and switch to emerald glow!
          pl.rig.pad.position.y = 0.045;
          pl.rig.padMat.color.setHex(0x22c55e);
          pl.rig.padMat.emissive.setHex(0x10b981);
          pl.rig.padMat.emissiveIntensity = 0.85;
          pl.rig.beam.visible = false;

          this.spawnParticles(pl.x, 0.25, pl.z, 0x34d399, 16, 4.2);
          this.input.rumble(0.3, 0.55, 110);

          if (this.platesActivated >= this.platesTotal) {
            this.sound.playPhaseClear();
            this.sound.setAlertMode(false);
            this.score += 1000 + Math.round(this.hp * 5);
            this.input.rumble(0.5, 0.85, 280);
            this.screen = this.phaseIndex + 1 < PHASES.length ? 'phase_clear' : 'victory';
            this.input.exitPointerLock();
            this.pushHud();
            return;
          } else {
            this.sound.playPlatePress(this.platesActivated);
            const left = this.platesTotal - this.platesActivated;
            this.showToast(
              `¡PLACA ACTIVADA! (${this.platesActivated}/${this.platesTotal}) · FALTAN ${left}`,
              '#34d399',
              2.2
            );
          }
        }
      }
    }

    // Update Fixed Lava Floor Traps (hidden unless Trap Detector ON; jumping over avoids them; stepping kills!)
    const trapDetectorOn = this.gadgetRemaining.trap_detector > 0;
    for (const tr of this.traps) {
      const reveal = trapDetectorOn || tr.triggered;
      tr.rig.lavaMesh.visible = reveal;
      tr.rig.warningFrame.visible = trapDetectorOn && !tr.triggered;
      tr.rig.cover.visible = !tr.triggered;

      if (reveal) {
        const lavaMat = tr.rig.lavaMesh.material as THREE.MeshBasicMaterial;
        if (lavaMat.map) {
          lavaMat.map.offset.x = (this.elapsed * 0.12) % 1;
          lavaMat.map.offset.y = (this.elapsed * 0.08) % 1;
        }
      }

      // Check if player stepped on trap while on the ground (jumping clears py >= 0.2!)
      const d = Math.hypot(tr.x - this.px, tr.z - this.pz);
      if (d < 0.78 && this.py < 0.2) {
        tr.triggered = true;
        tr.rig.cover.visible = false;
        tr.rig.lavaMesh.visible = true;
        this.deathCause = 'lava';
        this.hp = 0;
        this.damageFlash = 0.95;
        this.cameraShake = 0.5;
        this.sound.playLavaSplash();
        this.input.rumble(1.0, 0.9, 360);
        this.spawnParticles(this.px, 0.3, this.pz, 0xf97316, 26, 5.5);
        this.spawnParticles(this.px, 0.3, this.pz, 0xfacc15, 16, 4.0);
        this.screen = 'gameover';
        this.sound.setAlertMode(false);
        this.input.exitPointerLock();
        this.pushHud();
        return;
      }
    }

    // Update Secret Doors (shimmer 1x every 4s without detector; always glowing with Secret Detector!)
    const secretDetectorOn = this.gadgetRemaining.secret_detector > 0;
    const naturalCycle = this.elapsed % 4.0;
    const naturalPulse =
      naturalCycle < 0.75 ? Math.sin((naturalCycle / 0.75) * Math.PI) * 0.78 : 0;

    for (const sd of this.secretDoors) {
      if (!sd.opened) {
        sd.rig.shimmerMat.opacity = secretDetectorOn
          ? 0.78 + 0.2 * Math.sin(this.elapsed * 6)
          : naturalPulse;

        // Open when player approaches closely
        const d = Math.hypot(sd.x - this.px, sd.z - this.pz);
        if (d < 2.55) {
          sd.opened = true;
          this.maze.grid[sd.doorRow][sd.doorCol] = 0;
          this.openedSecretRooms.add(sd.id);
          this.openedSecretCells.add(`${sd.chamberCol},${sd.chamberRow}`);
          this.sound.playSecretDoor();
          this.input.rumble(0.3, 0.5, 160);
          this.spawnParticles(sd.x, 1.5, sd.z, 0xfde047, 22, 4.5);
          this.showToast('🚪 ¡PUERTA SECRETA ABIERTA! QUBITS Y PLACAS BONUS DENTRO', '#fde047', 3.4);
        }
      } else if (sd.openProgress < 1) {
        sd.openProgress = Math.min(1, sd.openProgress + dt * 1.9);
        sd.rig.group.position.y = sd.openProgress * (phase.wallHeight + 0.2);
        sd.rig.shimmerMat.opacity = Math.max(0, 1 - sd.openProgress * 2);
        if (sd.openProgress >= 1) sd.rig.group.visible = false;
      }
    }

    // Update Pet Minecraft Wolf (follows player & attacks nearby mobs!)
    this.updateWolf(dt, phase);

    // Update Thrown Grenades (high-damage explosive AoE!)
    this.updateGrenades(dt);

    // Update Enemies (AI + MGS Alert + Attacks)
    this.updateEnemies(dt, phase);

    // Update Projectiles (SOCOM bullets + Skeleton arrows)
    this.updateProjectiles(dt);

    // Update Particles & Snow
    this.updateParticles(dt);
    this.updateSnow(dt);

    // Update Camera & Player Voxel Model Animations
    this.updateCameraAndRig(dt, moveMag);

    // Audio alert ambient & gentle random Minecraft-style background music
    this.sound.setAlertMode(this.alertState === 'ALERT');
    this.sound.tickAmbient(dt);
    this.onDamageFlash(this.damageFlash);
  }

  private handlePickup(p: WorldPickup) {
    if (p.type === 'qubit') {
      this.qubitsCollected++;
      addQubitsToWallet(1);
      this.qubitCombo++;
      this.qubitComboTimer = 4.5;
      this.score += 100 + this.qubitCombo * 15;
      this.sound.playQubit(this.qubitCombo);
      this.input.rumble(0.18, 0.35, 60);
      this.spawnParticles(p.x, p.baseY, p.z, 0xc084fc, 12, 3.2);
      this.showToast(`+1 QUBIT (CARTERA: ${getShopState().wallet})`, '#d8b4fe', 1.6);
    } else if (p.type === 'sword') {
      this.hasSword = true;
      this.activeSlot = 'sword';
      this.score += 300;
      this.sound.playItemPickup();
      this.input.rumble(0.35, 0.5, 110);
      this.spawnParticles(p.x, p.baseY, p.z, 0x38bdf8, 16, 4);
      this.syncEquippedMeshes();
      this.showToast('¡ESPADA OBTENIDA! PULSA RT PARA ATACAR · LT PARA BLOQUEAR', '#38bdf8', 3.4);
    } else if (p.type === 'socom') {
      this.hasSocom = true;
      this.socomMag = this.socomMaxMag;
      this.socomReserve += 24;
      this.activeSlot = 'socom';
      this.score += 350;
      this.sound.playItemPickup();
      this.input.rumble(0.35, 0.5, 110);
      this.spawnParticles(p.x, p.baseY, p.z, 0xfacc15, 16, 4);
      this.syncEquippedMeshes();
      this.showToast('¡PISTOLA SOCOM OBTENIDA! RT DISPARAR · LT MIRA LÁSER · X RECARGAR', '#facc15', 3.6);
    } else if (p.type === 'ammo') {
      this.socomReserve += 18;
      this.score += 75;
      this.sound.playReload();
      this.spawnParticles(p.x, p.baseY, p.z, 0xa3e635, 10, 3);
      this.showToast('+18 MUNICIÓN SOCOM (.45 ACP)', '#a3e635', 2.0);
    } else if (p.type === 'ration') {
      this.rations++;
      this.score += 75;
      this.sound.playItemPickup();
      this.spawnParticles(p.x, p.baseY, p.z, 0x4ade80, 10, 3);
      this.showToast('RACIÓN OBTENIDA · PULSA Y PARA CURARTE', '#4ade80', 2.2);
    }
  }

  private updateWolf(dt: number, phase: PhaseConfig) {
    if (!this.wolf || !this.wolf.alive) return;
    const w = this.wolf;

    if (w.hitFlash > 0) {
      w.hitFlash -= dt;
      const em = w.hitFlash > 0 ? 0xaa2222 : 0x000000;
      for (const m of w.rig.materials) m.emissive.setHex(em);
    }
    if (w.biteCooldown > 0) w.biteCooldown -= dt;

    // Teleport gently if wolf gets too far behind in the maze (just like Minecraft!)
    const distToPlayer = Math.hypot(this.px - w.x, this.pz - w.z);
    if (distToPlayer > 11.5) {
      w.x = this.px;
      w.z = this.pz;
    }

    // Look for nearest enemy within 7m to attack & defend owner!
    let targetEnemy: WorldEnemy | null = null;
    let bestEnemyDist = 7.2;
    for (const e of this.enemies) {
      const ed = Math.hypot(e.x - w.x, e.z - w.z);
      if (ed < bestEnemyDist && this.hasLineOfSight(w.x, w.z, e.x, e.z)) {
        bestEnemyDist = ed;
        targetEnemy = e;
      }
    }

    let moveX = 0;
    let moveZ = 0;
    if (targetEnemy) {
      const dx = targetEnemy.x - w.x;
      const dz = targetEnemy.z - w.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 1.05) {
        moveX = dx / d;
        moveZ = dz / d;
      } else if (w.biteCooldown <= 0) {
        w.biteCooldown = 0.9;
        this.sound.playWolfBark();
        this.damageEnemy(targetEnemy, 26, dx, dz);
      }
      // Enemy fights back against the Wolf if close
      if (d < 1.35 && Math.random() < dt * 0.85) {
        w.hp = Math.max(0, w.hp - Math.round(9 * phase.enemyDamageScale));
        w.hitFlash = 0.16;
        if (w.hp <= 0) {
          w.alive = false;
          w.rig.root.visible = false;
          this.spawnParticles(w.x, 0.5, w.z, 0xd4d4d0, 14, 3.5);
          this.showToast('🐺 TU LOBO HA CAÍDO EN ESTA MISIÓN (VOLVERÁ EN LA SIGUIENTE)', '#f87171', 3.0);
          return;
        }
      }
    } else if (distToPlayer > 1.75) {
      const dx = this.px - w.x;
      const dz = this.pz - w.z;
      moveX = dx / (distToPlayer || 1);
      moveZ = dz / (distToPlayer || 1);
    }

    if (Math.hypot(moveX, moveZ) > 0.05) {
      const sp = targetEnemy ? 5.6 : 5.2;
      const nx = w.x + moveX * sp * dt;
      const nz = w.z + moveZ * sp * dt;
      if (!this.isWallAt(nx, w.z, 0.28)) w.x = nx;
      if (!this.isWallAt(w.x, nz, 0.28)) w.z = nz;
      w.yaw = Math.atan2(moveX, moveZ);
      w.walkCycle += dt * 12;
    }

    w.rig.root.position.set(w.x, 0, w.z);
    w.rig.root.rotation.y = w.yaw;
    const sw = Math.hypot(moveX, moveZ) > 0.05 ? Math.sin(w.walkCycle) * 0.6 : 0;
    w.rig.legs[0].rotation.x = sw;
    w.rig.legs[1].rotation.x = -sw;
    w.rig.legs[2].rotation.x = -sw;
    w.rig.legs[3].rotation.x = sw;
    // Happy wagging tail scaled by Wolf HP!
    w.rig.tail.rotation.y = Math.sin(this.elapsed * 9) * 0.35;
    w.rig.tail.rotation.x = -0.15 + (w.hp / w.maxHp) * 0.45;
  }

  private updateGrenades(dt: number) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vy -= 18 * dt;

      const nx = g.x + g.vx * dt;
      const nz = g.z + g.vz * dt;
      if (this.isWallAt(nx, g.z, 0.18)) g.vx *= -0.45;
      else g.x = nx;
      if (this.isWallAt(g.x, nz, 0.18)) g.vz *= -0.45;
      else g.z = nz;

      g.y += g.vy * dt;
      if (g.y < 0.16) {
        g.y = 0.16;
        g.vy = Math.abs(g.vy) * 0.35;
        g.vx *= 0.72;
        g.vz *= 0.72;
      }

      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;

      // Explode on direct enemy contact OR when fuse finishes!
      const hitEnemy = this.enemies.some((e) => Math.hypot(e.x - g.x, e.z - g.z) < 0.9);
      if (g.fuse <= 0 || hitEnemy) {
        this.sound.playExplosion();
        this.input.rumble(0.95, 0.8, 300);
        this.cameraShake = 0.42;
        this.spawnParticles(g.x, g.y + 0.2, g.z, 0xf97316, 28, 7.5);
        this.spawnParticles(g.x, g.y + 0.2, g.z, 0xfef08a, 18, 5.5);

        // Massive 95 AoE damage (> 2.5x SOCOM!) within 4.3m
        for (const e of [...this.enemies]) {
          const d = Math.hypot(e.x - g.x, e.z - g.z);
          if (d < 4.3) {
            const dmg = Math.round(95 * (1 - d / 5.5));
            this.damageEnemy(e, Math.max(55, dmg), e.x - g.x, e.z - g.z);
          }
        }

        this.worldGroup.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number, phase: PhaseConfig) {
    let anyAlerted = false;
    const playerInvisible = this.gadgetRemaining.invisibility > 0;
    const detectRange = playerInvisible ? 0 : this.crouching ? 6.2 : this.sprinting ? 13.5 : 10.2;

    for (const enemy of [...this.enemies]) {
      if (enemy.hitFlash > 0) {
        enemy.hitFlash -= dt;
        const em = enemy.hitFlash > 0 ? 0xaa2222 : 0x000000;
        for (const m of enemy.model.materials) m.emissive.setHex(em);
      }

      if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;

      const dx = this.px - enemy.x;
      const dz = this.pz - enemy.z;
      const dist = Math.hypot(dx, dz);
      const canSee = dist < detectRange && this.hasLineOfSight(enemy.x, enemy.z, this.px, this.pz);

      if (canSee) {
        if (!enemy.alerted) {
          enemy.alerted = true;
          this.sound.playAlert();
          this.showToast('¡ALERTA! ENEMIGO DETECTADO', '#ef4444', 1.8);
        }
        enemy.alertTimer = 7.5;
      } else if (enemy.alerted) {
        enemy.alertTimer -= dt;
        if (enemy.alertTimer <= 0) {
          enemy.alerted = false;
        }
      }

      if (enemy.alerted) anyAlerted = true;
      if (enemy.model.alertBadge) {
        enemy.model.alertBadge.visible = enemy.alerted;
      }

      let moveX = 0;
      let moveZ = 0;

      if (enemy.alerted) {
        // CREEPER special exploding logic!
        if (enemy.type === 'creeper') {
          if (dist < 2.35) {
            if (!enemy.fusing) {
              enemy.fusing = true;
              enemy.fuseTimer = 1.35;
              this.sound.playCreeperHiss();
            }
          } else if (dist > 4.2 && enemy.fusing) {
            enemy.fusing = false;
            enemy.fuseTimer = 0;
            enemy.model.root.scale.set(1, 1, 1);
            for (const m of enemy.model.materials) m.emissive.setHex(0x000000);
          }

          if (enemy.fusing) {
            enemy.fuseTimer -= dt;
            const pulse = Math.sin(enemy.fuseTimer * 36) > 0;
            const swell = 1 + (1.35 - Math.max(0, enemy.fuseTimer)) * 0.24;
            enemy.model.root.scale.set(swell, swell, swell);
            for (const m of enemy.model.materials) {
              m.emissive.setHex(pulse ? 0xffffff : 0x226622);
            }
            if (enemy.fuseTimer <= 0) {
              // BOOM!
              this.sound.playExplosion();
              this.input.rumble(1.0, 0.9, 380);
              this.cameraShake = 0.55;
              this.spawnParticles(enemy.x, 1.0, enemy.z, 0xf97316, 28, 7.5);
              this.spawnParticles(enemy.x, 1.0, enemy.z, 0xfef08a, 16, 5.5);
              if (dist < 4.5) {
                const expDmg = Math.round((46 * (1 - dist / 5.2)) * phase.enemyDamageScale);
                this.damagePlayer(Math.max(12, expDmg), dx / (dist || 1), dz / (dist || 1));
              }
              this.worldGroup.remove(enemy.model.root);
              this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
              continue;
            }
          }
        }

        // SKELETON ranged archer AI
        if (enemy.type === 'skeleton' && canSee && dist < 11.5 && dist > 3.6) {
          enemy.yaw = Math.atan2(dx, dz);
          if (enemy.attackCooldown <= 0) {
            enemy.attackCooldown = 1.65 / phase.enemySpeedScale;
            this.sound.playBowTwang();
            const len = Math.hypot(dx, dz) || 1;
            const arrowMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.08, 0.55),
              new THREE.MeshBasicMaterial({ color: 0xf8fafc })
            );
            arrowMesh.position.set(enemy.x, 1.32, enemy.z);
            arrowMesh.lookAt(this.px, this.py + 1.2, this.pz);
            this.worldGroup.add(arrowMesh);
            this.projectiles.push({
              fromPlayer: false,
              x: enemy.x,
              y: 1.32,
              z: enemy.z,
              vx: (dx / len) * 15,
              vy: ((this.py + 1.1 - 1.32) / Math.max(0.25, len / 15)),
              vz: (dz / len) * 15,
              damage: Math.round(16 * phase.enemyDamageScale),
              life: 1.8,
              mesh: arrowMesh
            });
          }
        } else if (!enemy.fusing) {
          // Chase via direct LOS or BFS corridor navigation
          if (canSee) {
            moveX = dx / (dist || 1);
            moveZ = dz / (dist || 1);
          } else {
            enemy.pathTimer -= dt;
            if (enemy.pathTimer <= 0 || !enemy.pathTarget) {
              enemy.pathTimer = 0.45;
              enemy.pathTarget = this.findNextStepWorld(enemy.x, enemy.z, this.px, this.pz);
            }
            if (enemy.pathTarget) {
              const tx = enemy.pathTarget.x - enemy.x;
              const tz = enemy.pathTarget.z - enemy.z;
              const td = Math.hypot(tx, tz) || 1;
              moveX = tx / td;
              moveZ = tz / td;
            }
          }
        }

        // Zombie melee bite
        if (enemy.type === 'zombie' && dist < 1.35 && enemy.attackCooldown <= 0) {
          enemy.attackCooldown = 1.05;
          this.damagePlayer(Math.round(16 * phase.enemyDamageScale), dx / (dist || 1), dz / (dist || 1));
        }
      } else {
        // Patrol corridors calmly
        enemy.patrolTimer -= dt;
        if (enemy.patrolTimer <= 0) {
          enemy.patrolTimer = 1.8 + Math.random() * 2.0;
          const dirs = [
            { x: 1, z: 0 },
            { x: -1, z: 0 },
            { x: 0, z: 1 },
            { x: 0, z: -1 }
          ];
          const pick = dirs[Math.floor(Math.random() * dirs.length)];
          enemy.patrolDir = pick;
        }
        moveX = enemy.patrolDir.x * 0.45;
        moveZ = enemy.patrolDir.z * 0.45;
      }

      // Move enemy with wall collision
      if (Math.hypot(moveX, moveZ) > 0.05) {
        const sp = enemy.speed;
        const nx = enemy.x + moveX * sp * dt;
        const nz = enemy.z + moveZ * sp * dt;
        let blocked = false;
        if (!this.isWallAt(nx, enemy.z, 0.38)) {
          enemy.x = nx;
        } else {
          blocked = true;
        }
        if (!this.isWallAt(enemy.x, nz, 0.38)) {
          enemy.z = nz;
        } else {
          blocked = true;
        }
        if (blocked && !enemy.alerted) {
          enemy.patrolTimer = 0;
        }
        enemy.yaw = Math.atan2(moveX, moveZ);
        enemy.walkCycle += dt * (enemy.alerted ? 9 : 5);
      }

      // Apply transform & limb walk animation
      enemy.model.root.position.set(enemy.x, 0, enemy.z);
      enemy.model.root.rotation.y = enemy.yaw;
      const swing = Math.sin(enemy.walkCycle) * 0.55;
      enemy.model.leftLeg.rotation.x = swing;
      enemy.model.rightLeg.rotation.x = -swing;
      if (enemy.type === 'creeper') {
        enemy.model.leftArm.rotation.x = -swing;
        enemy.model.rightArm.rotation.x = swing;
      }
    }

    if (anyAlerted) {
      this.alertState = 'ALERT';
      this.cautionTimer = 4.0;
    } else if (this.cautionTimer > 0) {
      this.cautionTimer -= dt;
      this.alertState = 'CAUTION';
    } else {
      this.alertState = 'NORMAL';
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);

      let remove = pr.life <= 0 || pr.y < 0.05 || this.isWallAt(pr.x, pr.z, 0.12);

      if (!remove && pr.fromPlayer) {
        for (const enemy of [...this.enemies]) {
          const d = Math.hypot(enemy.x - pr.x, enemy.z - pr.z);
          if (d < 0.58 && pr.y >= 0 && pr.y <= 2.0) {
            const isHeadshot = pr.y > 1.38;
            this.damageEnemy(enemy, isHeadshot ? Math.round(pr.damage * 1.45) : pr.damage, pr.vx, pr.vz);
            if (isHeadshot) {
              this.showToast('¡DISPARO CRÍTICO SOCOM!', '#facc15', 1.1);
            }
            remove = true;
            break;
          }
        }
      } else if (!remove && !pr.fromPlayer) {
        const d = Math.hypot(this.px - pr.x, this.pz - pr.z);
        if (d < 0.52 && Math.abs(pr.y - (this.py + 1.0)) < 0.9) {
          this.damagePlayer(pr.damage, pr.vx, pr.vz);
          remove = true;
        }
      }

      if (remove) {
        if (this.isWallAt(pr.x, pr.z, 0.15)) {
          this.spawnParticles(pr.x, pr.y, pr.z, pr.fromPlayer ? 0xfef08a : 0xd4d4d8, 5, 2.5);
        }
        this.worldGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 12 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.06, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const sc = Math.max(0.01, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(sc);
      if (pt.life <= 0) {
        this.worldGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private updateCameraAndRig(dt: number, moveMag: number) {
    const targetFov = this.activeSlot === 'socom' && this.aiming ? 54 : this.sprinting ? 78 : 72;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 12);
    this.camera.updateProjectionMatrix();

    const eyeH = this.crouching ? 1.18 : 1.56;
    const bob = moveMag > 0.1 && this.grounded ? Math.sin(this.walkCycle) * 0.045 : 0;
    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.45 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.45 : 0;

    // Update Solid Snake voxel model (for 3rd-person view!)
    this.playerModel.root.position.set(this.px, this.py, this.pz);
    this.playerModel.root.rotation.y = this.yaw + Math.PI;
    this.playerModel.root.scale.y = this.crouching ? 0.84 : 1.0;

    const limbSwing = moveMag > 0.1 ? Math.sin(this.walkCycle) * 0.65 : 0;
    this.playerModel.leftLeg.rotation.x = limbSwing;
    this.playerModel.rightLeg.rotation.x = -limbSwing;
    this.playerModel.leftArm.rotation.x = -limbSwing * 0.7;
    if (this.activeSlot === 'socom' && this.hasSocom) {
      this.playerModel.rightArm.rotation.x = -Math.PI * 0.46 + this.pitch * 0.6;
    } else if (this.swingTimer > 0) {
      this.playerModel.rightArm.rotation.x = -Math.PI * 0.65 + Math.sin(this.swingTimer * 24) * 1.1;
    } else {
      this.playerModel.rightArm.rotation.x = limbSwing * 0.7;
    }
    if (this.playerModel.bandanaTails) {
      this.playerModel.bandanaTails.rotation.x = 0.2 + Math.sin(this.elapsed * 5 + this.walkCycle) * 0.18 + (this.sprinting ? 0.4 : 0);
    }

    // Update 3D Energy Shield Aura position & rotation (visible in 3rd person!)
    const shieldOn = this.gadgetRemaining.shield > 0 && this.screen === 'playing';
    this.shieldAura.visible = shieldOn && this.cameraMode === 'third';
    if (this.shieldAura.visible) {
      this.shieldAura.position.set(this.px, this.py + 1.04, this.pz);
      this.shieldAura.rotation.y = this.elapsed * 1.8;
    }

    if (this.cameraMode === 'first') {
      this.camera.position.set(this.px + shakeX, this.py + eyeH + bob + shakeY, this.pz);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camera.rotation.z = 0;

      // First-person weapon animations
      this.fpRig.socomLaser.visible = this.activeSlot === 'socom' && this.hasSocom && (this.aiming || true);
      this.fpRig.muzzleFlash.visible = this.muzzleTimer > 0;

      const swayX = Math.cos(this.walkCycle * 0.5) * 0.018 * moveMag;
      const swayY = Math.abs(Math.sin(this.walkCycle)) * 0.02 * moveMag;
      this.fpRig.root.position.set(swayX, -swayY, 0);

      // Sword slash / block animation
      if (this.activeSlot === 'sword') {
        if (this.swingTimer > 0) {
          const p = 1 - this.swingTimer / 0.24;
          const arc = Math.sin(p * Math.PI);
          this.fpRig.swordGroup.rotation.set(-arc * 0.9, arc * 0.7, -arc * 0.45);
          this.fpRig.swordGroup.position.set(-arc * 0.22, -arc * 0.1, -arc * 0.18);
        } else if (this.aiming) {
          this.fpRig.swordGroup.rotation.set(0.25, 0.7, 0.5);
          this.fpRig.swordGroup.position.set(-0.2, 0.04, 0.05);
        } else {
          this.fpRig.swordGroup.rotation.set(0, 0, 0);
          this.fpRig.swordGroup.position.set(0, 0, 0);
        }
      }

      // SOCOM aim / recoil / reload animation
      if (this.activeSlot === 'socom') {
        const aimShiftX = this.aiming ? -0.18 : 0;
        const aimShiftY = this.aiming ? 0.06 : 0;
        const recoilZ = this.recoilTimer > 0 ? 0.09 : 0;
        const reloadDip = this.reloadTimer > 0 ? -0.22 : 0;
        this.fpRig.socomGroup.position.set(aimShiftX, aimShiftY + reloadDip, recoilZ);
        this.fpRig.socomGroup.rotation.x = this.recoilTimer > 0 ? 0.16 : this.reloadTimer > 0 ? -0.45 : 0;
      }

      // Bare hands punch animation
      if (this.activeSlot === 'hands') {
        const punch = this.swingTimer > 0 ? Math.sin((1 - this.swingTimer / 0.24) * Math.PI) : 0;
        this.fpRig.handsGroup.position.set(-punch * 0.14, punch * 0.08, -punch * 0.28);
      }
    } else {
      // Third-Person Tactical Camera with wall collision pull-in!
      const backDist = this.aiming ? 2.1 : 3.2;
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const sideX = Math.cos(this.yaw) * 0.45;
      const sideZ = -Math.sin(this.yaw) * 0.45;

      let actualDist = backDist;
      for (let d = 0.6; d <= backDist; d += 0.2) {
        const cx = this.px - fwdX * d + sideX;
        const cz = this.pz - fwdZ * d + sideZ;
        if (this.isWallAt(cx, cz, 0.28)) {
          actualDist = Math.max(0.55, d - 0.25);
          break;
        }
      }

      const camX = this.px - fwdX * actualDist + sideX + shakeX;
      const camZ = this.pz - fwdZ * actualDist + sideZ;
      const camY = this.py + 2.05 - this.pitch * 0.9 + shakeY;

      this.camera.position.set(camX, Math.max(0.5, camY), camZ);
      this.camera.lookAt(
        this.px + fwdX * 6,
        this.py + 1.35 + Math.sin(this.pitch) * 4,
        this.pz + fwdZ * 6
      );
    }
  }

  private updateMenuPreview(dt: number) {
    this.menuTime += dt;
    this.elapsed += dt;
    this.updateSnow(dt);

    // Show selected playable character standing proudly in Shadow Moses!
    this.shieldAura.visible = false;
    const useSwordPreview =
      this.characterId === 'ninja' || this.characterId === 'steve' || this.characterId === 'alex';
    this.playerModel.root.visible = true;
    this.fpRig.root.visible = false;
    this.thirdPersonSword.visible = useSwordPreview;
    this.thirdPersonSocom.visible = !useSwordPreview;
    this.thirdPersonRation.visible = false;

    this.playerModel.root.position.set(this.px, 0, this.pz);
    this.playerModel.root.rotation.y = this.menuTime * 0.55;
    this.playerModel.rightArm.rotation.x = -Math.PI * 0.42;
    this.playerModel.leftArm.rotation.x = 0.1;
    this.playerModel.leftLeg.rotation.x = 0;
    this.playerModel.rightLeg.rotation.x = 0;
    if (this.playerModel.bandanaTails) {
      this.playerModel.bandanaTails.rotation.x = 0.25 + Math.sin(this.menuTime * 4) * 0.15;
    }

    const r = 3.1;
    this.camera.position.set(
      this.px + Math.sin(this.menuTime * 0.35) * r,
      1.75 + Math.sin(this.menuTime * 0.8) * 0.12,
      this.pz + Math.cos(this.menuTime * 0.35) * r
    );
    this.camera.lookAt(this.px, 1.15, this.pz);
  }

  private pushHud() {
    const gpStatus = this.input.getGamepadStatus();
    const shopState = getShopState();
    const ownedGadgets = ACTIVE_GADGET_ORDER.filter((id) => shopState.owned.includes(id));
    const activeSelectedId = ownedGadgets[this.selectedGadgetIdx % Math.max(1, ownedGadgets.length)] ?? null;

    const gadgets: GadgetHudState[] = ACTIVE_GADGET_ORDER.map((id) => ({
      id,
      owned: shopState.owned.includes(id),
      used: this.gadgetUsed[id],
      remaining: this.gadgetRemaining[id],
      selected: id === activeSelectedId
    }));

    const snap: HudSnapshot = {
      screen: this.screen,
      phase: PHASES[this.phaseIndex],
      character: getCharacterById(this.characterId),
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      hasWolf: shopState.owned.includes('wolf'),
      wolfHp: this.wolf ? Math.ceil(this.wolf.hp) : 0,
      wolfMaxHp: this.wolf ? this.wolf.maxHp : 100,
      wolfAlive: Boolean(this.wolf && this.wolf.alive),
      platesActivated: this.platesActivated,
      platesTotal: this.platesTotal,
      qubitsCollected: this.qubitsCollected,
      qubitsTotal: this.qubitsTotal,
      walletQubits: shopState.wallet,
      gadgets,
      invisible: this.gadgetRemaining.invisibility > 0,
      superSpeed: this.gadgetRemaining.super_speed > 0,
      shielded: this.gadgetRemaining.shield > 0,
      deathCause: this.deathCause,
      hasSword: this.hasSword,
      hasSocom: this.hasSocom,
      socomMag: this.socomMag,
      socomMaxMag: this.socomMaxMag,
      socomReserve: this.socomReserve,
      reloading: this.reloadTimer > 0,
      rations: this.rations,
      activeSlot: this.activeSlot,
      cameraMode: this.cameraMode,
      alertState: this.alertState,
      crouching: this.crouching,
      sprinting: this.sprinting,
      aiming: this.aiming,
      kills: this.kills,
      elapsed: this.elapsed,
      score: this.score,
      gamepadConnected: gpStatus.connected,
      gamepadName: gpStatus.name,
      toastText: this.toastTimer > 0 ? this.toastText : '',
      toastColor: this.toastColor,
      muted: this.sound.isMuted(),
      sensitivity: this.input.sensitivity
    };
    this.onHudUpdate(snap);
  }

  private loop = (now: number) => {
    this.animFrameId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    const inp = this.input.poll();

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
    }

    if (this.screen === 'playing') {
      this.updatePlaying(dt, inp);
      // Render Stealth Soliton Radar (NO traps, NO enemies, NO unopened secret doors!)
      const radarPlates: RadarPlate[] = this.plates.map((pl) => ({
        x: pl.x,
        z: pl.z,
        activated: pl.activated,
        hidden: pl.secretRoomId !== undefined && !this.openedSecretRooms.has(pl.secretRoomId)
      }));
      const radarPickups: RadarPickup[] = this.pickups.map((p) => ({
        x: p.x,
        z: p.z,
        type: p.type,
        collected: p.collected,
        hidden: p.secretRoomId !== undefined && !this.openedSecretRooms.has(p.secretRoomId)
      }));
      const radarWolf: RadarWolf | null =
        this.wolf && this.wolf.alive ? { x: this.wolf.x, z: this.wolf.z } : null;

      this.radar.render(
        this.maze,
        this.px,
        this.pz,
        this.yaw,
        radarPlates,
        radarPickups,
        radarWolf,
        this.openedSecretCells,
        this.alertState,
        this.elapsed
      );
    } else {
      this.updateMenuPreview(dt);
      if (inp.menuConfirm || inp.menuUp || inp.menuDown || inp.menuLeft || inp.menuRight || inp.slotNextPressed || inp.slotPrevPressed) {
        this.sound.unlock();
      }
      this.sound.tickAmbient(dt);
      this.onMenuNav(inp);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.pushHud();
    }
  };

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    this.sound.dispose();
  }
}
