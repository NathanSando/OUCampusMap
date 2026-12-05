import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScheduleEntry, ScheduleEntryInput } from '@ou-campus-map/shared-types';
import type { SupabaseClient } from '@supabase/supabase-js';

/*
 * Class schedule (Tier 2, design doc §2 T2.1). Signed-in users keep their schedule in the
 * `schedule_entries` table (private to them via RLS). Signed-out users — and demo mode — keep
 * it on this device only, so the feature still works without an account.
 */

/** Display order for day pickers: Monday first. Values match Date.getDay(). */
export const WEEKDAYS = [
  { day: 1, short: 'M', label: 'Monday' },
  { day: 2, short: 'T', label: 'Tuesday' },
  { day: 3, short: 'W', label: 'Wednesday' },
  { day: 4, short: 'Th', label: 'Thursday' },
  { day: 5, short: 'F', label: 'Friday' },
  { day: 6, short: 'Sa', label: 'Saturday' },
  { day: 0, short: 'Su', label: 'Sunday' },
] as const;

// ---------- pure helpers ----------

/** Minutes since midnight for "HH:MM" or "HH:MM:SS" (Postgres `time`), else null. */
export function timeToMinutes(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(t.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/**
 * Parse what a person types into a time field: "9:30 AM", "1pm", "13:05", "9:30".
 * Returns 24h "HH:MM", or null if it isn't a time.
 */
export function parseTimeInput(raw: string): string | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m?\.?$|^(\d{1,2}):(\d{2})$/i.exec(raw.trim());
  if (!m) return null;
  let h: number;
  let min: number;
  if (m[3]) {
    h = Number(m[1]);
    min = Number(m[2] ?? 0);
    if (h < 1 || h > 12) return null;
    const pm = m[3].toLowerCase() === 'p';
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  } else {
    h = Number(m[4]);
    min = Number(m[5]);
  }
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/** "13:05" → "1:05 PM". */
export function formatClockTime(t: string): string {
  const mins = timeToMinutes(t);
  if (mins == null) return t;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "MWF", "TTh", … in Monday-first order. */
export function formatDays(days: number[]): string {
  return WEEKDAYS.filter((d) => days.includes(d.day))
    .map((d) => d.short)
    .join('');
}

export interface UpcomingClass {
  entry: ScheduleEntry;
  start: Date;
  end: Date;
  inProgress: boolean;
}

/** The class happening now, or the next one to start within the coming week. */
export function nextClass(entries: ScheduleEntry[], now: Date = new Date()): UpcomingClass | null {
  let best: UpcomingClass | null = null;
  for (let offset = 0; offset < 8; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    for (const entry of entries) {
      if (!entry.days_of_week.includes(day.getDay())) continue;
      const s = timeToMinutes(entry.start_time);
      const e = timeToMinutes(entry.end_time);
      if (s == null || e == null) continue;
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, s);
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, e);
      if (end <= now) continue;
      if (!best || start < best.start) {
        best = { entry, start, end, inProgress: start <= now };
      }
    }
    if (best) return best;
  }
  return best;
}

/** Buildings with a class today — highlighted on the map. */
export function todaysBuildingIds(entries: ScheduleEntry[], now: Date = new Date()): Set<string> {
  const ids = new Set<string>();
  for (const e of entries) {
    if (e.building_id && e.days_of_week.includes(now.getDay())) ids.add(e.building_id);
  }
  return ids;
}

/** "in 25 min", "in 3 h", "tomorrow at 9:30 AM", "Wednesday at 1:00 PM". */
export function describeStart(c: UpcomingClass, now: Date = new Date()): string {
  if (c.inProgress) return `In progress until ${formatClockTime(hhmm(c.end))}`;
  const mins = Math.round((c.start.getTime() - now.getTime()) / 60000);
  const sameDay = c.start.toDateString() === now.toDateString();
  if (sameDay && mins < 60) return `Starts in ${Math.max(mins, 1)} min`;
  const at = formatClockTime(hhmm(c.start));
  if (sameDay) return `Today at ${at}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (c.start.toDateString() === tomorrow.toDateString()) return `Tomorrow at ${at}`;
  const label = WEEKDAYS.find((d) => d.day === c.start.getDay())?.label ?? '';
  return `${label} at ${at}`;
}

const hhmm = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Returns an error message for the form, or null if the entry is valid. */
export function validateEntry(input: ScheduleEntryInput): string | null {
  if (!input.course_code.trim()) return 'Enter a course code, e.g. CS 2413.';
  if (input.days_of_week.length === 0) return 'Pick at least one day.';
  const s = timeToMinutes(input.start_time);
  const e = timeToMinutes(input.end_time);
  if (s == null) return 'Enter a start time, e.g. 9:30 AM.';
  if (e == null) return 'Enter an end time, e.g. 10:20 AM.';
  if (e <= s) return 'The class has to end after it starts.';
  return null;
}

const sortEntries = (list: ScheduleEntry[]) =>
  [...list].sort(
    (a, b) =>
      (timeToMinutes(a.start_time) ?? 0) - (timeToMinutes(b.start_time) ?? 0) ||
      a.course_code.localeCompare(b.course_code),
  );

const normalizeRow = (row: ScheduleEntry): ScheduleEntry => ({
  ...row,
  // Postgres returns `time` as HH:MM:SS.
  start_time: row.start_time.slice(0, 5),
  end_time: row.end_time.slice(0, 5),
});

// ---------- storage ----------

export interface ScheduleStore {
  list(): Promise<ScheduleEntry[]>;
  add(input: ScheduleEntryInput): Promise<void>;
  update(id: string, input: ScheduleEntryInput): Promise<void>;
  remove(id: string): Promise<void>;
}

const LOCAL_KEY = 'schedule.entries.v1';

async function readLocal(): Promise<ScheduleEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as ScheduleEntry[]) : [];
  } catch {
    return [];
  }
}

const writeLocal = (list: ScheduleEntry[]) => AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(list));

export const localScheduleStore: ScheduleStore = {
  list: async () => sortEntries(await readLocal()),
  add: async (input) => {
    const id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await writeLocal([...(await readLocal()), { ...input, id }]);
  },
  update: async (id, input) => {
    await writeLocal((await readLocal()).map((e) => (e.id === id ? { ...input, id } : e)));
  },
  remove: async (id) => {
    await writeLocal((await readLocal()).filter((e) => e.id !== id));
  },
};

export function remoteScheduleStore(client: SupabaseClient, userId: string): ScheduleStore {
  const table = () => client.from('schedule_entries');
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
  };
  return {
    list: async () => {
      const { data, error } = await table()
        .select(
          'id, course_code, course_title, building_id, room, days_of_week, start_time, end_time, term',
        )
        .eq('user_id', userId);
      if (error) throw new Error(error.message);
      return sortEntries(((data ?? []) as ScheduleEntry[]).map(normalizeRow));
    },
    add: async (input) => check(await table().insert({ ...input, user_id: userId })),
    update: async (id, input) => check(await table().update(input).eq('id', id)),
    remove: async (id) => check(await table().delete().eq('id', id)),
  };
}
