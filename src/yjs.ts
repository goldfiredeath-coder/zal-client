import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { IndexeddbPersistence } from 'y-indexeddb';

let yDoc: Y.Doc | null = null;
let yProvider: WebsocketProvider | null = null;
let yPersistence: IndexeddbPersistence | null = null;
let localUserId = 0;

const USER_NAME_KEY = 'zal-user-name';

export function getUserName(): string {
  try {
    return localStorage.getItem(USER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

function updateLocalAwareness(): void {
  if (!yProvider) return;
  const name = getUserName() || `User ${localUserId}`;
  yProvider.awareness.setLocalState({ user: { name, id: localUserId } });
}

export function setUserName(name: string): void {
  const trimmed = name.trim();
  if (!trimmed) return;
  try {
    localStorage.setItem(USER_NAME_KEY, trimmed);
  } catch {
    // localStorage may be unavailable
  }
  updateLocalAwareness();
}

export function clearUserName(): void {
  try {
    localStorage.removeItem(USER_NAME_KEY);
  } catch {
    // localStorage may be unavailable
  }
}

export interface DayData {
  time: string;
  place: string;
  workout: string[];
  bet: 'yes' | 'no' | '';
  betText: string;
  milk: 'yes' | 'no' | '';
  milkBuyer: string;
  historyRoma: string;
  historyZhenya: string;
  weightRoma: string;
  weightZhenya: string;
  updatedAt?: number;
}

const MAIN_FIELDS = ['time', 'place', 'workout', 'bet', 'betText', 'milk', 'milkBuyer'] as const;

const RECOVERY_DAYS: Record<string, Partial<DayData>> = {
  '2026-12-10': {
    historyRoma: 'Присед 140 3 на 3, жим гантелей 45кг 4 подхода (в двух подходах сам поднял гантели)',
    historyZhenya: 'Поднял хуй к носу',
    weightRoma: '103',
    weightZhenya: 'Жирный',
  },
  '2026-12-12': {
    historyRoma: 'Тоже самое но бицепс 70кг',
    historyZhenya: 'Становая, бицепс, тяга',
    weightRoma: '102,5',
    weightZhenya: '92,5',
  },
  '2026-12-14': {
    historyRoma: 'Присед 150 на 1',
    weightRoma: '104',
    weightZhenya: '92,6',
  },
  '2026-12-16': {
    weightRoma: '103',
  },
  '2026-12-19': {
    weightRoma: '103',
  },
};

function emptyDay(): DayData {
  return {
    time: '16:00',
    place: '',
    workout: [],
    bet: '',
    betText: '',
    milk: '',
    milkBuyer: '',
    historyRoma: '',
    historyZhenya: '',
    weightRoma: '',
    weightZhenya: '',
    updatedAt: 0,
  };
}

function normalizeWorkout(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string' && value) return [value];
  return [];
}

function readDay(entry: any): DayData {
  const get = (key: string): any => (entry instanceof Y.Map ? entry.get(key) : entry?.[key]);
  const day = emptyDay();

  return {
    ...day,
    time: get('time') || day.time,
    place: get('place') || '',
    workout: normalizeWorkout(get('workout')),
    bet: (get('bet') as DayData['bet']) || '',
    betText: get('betText') || '',
    milk: (get('milk') as DayData['milk']) || '',
    milkBuyer: get('milkBuyer') || '',
    historyRoma: get('historyRoma') || '',
    historyZhenya: get('historyZhenya') || '',
    weightRoma: get('weightRoma') || '',
    weightZhenya: get('weightZhenya') || '',
    updatedAt: get('updatedAt') || 0,
  };
}

function mainSignature(day: DayData): string {
  return JSON.stringify(MAIN_FIELDS.map(field => day[field]));
}

function writeDay(days: Y.Map<any>, date: string, day: DayData): void {
  const fields: Record<string, unknown> = {
    time: day.time,
    place: day.place,
    workout: day.workout,
    bet: day.bet,
    betText: day.betText,
    milk: day.milk,
    milkBuyer: day.milkBuyer,
    historyRoma: day.historyRoma,
    historyZhenya: day.historyZhenya,
    weightRoma: day.weightRoma,
    weightZhenya: day.weightZhenya,
    updatedAt: day.updatedAt ?? 0,
  };

  const prev = days.get(date);

  if (prev instanceof Y.Map) {
    for (const [key, value] of Object.entries(fields)) {
      prev.set(key, value);
    }
    return;
  }

  const entry = new Y.Map<any>();
  for (const [key, value] of Object.entries(fields)) {
    entry.set(key, value);
  }
  days.set(date, entry);
}

const RECOVERY_FLAG = 'zal-seed-2026-12-v2';

function applyRecovery(): void {
  if (!yDoc) return;

  try {
    if (localStorage.getItem(RECOVERY_FLAG)) return;
  } catch {
    // localStorage may be unavailable — recover anyway
  }

  const days = yDoc.getMap<any>('days');

  for (const [date, patch] of Object.entries(RECOVERY_DAYS)) {
    const existing = days.get(date);
    const day = existing ? readDay(existing) : emptyDay();
    let changed = false;

    for (const [key, value] of Object.entries(patch)) {
      const current = day[key as keyof DayData];
      const isEmpty = Array.isArray(current) ? current.length === 0 : !current;
      if (isEmpty) {
        (day as any)[key] = value;
        changed = true;
      }
    }

    if (changed) {
      if (!existing) day.updatedAt = Date.now();
      writeDay(days, date, day);
    }
  }

  try {
    localStorage.setItem(RECOVERY_FLAG, '1');
  } catch {
    // ignore
  }
}

export function getYMap() {
  return yDoc?.getMap('gym-date');
}

function getServerUrl(): string {
  if (import.meta.env.DEV) return 'ws://localhost:1234';
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}`;
}

export function connect(roomId: string) {
  void roomId;
  if (yDoc) return;

  yDoc = new Y.Doc();

  yDoc.on('update', () => {
    window.dispatchEvent(new Event('yjs-change'));
  });

  yPersistence = new IndexeddbPersistence('zal-db', yDoc);
  yPersistence.on('synced', () => {
    window.dispatchEvent(new Event('yjs-change'));
  });

  yProvider = new WebsocketProvider(getServerUrl(), 'sync', yDoc, {
    connect: true,
  });

  yProvider.on('sync', (isSynced: boolean) => {
    if (isSynced) {
      applyRecovery();
    }
    window.dispatchEvent(new Event('yjs-change'));
  });

  localUserId = Math.floor(Math.random() * 10000);
  updateLocalAwareness();

  yProvider.awareness.on('update', () => {
    window.dispatchEvent(new Event('awareness-change'));
  });
}

export function getUsers() {
  if (!yProvider) return new Map<number, string>();
  const states = yProvider.awareness.getStates();
  const users = new Map<number, string>();
  for (const [id, state] of Array.from(states.entries())) {
    if (state && typeof state === 'object' && 'user' in state) {
      const s = state as any;
      users.set(s.user?.id || id, s.user?.name || `User ${id}`);
    }
  }
  return users;
}

export function getDayData(date: string): DayData {
  if (!yDoc) return emptyDay();

  const entry = yDoc.getMap<any>('days').get(date);
  return entry ? readDay(entry) : emptyDay();
}

export function saveDayData(date: string, data: DayData) {
  if (!yDoc) return;

  const days = yDoc.getMap<any>('days');
  const prevEntry = days.get(date);
  const prevDay = prevEntry ? readDay(prevEntry) : null;
  const updatedAt = prevDay && mainSignature(prevDay) === mainSignature(data)
    ? prevDay.updatedAt || Date.now()
    : Date.now();

  writeDay(days, date, { ...data, updatedAt });
}

export function saveHistoryData(
  date: string,
  history: { historyRoma: string; historyZhenya: string; weightRoma: string; weightZhenya: string },
) {
  if (!yDoc) return;

  const days = yDoc.getMap<any>('days');
  const prevEntry = days.get(date);
  if (!prevEntry) return;

  const day = readDay(prevEntry);
  writeDay(days, date, {
    ...day,
    ...history,
  });
}

export function hasDayData(date: string): boolean {
  if (!yDoc) return false;
  return yDoc.getMap<any>('days').has(date);
}

export function getBookedDates(): string[] {
  if (!yDoc) return [];
  return Array.from(yDoc.getMap<any>('days').keys());
}

export function clearDayData(date: string) {
  if (!yDoc) return;
  yDoc.getMap<any>('days').delete(date);
}

export function disconnect() {
  yPersistence?.destroy();
  yProvider?.destroy();
  yDoc?.destroy();
  yPersistence = null;
  yProvider = null;
  yDoc = null;
}
