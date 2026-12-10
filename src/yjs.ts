import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { IndexeddbPersistence } from 'y-indexeddb';

let yDoc: Y.Doc | null = null;
let yProvider: WebsocketProvider | null = null;
let yPersistence: IndexeddbPersistence | null = null;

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

export function getYMap() {
  return yDoc?.getMap('gym-date');
}

const SEED_DAYS: Record<string, Record<string, string>> = {
  '2026-12-10': {
    historyRoma: 'Присед 140 3 на 3, жим гантелей 45кг 4 подхода (в двух подходах сам поднял гантели)',
  },
};

function applySeeds() {
  if (!yDoc) return;
  const days = yDoc.getMap<any>('days');

  for (const [date, seed] of Object.entries(SEED_DAYS)) {
    const prev = days.get(date);
    const next = prev
      ? { ...prev }
      : {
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
          updatedAt: Date.now(),
        };

    let changed = false;
    for (const [key, value] of Object.entries(seed)) {
      if (!next[key]) {
        next[key] = value;
        changed = true;
      }
    }

    if (changed) days.set(date, next);
  }
}

export function connect(roomId: string) {
  if (yDoc) return;

  yDoc = new Y.Doc();

  yDoc.on('update', () => {
    window.dispatchEvent(new Event('yjs-change'));
  });

  yPersistence = new IndexeddbPersistence('zal-db', yDoc);
  yPersistence.on('synced', () => {
    applySeeds();
    window.dispatchEvent(new Event('yjs-change'));
  });

  yProvider = new WebsocketProvider('wss://zal-server.layero.app', 'sync', yDoc, {
    connect: true,
  });

  const myId = Math.floor(Math.random() * 10000);
  yProvider.awareness.setLocalState({
    user: { name: `User ${myId}`, id: myId },
  });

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
  if (!yDoc) return { time: '16:00', place: '', workout: [], bet: '', betText: '', milk: '', milkBuyer: '', historyRoma: '', historyZhenya: '', weightRoma: '', weightZhenya: '', updatedAt: 0 };
  const days = yDoc.getMap<any>('days');

  const raw = days.get(date);
  if (!raw) return { time: '16:00', place: '', workout: [], bet: '', betText: '', milk: '', milkBuyer: '', historyRoma: '', historyZhenya: '', weightRoma: '', weightZhenya: '', updatedAt: 0 };

  return {
    time: raw.time || '16:00',
    place: raw.place || '',
    workout: Array.isArray(raw.workout) ? raw.workout : raw.workout ? [raw.workout] : [],
    bet: (raw.bet as 'yes' | 'no' | '') || '',
    betText: raw.betText || '',
    milk: (raw.milk as 'yes' | 'no' | '') || '',
    milkBuyer: raw.milkBuyer || '',
    historyRoma: raw.historyRoma || '',
    historyZhenya: raw.historyZhenya || '',
    weightRoma: raw.weightRoma || '',
    weightZhenya: raw.weightZhenya || '',
    updatedAt: raw.updatedAt || 0,
  };
}

function mainParams(data: any): string {
  return JSON.stringify([
    data.time,
    data.place,
    data.workout,
    data.bet,
    data.betText,
    data.milk,
    data.milkBuyer,
  ]);
}

export function saveDayData(date: string, data: DayData) {
  if (!yDoc) return;
  const days = yDoc.getMap<any>('days');
  const prev = days.get(date);

  days.set(date, {
    time: data.time,
    place: data.place,
    workout: data.workout,
    bet: data.bet,
    betText: data.betText,
    milk: data.milk,
    milkBuyer: data.milkBuyer,
    historyRoma: data.historyRoma,
    historyZhenya: data.historyZhenya,
    weightRoma: data.weightRoma,
    weightZhenya: data.weightZhenya,
    updatedAt: prev && mainParams(prev) === mainParams(data) ? prev.updatedAt || Date.now() : Date.now(),
  });
}

export function saveHistoryData(
  date: string,
  history: { historyRoma: string; historyZhenya: string; weightRoma: string; weightZhenya: string },
) {
  if (!yDoc) return;
  const days = yDoc.getMap<any>('days');
  const prev = days.get(date);
  if (!prev) return;

  days.set(date, { ...prev, ...history });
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
