// Pure running statistics. Everything is derived from the day log and the runner's current date at render time,
// so a cached snapshot can never carry last year's totals (or last week's) into a new one.
// Days are ISO strings (YYYY-MM-DD) in the runner's own calendar.

// Heatmap columns: the current week plus the 52 before it.
const HEAT_WEEKS = 53;
// Completed weeks that make up the "average week".
const AVG_WEEKS = 12;

export interface RunTotals {
  count: number;
  distanceKm: number;
  movingTimeSec: number;
}

export interface RunDay {
  date: string;
  distanceKm: number;
  runs: number;
}

/** A day as stored in the snapshot. The moving time feeds the year totals and is not sent to the client. */
export interface LoggedDay extends RunDay {
  movingTimeSec: number;
}

export interface YearTotals extends RunTotals {
  year: number;
}

export interface WeekStats {
  /** Monday and Sunday of the current week. */
  start: string;
  end: string;
  thisKm: number;
  thisRuns: number;
  lastKm: number;
  /** Mean over the last AVG_WEEKS completed weeks (this week excluded, rest weeks included). */
  avgKm: number;
  avgRuns: number;
  /** How many weeks the averages cover: AVG_WEEKS, or fewer on a young account. */
  avgWeeks: number;
  bestKm: number;
  /** Monday of the biggest week in the window. */
  bestStart: string;
}

export interface RunningStats {
  /** The runner's current date. Components use this instead of their own clock, so server and client agree. */
  today: string;
  thisYear: YearTotals;
  lastYear: YearTotals;
  /** Every day from the first Monday of the heatmap window through today, zero days included. */
  heat: RunDay[];
  /** Consecutive Monday-to-Sunday weeks with a run, ending this week (or last, if this week has no run yet). */
  weekStreak: number;
  /** Longest run of consecutive active weeks in the heatmap window. */
  bestWeekStreak: number;
  weeks: WeekStats;
  activeDays: number;
}

/** The calendar date in `timeZone`. The server runs on UTC, which is still on yesterday (or last year) after local midnight. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)!.value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function addDays(day: string, count: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}

const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/** First Monday of the heatmap window. */
export const heatStart = (today: string) => addDays(mondayOf(today), -(HEAT_WEEKS - 1) * 7);

/** Earliest day the stats need: the heatmap window and the whole of last year, whichever reaches further back. */
export function historyStart(today: string): string {
  const lastNewYear = `${Number(today.slice(0, 4)) - 1}-01-01`;
  const heat = heatStart(today);
  return heat < lastNewYear ? heat : lastNewYear;
}

function yearTotals(days: LoggedDay[], year: number): YearTotals {
  const totals: YearTotals = { year, count: 0, distanceKm: 0, movingTimeSec: 0 };
  for (const day of days) {
    if (!day.date.startsWith(`${year}-`)) continue;
    totals.count += day.runs;
    totals.distanceKm += day.distanceKm;
    totals.movingTimeSec += day.movingTimeSec;
  }
  return totals;
}

const ran = (week: RunDay[]) => week.some((d) => d.runs > 0);
const km = (week: RunDay[]) => week.reduce((sum, d) => sum + d.distanceKm, 0);
const runCount = (week: RunDay[]) => week.reduce((sum, d) => sum + d.runs, 0);
const mean = (weeks: RunDay[][], of: (week: RunDay[]) => number) =>
  weeks.length ? weeks.reduce((sum, week) => sum + of(week), 0) / weeks.length : 0;

function streaks(weeks: RunDay[][]) {
  let weekStreak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    if (ran(weeks[i])) weekStreak++;
    else if (i !== weeks.length - 1) break;
  }
  let bestWeekStreak = 0;
  for (let i = 0, run = 0; i < weeks.length; i++) {
    run = ran(weeks[i]) ? run + 1 : 0;
    bestWeekStreak = Math.max(bestWeekStreak, run);
  }
  return { weekStreak, bestWeekStreak };
}

function weekStats(weeks: RunDay[][]): WeekStats {
  const thisWeek = weeks[weeks.length - 1];
  const completed = weeks.slice(0, -1);
  // A new runner's empty weeks before the first run would drag the average to nothing, so start counting there.
  const averaged = completed.slice(-AVG_WEEKS);
  const firstActive = averaged.findIndex(ran);
  const recent = firstActive === -1 ? [] : averaged.slice(firstActive);
  const best = weeks.reduce((top, week) => (km(week) > km(top) ? week : top));
  return {
    start: thisWeek[0].date,
    end: addDays(thisWeek[0].date, 6),
    thisKm: km(thisWeek),
    thisRuns: runCount(thisWeek),
    lastKm: km(completed[completed.length - 1]),
    avgKm: mean(recent, km),
    avgRuns: mean(recent, runCount),
    avgWeeks: recent.length,
    bestKm: km(best),
    bestStart: best[0].date,
  };
}

export function buildRunningStats(days: LoggedDay[], today: string): RunningStats {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const heat: RunDay[] = [];
  for (let date = heatStart(today); date <= today; date = addDays(date, 1)) {
    const day = byDate.get(date);
    heat.push({ date, distanceKm: day?.distanceKm ?? 0, runs: day?.runs ?? 0 });
  }
  // The heatmap starts on a Monday, so every 7 entries is one calendar week and the last chunk is this week.
  const weeks = Array.from({ length: Math.ceil(heat.length / 7) }, (_, i) => heat.slice(i * 7, i * 7 + 7));
  const year = Number(today.slice(0, 4));

  return {
    today,
    thisYear: yearTotals(days, year),
    lastYear: yearTotals(days, year - 1),
    heat,
    ...streaks(weeks),
    weeks: weekStats(weeks),
    activeDays: heat.filter((d) => d.runs > 0).length,
  };
}
