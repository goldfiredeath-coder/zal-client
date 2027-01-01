import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { IndexeddbPersistence } from 'y-indexeddb';

let yDoc: Y.Doc | null = null;
let yProvider: WebsocketProvider | null = null;
let yPersistence: IndexeddbPersistence | null = null;
let healHandlers: { online: () => void; visibility: () => void; focus: () => void; interval: number } | null = null;
let localUserId = 0;
let lastForceSyncAt = 0;

export function getSyncState(): boolean {
  return Boolean(yProvider && yProvider.wsconnected && yProvider.synced);
}

export function forceSync(): void {
  if (!yProvider) return;
  const now = Date.now();
  if (now - lastForceSyncAt < 3000) return;
  lastForceSyncAt = now;
  try {
    yProvider.disconnect();
  } catch {
    // ignore
  }
  try {
    yProvider.connect();
  } catch {
    // ignore
  }
}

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

let connectGeneration = 0;

export function connect(roomId: string) {
  void roomId;
  if (yDoc) return;

  const generation = ++connectGeneration;
  const doc = new Y.Doc();
  yDoc = doc;

  doc.on('update', () => {
    window.dispatchEvent(new Event('yjs-change'));
  });

  const persistence = new IndexeddbPersistence('zal-db', doc);
  yPersistence = persistence;
  persistence.on('synced', () => {
    window.dispatchEvent(new Event('yjs-change'));
  });

  const startProvider = () => {
    if (generation !== connectGeneration || yDoc !== doc) return;

    const provider = new WebsocketProvider(getServerUrl(), 'sync', doc, {
      connect: true,
      resyncInterval: 5000,
    });
    yProvider = provider;

    provider.on('status', () => {
      window.dispatchEvent(new Event('yjs-status'));
    });

    provider.on('sync', (isSynced: boolean) => {
      if (isSynced) {
        applyRecovery();
      }
      window.dispatchEvent(new Event('yjs-status'));
      window.dispatchEvent(new Event('yjs-change'));
    });

    const healConnection = () => {
      if (!yProvider) return;
      if (!yProvider.wsconnected) {
        yProvider.connect();
      }
    };

    const recoverConnection = () => {
      if (!yProvider) return;
      const now = Date.now();
      if (now - lastForceSyncAt < 3000) return;
      // Fresh handshake guarantees full bidirectional sync even if some
      // local updates failed to send over a silently dead socket.
      forceSync();
    };

    const onOnline = () => recoverConnection();
    const onFocus = () => healConnection();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') recoverConnection();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    const checkInterval = window.setInterval(() => {
      if (yProvider && !yProvider.wsconnected) {
        yProvider.connect();
      }
    }, 10000);

    healHandlers = { online: onOnline, visibility: onVisibility, focus: onFocus, interval: checkInterval };

    window.dispatchEvent(new Event('yjs-status'));

    localUserId = Math.floor(Math.random() * 10000);
    updateLocalAwareness();

    provider.awareness.on('update', () => {
      window.dispatchEvent(new Event('awareness-change'));
    });
  };

  // Wait until the local IndexedDB copy is fully loaded before connecting
  // to the server, so the initial sync sends the stored state, not an empty doc.
  const whenSynced = (persistence as unknown as { whenSynced?: Promise<unknown> }).whenSynced;
  let providerStarted = false;
  let fallbackTimer = 0;
  const startOnce = () => {
    if (providerStarted) return;
    providerStarted = true;
    window.clearTimeout(fallbackTimer);
    startProvider();
  };

  if (whenSynced && typeof whenSynced.then === 'function') {
    fallbackTimer = window.setTimeout(startOnce, 1800);
    whenSynced.then(startOnce, startOnce);
  } else {
    persistence.on('synced', startOnce);
  }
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

export function isBusyDate(date: string): boolean {
  if (!yDoc) return false;
  return yDoc.getMap<any>('busy').has(date);
}

export function toggleBusyDate(date: string): void {
  if (!yDoc) return;
  const busy = yDoc.getMap<any>('busy');
  if (busy.has(date)) {
    busy.delete(date);
  } else {
    busy.set(date, true);
  }
}

export interface StrengthEntry {
  weight: string;
  sets: string;
  reps: string;
  time?: string;
}

export interface StrengthPersonData {
  [exerciseId: string]: StrengthEntry;
}

export interface StrengthDayData {
  roma: StrengthPersonData;
  zhenya: StrengthPersonData;
}

export function getBodyWeightForDate(date: string, person: 'roma' | 'zhenya'): number | null {
  if (!yDoc) return null;

  const days = yDoc.getMap<any>('days');
  const field = person === 'roma' ? 'weightRoma' : 'weightZhenya';
  const keys = Array.from(days.keys() as Iterable<string>)
    .filter((key) => key <= date)
    .sort()
    .reverse();

  for (const key of keys) {
    const entry = days.get(key);
    if (!entry) continue;
    const day = readDay(entry);
    const match = (day[field] || '').replace(',', '.').match(/\d+(?:\.\d+)?/);
    if (match) {
      const num = Number(match[0]);
      if (Number.isFinite(num)) return num;
    }
  }
  return null;
}

function readStrengthEntry(raw: any): StrengthEntry | null {
  if (!raw) return null;
  const get = (key: string): any => (raw instanceof Y.Map ? raw.get(key) : raw[key]);
  const entry = {
    weight: get('weight') || '',
    sets: get('sets') || '',
    reps: get('reps') || '',
    time: get('time') || '',
  };
  if (!entry.weight && !entry.sets && !entry.reps && !entry.time) return null;
  return entry;
}

function readStrengthPerson(raw: any): StrengthPersonData {
  const result: StrengthPersonData = {};
  if (!(raw instanceof Y.Map)) return result;

  raw.forEach((value: any, key: string) => {
    const entry = readStrengthEntry(value);
    if (entry) result[key] = entry;
  });
  return result;
}

export function getStrengthData(date: string): StrengthDayData {
  const empty: StrengthDayData = { roma: {}, zhenya: {} };
  if (!yDoc) return empty;

  const dateMap = yDoc.getMap<any>('strength').get(date);
  if (!(dateMap instanceof Y.Map)) return empty;

  return {
    roma: readStrengthPerson(dateMap.get('roma')),
    zhenya: readStrengthPerson(dateMap.get('zhenya')),
  };
}

export function getAllStrength(): Record<string, StrengthDayData> {
  const result: Record<string, StrengthDayData> = {};
  if (!yDoc) return result;

  yDoc.getMap<any>('strength').forEach((_value: any, date: string) => {
    result[date] = getStrengthData(date);
  });
  return result;
}

function ensureNestedMap(parent: Y.Map<any>, key: string): Y.Map<any> {
  const existing = parent.get(key);
  if (existing instanceof Y.Map) return existing;
  const created = new Y.Map<any>();
  parent.set(key, created);
  return created;
}

export function saveStrengthEntry(
  date: string,
  person: 'roma' | 'zhenya',
  exerciseId: string,
  entry: StrengthEntry,
) {
  if (!yDoc) return;

  const root = yDoc.getMap<any>('strength');
  const dateMap = ensureNestedMap(root, date);
  const personMap = ensureNestedMap(dateMap, person);
  const exerciseMap = ensureNestedMap(personMap, exerciseId);

  exerciseMap.set('weight', entry.weight);
  exerciseMap.set('sets', entry.sets);
  exerciseMap.set('reps', entry.reps);
  exerciseMap.set('time', entry.time || '');
}

export function deleteStrengthEntry(date: string, person: 'roma' | 'zhenya', exerciseId: string) {
  if (!yDoc) return;

  const dateMap = yDoc.getMap<any>('strength').get(date);
  if (!(dateMap instanceof Y.Map)) return;

  const personMap = dateMap.get(person);
  if (!(personMap instanceof Y.Map)) return;

  personMap.delete(exerciseId);
}

export function disconnect() {
  connectGeneration += 1;
  if (healHandlers) {
    window.removeEventListener('online', healHandlers.online);
    window.removeEventListener('focus', healHandlers.focus);
    document.removeEventListener('visibilitychange', healHandlers.visibility);
    clearInterval(healHandlers.interval);
    healHandlers = null;
  }
  yPersistence?.destroy();
  yProvider?.destroy();
  yDoc?.destroy();
  yPersistence = null;
  yProvider = null;
  yDoc = null;
}
