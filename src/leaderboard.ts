import { DifficultyId } from './types';

export interface LeaderboardEntry {
  id: string;
  name: string;
  timeSec: number;
  qubits: number;
  qubitsTotal: number;
  kills: number;
  createdAt: number;
}

type LeaderboardStore = Record<DifficultyId, LeaderboardEntry[]>;

const STORAGE_KEY = 'mob_maze_solid_top10_v1';
const LAST_NAME_KEY = 'mob_maze_solid_last_name_v1';
const MAX_ENTRIES = 10;

function emptyStore(): LeaderboardStore {
  return {
    pacifico: [],
    facil: [],
    normal: [],
    dificil: []
  };
}

function loadStore(): LeaderboardStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<LeaderboardStore>;
    return {
      pacifico: Array.isArray(parsed.pacifico) ? parsed.pacifico : [],
      facil: Array.isArray(parsed.facil) ? parsed.facil : [],
      normal: Array.isArray(parsed.normal) ? parsed.normal : [],
      dificil: Array.isArray(parsed.dificil) ? parsed.dificil : []
    };
  } catch {
    return emptyStore();
  }
}

function saveStore(store: LeaderboardStore) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatRecordTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function getLastPlayerName(): string {
  try {
    return localStorage.getItem(LAST_NAME_KEY) || 'SNAKE';
  } catch {
    return 'SNAKE';
  }
}

export function saveLastPlayerName(name: string) {
  try {
    localStorage.setItem(LAST_NAME_KEY, name);
  } catch {
    // Ignore
  }
}

export function getTop10(phaseId: DifficultyId): LeaderboardEntry[] {
  const store = loadStore();
  return [...store[phaseId]]
    .sort((a, b) => a.timeSec - b.timeSec || b.qubits - a.qubits)
    .slice(0, MAX_ENTRIES);
}

export function qualifiesForTop10(phaseId: DifficultyId, timeSec: number): boolean {
  const list = getTop10(phaseId);
  if (list.length < MAX_ENTRIES) return true;
  return timeSec < list[list.length - 1].timeSec;
}

export function addLeaderboardEntry(
  phaseId: DifficultyId,
  data: { name: string; timeSec: number; qubits: number; qubitsTotal: number; kills: number }
): { entry: LeaderboardEntry; rank: number; list: LeaderboardEntry[] } {
  const cleanName = (data.name.trim() || 'SNAKE').toUpperCase().slice(0, 14);
  saveLastPlayerName(cleanName);

  const store = loadStore();
  const entry: LeaderboardEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    timeSec: Math.round(data.timeSec * 100) / 100,
    qubits: data.qubits,
    qubitsTotal: data.qubitsTotal,
    kills: data.kills,
    createdAt: Date.now()
  };

  const merged = [...store[phaseId], entry]
    .sort((a, b) => a.timeSec - b.timeSec || b.qubits - a.qubits)
    .slice(0, MAX_ENTRIES);

  store[phaseId] = merged;
  saveStore(store);

  const rank = merged.findIndex((e) => e.id === entry.id) + 1;
  return { entry, rank, list: merged };
}
