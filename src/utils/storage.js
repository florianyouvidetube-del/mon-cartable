import { ESSENTIALS_DEFAULT } from '../data/defaultSupplies';

const STORAGE_KEY = 'mon_cartable_state_v1';

export const DEFAULT_STATE = {
  // 'connect' | 'wizard' | 'app'
  stage: 'connect',
  account: null, // { provider: 'ecoledirecte' | 'pronote' | 'demo' | 'manual', studentName, schoolName, auth? }
  lessons: [], // Array of { id, subject, date, startTime, endTime, period, room, teacher, canceled }
  weeklyTemplate: null, // For demo/manual mode: { 1: [...], 2: [...], ... }
  suppliesBySubject: {}, // { 'Français': ['Cahier de Français', ...], ... }
  essentials: ESSENTIALS_DEFAULT, // Items always in bag (trousse, agenda...)
  showEssentials: true,
  tempItems: [], // Array of { id, date: 'YYYY-MM-DD', period: 'morning' | 'afternoon' | 'both', label: string, note?: string }
  checkedMap: {}, // { '2026-12-02|both': { 'itemKey': true } }
  defaultPeriod: 'both', // 'morning' | 'afternoon' | 'both'
  lastSyncedAt: null,
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
