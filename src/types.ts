export type DifficultyId = 'pacifico' | 'facil' | 'normal' | 'dificil';

export type CharacterId = 'snake' | 'steve' | 'garrett' | 'vegeta' | 'alex' | 'ninja';

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  shortName: string;
  origin: string;
  accentColor: string;
  sleeveColor: number;
  gloveColor: number;
}

export type EnemyType = 'zombie' | 'creeper' | 'skeleton';

export type PickupType = 'qubit' | 'sword' | 'socom' | 'ammo' | 'ration';

export type HotbarSlotId = 'hands' | 'sword' | 'socom' | 'ration';

export type CameraMode = 'first' | 'third';

export type AlertState = 'NORMAL' | 'ALERT' | 'CAUTION';

export interface PhaseTheme {
  id: DifficultyId;
  wallType: 'helipad' | 'hangar' | 'warhead' | 'rex';
  floorType: 'snow' | 'hangar' | 'warhead' | 'rex';
  ceilingType: 'night_sky' | 'hangar' | 'warhead' | 'rex';
  fogColor: number;
  fogNear: number;
  fogFar: number;
  ambientColor: number;
  ambientIntensity: number;
  dirLightColor: number;
  dirLightIntensity: number;
  accentLightColor: number;
  hasSnow: boolean;
  openSky: boolean;
  skyTopColor: string;
  skyBottomColor: string;
}

export interface PhaseConfig {
  index: number;
  id: DifficultyId;
  name: string;
  difficultyLabel: string;
  locationName: string;
  codecCallsign: string;
  codecMessage: string;
  mazeCols: number;
  mazeRows: number;
  cellSize: number;
  wallHeight: number;
  plateCount: number;
  qubitCount: number;
  enemyCounts: Record<EnemyType, number>;
  enemySpeedScale: number;
  enemyDamageScale: number;
  ammoCrates: number;
  rationCount: number;
  loopFactor: number; // extra openings in maze for tactical flanking
  theme: PhaseTheme;
}

export interface InputState {
  moveX: number; // -1 left, +1 right
  moveY: number; // -1 back, +1 forward
  lookX: number; // yaw delta per second (stick) or pixel delta (mouse)
  lookY: number; // pitch delta per second (stick) or pixel delta (mouse)
  isMouseLook: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  crouchHeld: boolean;
  sprintHeld: boolean;
  attackPressed: boolean;
  attackHeld: boolean;
  aimHeld: boolean;
  reloadPressed: boolean;
  useRationPressed: boolean;
  slotPrevPressed: boolean;
  slotNextPressed: boolean;
  slotDirect: number | null; // 0..3
  toggleCameraPressed: boolean;
  pausePressed: boolean;
  // Menu navigation from Xbox controller
  menuUp: boolean;
  menuDown: boolean;
  menuLeft: boolean;
  menuRight: boolean;
  menuConfirm: boolean;
  menuBack: boolean;
  gamepadConnected: boolean;
  gamepadName: string;
}
