import type { ReminderItem } from './reminders';

export const NOTIFIED_KEY = 'the-living-planner-notified-v1';
export const SNOOZE_KEY = 'the-living-planner-snoozed-v1';
export const SNOOZE_MINUTES = 10;

export type SnoozeMap = Record<string, string>;
export type NotifiedList = string[];

export function reminderKey(item: Pick<ReminderItem, 'id' | 'date' | 'time'>): string {
  return `${item.id}|${item.date}|${item.time}`;
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readNotified(storage: Storage | null = safeStorage()): NotifiedList {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(NOTIFIED_KEY) || '[]') as unknown;
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string') : [];
  } catch {
    return [];
  }
}

export function writeNotified(list: Iterable<string>, storage: Storage | null = safeStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(NOTIFIED_KEY, JSON.stringify(Array.from(new Set(list)).slice(-240)));
  } catch {
    // Notification bookkeeping is non-critical.
  }
}

export function parseSnoozes(raw: string | null): SnoozeMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: SnoozeMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

export function serializeSnoozes(map: SnoozeMap): string {
  return JSON.stringify(map);
}

export function splitSnoozes(map: SnoozeMap, now: Date = new Date()): { active: SnoozeMap; expiredKeys: string[] } {
  const active: SnoozeMap = {};
  const expiredKeys: string[] = [];
  const nowMs = now.getTime();
  for (const [key, until] of Object.entries(map)) {
    if (Date.parse(until) > nowMs) active[key] = until;
    else expiredKeys.push(key);
  }
  return { active, expiredKeys };
}

export function snoozeUntil(key: string, minutes: number = SNOOZE_MINUTES, now: Date = new Date()): string {
  return new Date(now.getTime() + minutes * 60 * 1000).toISOString();
}

export function readSnoozes(storage: Storage | null = safeStorage()): SnoozeMap {
  if (!storage) return {};
  try {
    return parseSnoozes(storage.getItem(SNOOZE_KEY));
  } catch {
    return {};
  }
}

export function writeSnoozes(map: SnoozeMap, storage: Storage | null = safeStorage()): void {
  if (!storage) return;
  try {
    if (Object.keys(map).length === 0) storage.removeItem(SNOOZE_KEY);
    else storage.setItem(SNOOZE_KEY, serializeSnoozes(map));
  } catch {
    // Snoozing is best-effort if storage is full.
  }
}

export function isSnoozed(map: SnoozeMap, key: string, now: Date = new Date()): boolean {
  const until = map[key];
  return Boolean(until && Date.parse(until) > now.getTime());
}

/* ---------------------------------- Ring ---------------------------------- */

type AudioContextCtor = typeof AudioContext;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  const Ctor = window.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function playChime(ctx: AudioContext): void {
  try {
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // Resuming may need a user gesture; the notes below are still scheduled.
  }
  const notes = [659.25, 783.99, 1046.5];
  const base = ctx.currentTime + 0.03;
  notes.forEach((freq, index) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = base + index * 0.18;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    } catch {
      // Audio is a nice-to-have; never let it break the reminder.
    }
  });
}

export interface RingHandle {
  stop: () => void;
}

export function vibrateReminder(pattern: number | number[] = [300, 150, 300]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
  } catch {
    // Vibration is unsupported or blocked; ignore.
  }
}

export function stopVibration(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(0);
  } catch {
    // ignore
  }
}

/** Plays a soft repeated chime for at most `maxMs`, then stops on its own. */
export function startReminderChime(options: { intervalMs?: number; maxMs?: number } = {}): RingHandle {
  const intervalMs = options.intervalMs ?? 2600;
  const maxMs = options.maxMs ?? 15_000;
  const ctx = getAudioContext();
  if (!ctx) return { stop: () => undefined };
  let stopped = false;
  let interval: ReturnType<typeof setInterval> | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (interval !== undefined) clearInterval(interval);
    if (timeout !== undefined) clearTimeout(timeout);
    try {
      void ctx.close();
    } catch {
      // ignore
    }
  };
  playChime(ctx);
  interval = setInterval(() => {
    if (!stopped) playChime(ctx);
  }, intervalMs);
  timeout = setTimeout(stop, maxMs);
  return { stop };
}

export function previewReminderRing(): void {
  vibrateReminder();
  const handle = startReminderChime({ intervalMs: 1500, maxMs: 3500 });
  setTimeout(() => handle.stop(), 3600);
}
