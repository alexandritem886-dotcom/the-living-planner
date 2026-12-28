import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonthsToKey,
  addYearsToKey,
  daysInMonth,
  diffDays,
  formatMinutes,
  formatTime12,
  formatTimeRange,
  fromParts,
  getDaysInRange,
  getMonthGrid,
  getZonedParts,
  isLeapYear,
  isValidDateKey,
  isValidTimezone,
  lastNDays,
  todayInTimezone,
  weekDates,
  weekStartKey,
  weekdayIndex,
  yearsAround,
  zonedDateTimeToUtc,
} from '../lib/dates';

describe('leap years and month lengths', () => {
  it('detects leap years using Gregorian rules', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2027)).toBe(false);
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
  });

  it('knows how many days each February has', () => {
    expect(daysInMonth(2027, 1)).toBe(28);
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(daysInMonth(2027, 11)).toBe(31);
    expect(daysInMonth(2027, 3)).toBe(30);
  });

  it('validates date keys strictly', () => {
    expect(isValidDateKey('2027-02-28')).toBe(true);
    expect(isValidDateKey('2027-02-29')).toBe(false);
    expect(isValidDateKey('2028-02-29')).toBe(true);
    expect(isValidDateKey('2027-13-01')).toBe(false);
    expect(isValidDateKey('2027-00-10')).toBe(false);
    expect(isValidDateKey('27-01-01')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
  });
});

describe('date arithmetic across arbitrary years', () => {
  it('adds days across year and leap-day boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2029-02-28', 1)).toBe('2029-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2030-01-01', 365)).toBe('2031-01-01');
    expect(addDays('2031-01-01', 365)).toBe('2032-01-01');
    expect(addDays('2031-01-01', 366)).toBe('2032-01-02');
  });

  it('clamps month arithmetic to the last valid day', () => {
    expect(addMonthsToKey('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsToKey('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsToKey('2027-12-15', 1)).toBe('2028-01-15');
    expect(addMonthsToKey('2027-03-31', -1)).toBe('2027-02-28');
    expect(addMonthsToKey('2027-05-31', -3)).toBe('2027-02-28');
    expect(addMonthsToKey('2027-11-30', 3)).toBe('2028-02-29');
  });

  it('clamps year arithmetic for leap day', () => {
    expect(addYearsToKey('2028-02-29', 1)).toBe('2029-02-28');
    expect(addYearsToKey('2028-02-29', 4)).toBe('2032-02-29');
    expect(addYearsToKey('2029-02-28', 1)).toBe('2030-02-28');
  });

  it('computes differences and ranges', () => {
    expect(diffDays('2026-12-31', '2027-01-01')).toBe(1);
    expect(diffDays('2028-02-28', '2028-03-01')).toBe(2);
    expect(diffDays('2027-01-01', '2026-12-31')).toBe(-1);
    expect(getDaysInRange('2027-12-30', '2028-01-02')).toEqual([
      '2027-12-30', '2027-12-31', '2028-01-01', '2028-01-02',
    ]);
    expect(lastNDays('2027-01-02', 4)).toEqual([
      '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02',
    ]);
    expect(yearsAround(2027, 2)).toEqual([2025, 2026, 2027, 2028, 2029]);
  });
});

describe('weeks and calendar grids', () => {
  it('finds the start of a week for either week-start preference', () => {
    // 2027-01-01 is a Friday
    expect(weekdayIndex('2027-01-01')).toBe(5);
    expect(weekStartKey('2027-01-01', 1)).toBe('2026-12-28');
    expect(weekStartKey('2027-01-01', 0)).toBe('2026-12-27');
    expect(weekStartKey('2026-12-27', 0)).toBe('2026-12-27');
    expect(weekStartKey('2028-02-29', 1)).toBe('2028-02-28');
  });

  it('builds weeks of seven consecutive days', () => {
    const week = weekDates('2028-02-27');
    expect(week).toEqual([
      '2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01',
      '2028-03-02', '2028-03-03', '2028-03-04',
    ]);
  });

  it('builds a 42-cell month grid including adjacent months and leap days', () => {
    const grid = getMonthGrid(2027, 1, 1); // February 2027, Monday start
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2027-02-01');
    expect(grid[27]).toBe('2027-02-28');
    expect(grid[41]).toBe('2027-03-14');

    const leapGrid = getMonthGrid(2028, 1, 1); // February 2028
    expect(leapGrid).toHaveLength(42);
    expect(leapGrid[0]).toBe('2028-01-31');
    expect(leapGrid).toContain('2028-02-29');
    expect(leapGrid[41]).toBe('2028-03-12');

    const sundayGrid = getMonthGrid(2027, 0, 0);
    expect(sundayGrid).toHaveLength(42);
    expect(sundayGrid[0]).toBe('2026-12-27');
    expect(sundayGrid[41]).toBe('2027-02-06');
  });
});

describe('timezones', () => {
  it('accepts real IANA zones and rejects garbage', () => {
    expect(isValidTimezone('Africa/Lagos')).toBe(true);
    expect(isValidTimezone('America/Los_Angeles')).toBe(true);
    expect(isValidTimezone('Not/AZone')).toBe(false);
  });

  it('rolls the calendar date over at local midnight, not UTC midnight', () => {
    const newYearEveUtc = new Date('2026-12-31T23:30:00Z');
    const lagos = getZonedParts(newYearEveUtc, 'Africa/Lagos');
    expect(lagos.dateKey).toBe('2027-01-01');
    expect(lagos.time).toBe('00:30');
    expect(lagos.year).toBe(2027);

    const la = getZonedParts(newYearEveUtc, 'America/Los_Angeles');
    expect(la.dateKey).toBe('2026-12-31');
    expect(la.time).toBe('15:30');

    expect(todayInTimezone('Africa/Lagos', newYearEveUtc)).toBe('2027-01-01');
    expect(todayInTimezone('America/Los_Angeles', newYearEveUtc)).toBe('2026-12-31');
  });

  it('advances the date automatically in later years', () => {
    const instant = new Date('2031-12-31T23:15:00Z');
    expect(todayInTimezone('Africa/Lagos', instant)).toBe('2032-01-01');
    expect(todayInTimezone('UTC', instant)).toBe('2031-12-31');
  });

  it('converts local wall-clock times to UTC correctly, including DST', () => {
    expect(zonedDateTimeToUtc('2027-01-01', '00:30', 'Africa/Lagos').toISOString()).toBe('2026-12-31T23:30:00.000Z');
    expect(zonedDateTimeToUtc('2028-02-29', '05:30', 'Africa/Lagos').toISOString()).toBe('2028-02-29T04:30:00.000Z');
    // New York: EST (UTC-5) in January, EDT (UTC-4) in July
    expect(zonedDateTimeToUtc('2027-01-15', '12:00', 'America/New_York').toISOString()).toBe('2027-01-15T17:00:00.000Z');
    expect(zonedDateTimeToUtc('2027-07-15', '12:00', 'America/New_York').toISOString()).toBe('2027-07-15T16:00:00.000Z');
    expect(zonedDateTimeToUtc('2027-06-01', '09:00', 'UTC').toISOString()).toBe('2027-06-01T09:00:00.000Z');
  });
});

describe('time formatting', () => {
  it('formats minutes and times for display', () => {
    expect(formatMinutes(0)).toBe('0m');
    expect(formatMinutes(45)).toBe('45m');
    expect(formatMinutes(60)).toBe('1h');
    expect(formatMinutes(90)).toBe('1h 30m');
    expect(formatMinutes(125)).toBe('2h 5m');
    expect(fromParts(2027, 0, 5)).toBe('2027-01-05');
    expect(formatTime12('05:30')).toBe('5:30 AM');
    expect(formatTime12('12:00')).toBe('12:00 PM');
    expect(formatTime12('00:15')).toBe('12:15 AM');
    expect(formatTime12('21:30')).toBe('9:30 PM');
    expect(formatTimeRange('07:30', '18:30')).toBe('7:30 AM – 6:30 PM');
    expect(formatTimeRange(undefined, undefined)).toBe('All day');
  });
});
