/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories must use require() */
import type { ScheduleEntry } from '@ou-campus-map/shared-types';

import {
  describeStart,
  formatClockTime,
  formatDays,
  nextClass,
  parseTimeInput,
  timeToMinutes,
  todaysBuildingIds,
  validateEntry,
} from '../schedule';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const entry = (over: Partial<ScheduleEntry>): ScheduleEntry => ({
  id: 'e1',
  course_code: 'CS 2413',
  course_title: 'Data Structures',
  building_id: 'devon',
  room: '120',
  days_of_week: [1, 3, 5],
  start_time: '09:30',
  end_time: '10:20',
  term: null,
  ...over,
});

// Wednesday 2026-12-02, 08:00 local time.
const wed8am = new Date(2026, 11, 2, 8, 0);

describe('time parsing', () => {
  it.each([
    ['9:30 AM', '09:30'],
    ['9:30am', '09:30'],
    ['1pm', '13:00'],
    ['12:15 PM', '12:15'],
    ['12:00 a.m.', '00:00'],
    ['13:05', '13:05'],
    ['9:30', '09:30'],
  ])('reads %s as %s', (raw, expected) => {
    expect(parseTimeInput(raw)).toBe(expected);
  });

  it.each(['', 'noon', '25:00', '13pm', '9:75'])('rejects %s', (raw) => {
    expect(parseTimeInput(raw)).toBeNull();
  });

  it('handles Postgres HH:MM:SS times', () => {
    expect(timeToMinutes('13:05:00')).toBe(13 * 60 + 5);
  });

  it('formats times and days for display', () => {
    expect(formatClockTime('13:05')).toBe('1:05 PM');
    expect(formatClockTime('00:10')).toBe('12:10 AM');
    expect(formatDays([5, 1, 3])).toBe('MWF');
    expect(formatDays([2, 4])).toBe('TTh');
  });
});

describe('nextClass', () => {
  it('returns the next class later today', () => {
    const next = nextClass([entry({})], wed8am)!;
    expect(next.entry.id).toBe('e1');
    expect(next.inProgress).toBe(false);
    expect(next.start).toEqual(new Date(2026, 11, 2, 9, 30));
    expect(describeStart(next, wed8am)).toBe('Today at 9:30 AM');
  });

  it('flags a class that is in progress', () => {
    const now = new Date(2026, 11, 2, 9, 45);
    const next = nextClass([entry({})], now)!;
    expect(next.inProgress).toBe(true);
    expect(describeStart(next, now)).toBe('In progress until 10:20 AM');
  });

  it('picks the earliest upcoming class across entries', () => {
    const entries = [
      entry({ id: 'late', start_time: '14:00', end_time: '15:15' }),
      entry({ id: 'early', start_time: '08:30', end_time: '09:20' }),
    ];
    expect(nextClass(entries, wed8am)!.entry.id).toBe('early');
  });

  it('rolls over to tomorrow once today is done', () => {
    const now = new Date(2026, 11, 2, 18, 0);
    const next = nextClass([entry({ id: 'tth', days_of_week: [2, 4] })], now)!;
    expect(next.start).toEqual(new Date(2026, 11, 3, 9, 30));
    expect(describeStart(next, now)).toBe('Tomorrow at 9:30 AM');
  });

  it('says "starts in N min" when it is close', () => {
    const now = new Date(2026, 11, 2, 9, 10);
    expect(describeStart(nextClass([entry({})], now)!, now)).toBe('Starts in 20 min');
  });

  it('returns null with no classes', () => {
    expect(nextClass([], wed8am)).toBeNull();
  });
});

describe('todaysBuildingIds', () => {
  it('includes only buildings with a class today', () => {
    const ids = todaysBuildingIds(
      [
        entry({ building_id: 'devon', days_of_week: [3] }),
        entry({ building_id: 'dale', days_of_week: [2, 4] }),
        entry({ building_id: null, days_of_week: [3] }),
      ],
      wed8am,
    );
    expect([...ids]).toEqual(['devon']);
  });
});

describe('validateEntry', () => {
  const ok = { ...entry({}) };
  it('accepts a complete entry', () => {
    expect(validateEntry(ok)).toBeNull();
  });
  it('requires a course, a day and a valid time range', () => {
    expect(validateEntry({ ...ok, course_code: ' ' })).toMatch(/course code/);
    expect(validateEntry({ ...ok, days_of_week: [] })).toMatch(/day/);
    expect(validateEntry({ ...ok, start_time: '' })).toMatch(/start time/);
    expect(validateEntry({ ...ok, end_time: '09:00' })).toMatch(/end after/);
  });
});
