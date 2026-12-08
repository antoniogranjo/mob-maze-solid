import { ShopItemConfig, ShopItemId } from './types';

export const GADGET_DURATION_SEC = 13;

export const SHOP_ITEMS: ShopItemConfig[] = [
  {
    id: 'secret_detector',
    name: 'Detector de Puertas Secretas',
    shortName: 'PUERTAS',
    icon: '🚪',
    price: 270,
    durationSec: GADGET_DURATION_SEC,
    hotkey: '5',
    description: 'Revela constantemente las puertas secretas ocultas en las paredes durante 13 s.'
  },
  {
    id: 'trap_detector',
    name: 'Detector de Trampas',
    shortName: 'TRAMPAS',
    icon: '🔥',
    price: 320,
    durationSec: GADGET_DURATION_SEC,
    hotkey: '6',
    description: 'Ilumina todas las trampas de lava del suelo durante 13 s para saltarlas sin caer.'
  },
  {
    id: 'grenades',
    name: 'Granadas Tácticas',
    shortName: 'GRANADAS',
    icon: '💣',
    price: 520,
    durationSec: GADGET_DURATION_SEC,
    hotkey: '7',
    description: 'Activa granadas explosivas durante 13 s (95 de daño en área, mucho más que la SOCOM).'
  },
  {
    id: 'tactical_ration',
    name: 'Ración Táctica Pro',
    shortName: 'RACIÓN+',
    icon: '🍱',
    price: 410,
    durationSec: GADGET_DURATION_SEC,
    hotkey: '8',
    description: 'Cura +35 HP al instante y regenera salud continuamente durante 13 s.'
  },
  {
    id: 'invisibility',
    name: 'Invisibilidad (Camuflaje)',
    shortName: 'INVISIBLE',
    icon: '👻',
    price: 730,
    durationSec: GADGET_DURATION_SEC,
    hotkey: '9',
    description: 'Camuflaje óptico durante 13 s: Zombies, Creepers y Esqueletos no te ven ni te atacan.'
  },
  {
    id: 'super_speed',
    name: 'Super Velocidad',
    shortName: 'TURBO',
    icon: '⚡',
    price: 620,
    durationSec: GADGET_DURATION_SEC,
    hotkey: '0',
    description: 'Aumenta muchísimo tu velocidad y salto durante 13 s. Ideal para récords Top 10.'
  },
  {
    id: 'shield',
    name: 'Escudo de Energía',
    shortName: 'ESCUDO',
    icon: '🛡️',
    price: 575,
    durationSec: GADGET_DURATION_SEC,
    hotkey: 'F',
    description: 'Te protege de todos los enemigos durante 13 s: aunque te ataquen no te hacen ningún daño.'
  },
  {
    id: 'wolf',
    name: 'Lobo de Minecraft (Mascota)',
    shortName: 'LOBO',
    icon: '🐺',
    price: 845,
    durationSec: null,
    hotkey: 'AUTO',
    description: 'Tu mascota permanente toda la misión: te sigue, muerde a los enemigos y tiene su propia vida.'
  }
];

export const ACTIVE_GADGET_ORDER: ShopItemId[] = [
  'secret_detector',
  'trap_detector',
  'grenades',
  'tactical_ration',
  'invisibility',
  'super_speed',
  'shield'
];

interface ShopState {
  wallet: number;
  owned: ShopItemId[];
}

const STORAGE_KEY = 'mob_maze_solid_shop_v1';

function loadState(): ShopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { wallet: 0, owned: [] };
    const parsed = JSON.parse(raw) as Partial<ShopState>;
    return {
      wallet: typeof parsed.wallet === 'number' && parsed.wallet >= 0 ? Math.floor(parsed.wallet) : 0,
      owned: Array.isArray(parsed.owned) ? (parsed.owned as ShopItemId[]) : []
    };
  } catch {
    return { wallet: 0, owned: [] };
  }
}

function saveState(st: ShopState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore
  }
}

export function getShopState(): ShopState {
  return loadState();
}

export function addQubitsToWallet(amount: number): number {
  const st = loadState();
  st.wallet += Math.max(0, Math.floor(amount));
  saveState(st);
  return st.wallet;
}

export function hasShopItem(id: ShopItemId): boolean {
  return loadState().owned.includes(id);
}

export function buyShopItem(id: ShopItemId): { ok: boolean; reason?: string; state: ShopState } {
  const item = SHOP_ITEMS.find((i) => i.id === id);
  const st = loadState();
  if (!item) return { ok: false, reason: 'Artículo no encontrado', state: st };
  if (st.owned.includes(id)) return { ok: false, reason: 'Ya lo tienes', state: st };
  if (st.wallet < item.price) {
    return { ok: false, reason: `Te faltan ${item.price - st.wallet} Qubits`, state: st };
  }
  st.wallet -= item.price;
  st.owned.push(id);
  saveState(st);
  return { ok: true, state: st };
}
