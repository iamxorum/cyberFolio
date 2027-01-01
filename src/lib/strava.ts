// Server-only Strava client: auth, fetching and caching. The statistics live in running-stats.ts.
// Pages render from an in-memory cache mirrored to disk, and the slow personal-best scan runs in the
// background so a visitor never waits on it.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { routePath, type RoutePath } from './route-path';
import { buildRunningStats, heatStart, historyStart, todayIn, type LoggedDay, type RunningStats, type RunTotals } from './running-stats';

const API = 'https://www.strava.com/api/v3';
const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun']);
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
// Just past its TTL a snapshot is still shown while its replacement loads. Older than this, the visitor waits for fresh data.
const MAX_STALE_MS = 24 * 60 * 60 * 1000;
// After a failed refresh (Strava down, rate-limited) nobody retries for this long, so visitors can't trigger a call storm.
const RETRY_AFTER_FAILURE_MS = 15 * 60 * 1000;
// Strava pages oldest-first here, so a cap that is too low would drop the newest runs.
const MAX_LOG_PAGES = 10;
const RECENT_COUNT = 6;
const MAX_HISTORY_PAGES = 10;
const MAX_DETAIL_CALLS = 25;
const BEST_EFFORTS = ['5K', '10K', 'Half-Marathon', 'Marathon'] as const;
// .next/cache is writable by the runtime user in the Docker image (the app root is not).
const CACHE_FILE = process.env.STRAVA_CACHE_FILE || path.join(process.cwd(), '.next', 'cache', 'strava.json');
const EFFORT_METERS: Record<(typeof BEST_EFFORTS)[number], number> = { '5K': 5000, '10K': 10000, 'Half-Marathon': 21097, Marathon: 42195 };

export interface RecentRun {
  id: number;
  name: string;
  date: string;
  distanceKm: number;
  movingTimeSec: number;
  elevationM: number;
  /** The trimmed shape of the route in a 0-100 box, with no coordinates. Null when too short or unmapped. */
  route: RoutePath | null;
}

export interface PersonalBest {
  effort: (typeof BEST_EFFORTS)[number];
  timeSec: number;
  date: string;
  activityId: number;
  distanceKm: number;
}

export interface RunRecords {
  longestKm: number;
  longestDate: string;
  climbM: number;
  climbDate: string;
}

interface RunningSummary {
  allTime: RunTotals;
  recent: RecentRun[];
  /** Biggest single run and biggest single climb in the heatmap window. Null with no runs. */
  records: RunRecords | null;
  /** Only days with at least one run, back to the start of last year. */
  days: LoggedDay[];
  /** IANA zone of the latest run, which decides what "today" is. */
  timeZone: string;
  profileUrl: string;
  fetchedAt: string;
}

export interface RunningData extends Omit<RunningSummary, 'days' | 'timeZone'>, RunningStats {
  bests: PersonalBest[] | null;
}

interface StravaTotals {
  count: number;
  distance: number;
  moving_time: number;
}

interface StravaSummaryActivity {
  id: number;
  name: string;
  distance: number;
  moving_time: number;
  total_elevation_gain: number;
  sport_type?: string;
  type: string;
  start_date_local: string;
  /** Like "(GMT+02:00) Europe/Bucharest". */
  timezone?: string;
  map?: { summary_polyline?: string | null };
  private?: boolean;
  visibility?: string;
}

interface StravaBestEffort {
  name: string;
  elapsed_time: number;
  pr_rank: number | null;
}

interface Cached<T> {
  value: T;
  expiresAt: number;
}

let token: { accessToken: string; refreshToken: string; expiresAt: number } | null = null;
let athleteId: number | null = null;
let summaryCache: Cached<RunningSummary> | null = null;
let bestsCache: Cached<PersonalBest[]> | null = null;
let summaryInFlight: Promise<RunningSummary | null> | null = null;
let bestsInFlight: Promise<PersonalBest[] | null> | null = null;
let summaryRetryAt = 0;
let bestsRetryAt = 0;
let diskLoad: Promise<void> | null = null;

const isConfigured = () =>
  Boolean(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET && process.env.STRAVA_REFRESH_TOKEN);

async function getAccessToken(): Promise<string> {
  if (token && token.expiresAt - 60_000 > Date.now()) return token.accessToken;

  const res = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.STRAVA_CLIENT_ID!,
      client_secret: process.env.STRAVA_CLIENT_SECRET!,
      grant_type: 'refresh_token',
      // Strava may rotate the refresh token; keep using the newest one for this process.
      refresh_token: token?.refreshToken ?? process.env.STRAVA_REFRESH_TOKEN!,
    }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Strava token refresh failed: ${res.status}`);

  const data: { access_token: string; refresh_token: string; expires_at: number } = await res.json();
  token = { accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt: data.expires_at * 1000 };
  return token.accessToken;
}

async function stravaGet<T>(path: string): Promise<T> {
  const accessToken = await getAccessToken();
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Strava ${path} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function getAthleteId(): Promise<number> {
  if (athleteId) return athleteId;
  const envId = Number(process.env.STRAVA_ATHLETE_ID);
  athleteId = envId > 0 ? envId : (await stravaGet<{ id: number }>('/athlete')).id;
  return athleteId;
}

// Public runs only: private/"only me" activities stay off the portfolio even if the token can read them.
const isPublicRun = (a: StravaSummaryActivity) =>
  RUN_TYPES.has(a.sport_type ?? a.type) && !a.private && a.visibility !== 'only_me';

const toTotals = (t: StravaTotals): RunTotals => ({
  count: t.count,
  distanceKm: t.distance / 1000,
  movingTimeSec: t.moving_time,
});

// start_date_local is local wall-clock time with a misleading "Z"; treat it as UTC to keep the runner's own calendar.
const localDay = (iso: string) => iso.slice(0, 10);

const zoneOf = (run?: StravaSummaryActivity) => run?.timezone?.split(') ')[1] ?? 'UTC';

function bucketDays(runs: StravaSummaryActivity[]): LoggedDay[] {
  const byDay = new Map<string, LoggedDay>();
  for (const run of runs) {
    const date = localDay(run.start_date_local);
    const day = byDay.get(date) ?? { date, distanceKm: 0, runs: 0, movingTimeSec: 0 };
    day.distanceKm += run.distance / 1000;
    day.runs += 1;
    day.movingTimeSec += run.moving_time;
    byDay.set(date, day);
  }
  return [...byDay.values()];
}

// With `after`, Strava pages oldest-first, so every page of the window is read and re-sorted newest-first.
async function fetchRunLog(): Promise<StravaSummaryActivity[]> {
  // A day of slack covers every timezone.
  const after = Date.parse(`${historyStart(todayIn('UTC'))}T00:00:00Z`) / 1000 - 86_400;
  const runs: StravaSummaryActivity[] = [];
  for (let page = 1; page <= MAX_LOG_PAGES; page++) {
    const batch = await stravaGet<StravaSummaryActivity[]>(`/athlete/activities?after=${after}&per_page=200&page=${page}`);
    runs.push(...batch.filter(isPublicRun));
    if (batch.length < 200) break;
  }
  return runs.sort((a, b) => b.start_date_local.localeCompare(a.start_date_local));
}

async function fetchSummary(): Promise<RunningSummary> {
  const id = await getAthleteId();
  const [stats, runs] = await Promise.all([
    stravaGet<{ all_run_totals: StravaTotals }>(`/athletes/${id}/stats`),
    fetchRunLog(),
  ]);

  const timeZone = zoneOf(runs[0]);
  const windowStart = heatStart(todayIn(timeZone));
  const inWindow = runs.filter((r) => localDay(r.start_date_local) >= windowStart);
  const longest = inWindow.reduce<StravaSummaryActivity | null>((top, r) => (!top || r.distance > top.distance ? r : top), null);
  const climb = inWindow.reduce<StravaSummaryActivity | null>((top, r) => (!top || r.total_elevation_gain > top.total_elevation_gain ? r : top), null);

  return {
    allTime: toTotals(stats.all_run_totals),
    recent: runs.slice(0, RECENT_COUNT).map((r) => ({
      id: r.id,
      name: r.name,
      date: localDay(r.start_date_local),
      distanceKm: r.distance / 1000,
      movingTimeSec: r.moving_time,
      elevationM: r.total_elevation_gain,
      route: routePath(r.map?.summary_polyline),
    })),
    records: longest && climb
      ? {
          longestKm: longest.distance / 1000,
          longestDate: localDay(longest.start_date_local),
          climbM: climb.total_elevation_gain,
          climbDate: localDay(climb.start_date_local),
        }
      : null,
    days: bucketDays(runs),
    timeZone,
    profileUrl: `https://www.strava.com/athletes/${id}`,
    fetchedAt: new Date().toISOString(),
  };
}

// The newest activity holding pr_rank 1 for an effort is the current all-time PR,
// so walk runs newest-first and stop once every distance is resolved. Summary pr_count
// can't be used as a filter: Strava reports 0 even on runs holding best-effort PRs.
async function fetchBests(): Promise<PersonalBest[]> {
  const runs: StravaSummaryActivity[] = [];
  for (let page = 1; page <= MAX_HISTORY_PAGES; page++) {
    const batch = await stravaGet<StravaSummaryActivity[]>(`/athlete/activities?per_page=200&page=${page}`);
    runs.push(...batch.filter(isPublicRun));
    if (batch.length < 200) break;
  }

  // Sequential on purpose: each result decides whether the next call is needed, and Strava rate-limits requests.
  const found = new Map<string, PersonalBest>();
  let detailCalls = 0;
  for (const run of runs) {
    const missing = BEST_EFFORTS.filter((e) => !found.has(e));
    if (missing.length === 0 || detailCalls >= MAX_DETAIL_CALLS) break;
    // Skip runs too short to contain any distance still unresolved.
    if (run.distance < Math.min(...missing.map((e) => EFFORT_METERS[e]))) continue;
    detailCalls++;
    const detail = await stravaGet<{ best_efforts?: StravaBestEffort[] }>(`/activities/${run.id}`);
    for (const effort of detail.best_efforts ?? []) {
      const name = BEST_EFFORTS.find((e) => e === effort.name);
      if (!name || effort.pr_rank !== 1 || found.has(name)) continue;
      found.set(name, { effort: name, timeSec: effort.elapsed_time, date: localDay(run.start_date_local), activityId: run.id, distanceKm: EFFORT_METERS[name] / 1000 });
    }
  }
  return BEST_EFFORTS.flatMap((e) => found.get(e) ?? []);
}

function loadFromDisk() {
  diskLoad ??= readFile(/*turbopackIgnore: true*/ CACHE_FILE, 'utf8')
    .then((raw) => {
      const saved: { summary?: typeof summaryCache; bests?: typeof bestsCache } = JSON.parse(raw);
      // Snapshots without a time zone are an older shape (no moving time per day, no last year); drop them so the first load refetches.
      const fresh = saved.summary?.value?.timeZone;
      summaryCache ??= fresh && saved.summary ? saved.summary : null;
      bestsCache ??= saved.bests?.value?.every((b) => b.distanceKm) ? saved.bests : null;
    })
    .catch(() => {});
  return diskLoad;
}

async function saveToDisk() {
  try {
    await mkdir(path.dirname(CACHE_FILE), { recursive: true });
    await writeFile(CACHE_FILE, JSON.stringify({ summary: summaryCache, bests: bestsCache }));
  } catch (err) {
    console.error('Strava cache write failed:', err);
  }
}

function refreshSummary() {
  if (Date.now() < summaryRetryAt) return Promise.resolve(summaryCache?.value ?? null);
  summaryInFlight ??= fetchSummary()
    .then((value) => {
      summaryCache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
      void saveToDisk();
      return value;
    })
    .catch((err) => {
      console.error(err);
      summaryRetryAt = Date.now() + RETRY_AFTER_FAILURE_MS;
      return null;
    })
    .finally(() => {
      summaryInFlight = null;
    });
  return summaryInFlight;
}

function refreshBests() {
  if (Date.now() < bestsRetryAt) return Promise.resolve(bestsCache?.value ?? null);
  bestsInFlight ??= fetchBests()
    .then((value) => {
      bestsCache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
      void saveToDisk();
      return value;
    })
    .catch((err) => {
      console.error(err);
      bestsRetryAt = Date.now() + RETRY_AFTER_FAILURE_MS;
      return null;
    })
    .finally(() => {
      bestsInFlight = null;
    });
  return bestsInFlight;
}

export async function getRunningData(): Promise<RunningData | null> {
  if (!isConfigured()) return null;
  await loadFromDisk();

  // Expired entries stay in place until their replacement lands, so a refresh never blanks the page,
  // and a failed one (Strava down, rate-limited) keeps showing the last good data.
  const now = Date.now();
  if (!bestsCache || bestsCache.expiresAt <= now) void refreshBests();
  const cached = summaryCache;
  let summary = cached?.value ?? null;
  if (!cached || cached.expiresAt + MAX_STALE_MS <= now) summary = (await refreshSummary()) ?? summary;
  else if (cached.expiresAt <= now) void refreshSummary();

  if (!summary) return null;
  const { days, timeZone, ...rest } = summary;
  return { ...rest, ...buildRunningStats(days, todayIn(timeZone)), bests: bestsCache?.value ?? null };
}

/** Just the personal bests, for the page to poll while they are still being indexed (they are slow to fetch). */
export async function getPersonalBests(): Promise<PersonalBest[] | null> {
  if (!isConfigured()) return null;
  await loadFromDisk();
  if (!bestsCache || bestsCache.expiresAt <= Date.now()) void refreshBests();
  return bestsCache?.value ?? null;
}
