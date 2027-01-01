import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRunningStats, heatStart, historyStart, todayIn, type LoggedDay } from '../src/lib/running-stats.ts';

const day = (date: string, distanceKm = 5, runs = 1): LoggedDay => ({ date, distanceKm, runs, movingTimeSec: distanceKm * 360 });

test('new year: last year\'s runs are not counted as this year\'s', () => {
  const log = [day('2026-01-01', 3), day('2026-10-11', 21), day('2026-12-29', 6)];
  const before = buildRunningStats(log, '2026-12-31');
  assert.deepEqual([before.thisYear.year, before.thisYear.count, before.thisYear.distanceKm], [2026, 3, 30]);

  // Same snapshot, one day later.
  const after = buildRunningStats(log, '2027-01-01');
  assert.deepEqual(after.thisYear, { year: 2027, count: 0, distanceKm: 0, movingTimeSec: 0 });
  assert.deepEqual([after.lastYear.year, after.lastYear.count, after.lastYear.distanceKm], [2026, 3, 30]);
});

test('a week spanning new year stays whole', () => {
  const { weeks, weekStreak } = buildRunningStats([day('2026-12-22', 8), day('2026-12-29', 6), day('2027-01-01', 4)], '2027-01-01');
  assert.deepEqual([weeks.start, weeks.end], ['2026-12-28', '2027-01-03']);
  assert.deepEqual([weeks.thisKm, weeks.thisRuns, weeks.lastKm], [10, 2, 8]);
  assert.equal(weekStreak, 2);
});

test('the heatmap runs from a Monday through today and ignores older days', () => {
  const stats = buildRunningStats([day('2026-01-02'), day('2027-06-01')], '2027-06-02');
  assert.equal(stats.heat[0].date, heatStart('2027-06-02'));
  assert.equal(new Date(stats.heat[0].date).getUTCDay(), 1);
  assert.equal(stats.heat.at(-1)?.date, '2027-06-02');
  assert.equal(stats.activeDays, 1);
  assert.equal(stats.lastYear.count, 1);
});

test('historyStart covers all of last year and the heatmap window', () => {
  assert.equal(historyStart('2027-06-02'), '2026-01-01');
  assert.equal(historyStart('2027-01-01'), '2025-12-29');
});

test('an empty log gives zeros', () => {
  const stats = buildRunningStats([], '2027-01-01');
  assert.deepEqual([stats.weekStreak, stats.bestWeekStreak, stats.weeks.avgKm, stats.weeks.avgWeeks, stats.activeDays], [0, 0, 0, 0, 0]);
});

test('todayIn follows the runner\'s zone and falls back to UTC', () => {
  const justAfterMidnight = new Date('2026-12-31T22:30:00Z');
  assert.equal(todayIn('Europe/Bucharest', justAfterMidnight), '2027-01-01');
  assert.equal(todayIn('UTC', justAfterMidnight), '2026-12-31');
  assert.equal(todayIn('Not/AZone', justAfterMidnight), '2026-12-31');
});
