import type { Launch, LaunchApiResponse } from '../types';

const API_BASE = '/api';

let lastSource = 'live';

export function getLastDataSource(): string {
  return lastSource;
}

function apiFetch(path: string): Promise<Response> {
  return fetch(`${API_BASE}${path}`).then(res => {
    lastSource = res.headers.get('X-Data-Source') || lastSource;
    return res;
  });
}

/**
 * Compute the time remaining until a launch date.
 * Returns [days, hours, minutes, seconds], or all zeros if the date is past or missing.
 */
export function getCountdownTime(launchDate: string | undefined): [number, number, number, number] {
  if (!launchDate) return [0, 0, 0, 0];

  const now = new Date().getTime();
  const launchTime = new Date(launchDate).getTime();
  const diff = launchTime - now;

  if (diff <= 0) return [0, 0, 0, 0];

  const seconds = Math.floor(diff / 1000);
  const days = Math.floor(seconds / (3600 * 24));
  const hours = Math.floor((seconds % (3600 * 24)) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  return [days, hours, mins, secs];
}

export interface LaunchPage {
  launches: Launch[];
  next: string | null;
}

function mapLaunch(result: LaunchApiResponse['results'][number]): Launch {
  return {
    id: result.id,
    name: result.name,
    net: result.net,
    status: result.status.name,
    statusId: result.status.id,
    provider: result.launch_service_provider.name,
    rocket: result.rocket.configuration.full_name,
    mission: result.mission?.name ?? null,
    missionDescription: result.mission?.description ?? null,
    orbit: result.mission?.orbit?.name ?? null,
    pad: result.pad.name,
    location: result.pad.location.name,
    image: result.image?.image_url ?? null,
    probability: result.probability,
    webcastLive: result.webcast_live,
  };
}

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

// ---------------------------------------------------------------------------
// Two-query cache: one past call, one future call, everything derived from them.
// ---------------------------------------------------------------------------
let pastLaunches: Launch[] | null = null;
let futureLaunches: Launch[] | null = null;
let dataPromise: Promise<void> | null = null;

async function ensureData(): Promise<void> {
  if (pastLaunches && futureLaunches) return;
  if (dataPromise) return dataPromise;

  dataPromise = (async () => {
    const now = new Date();
    const yr = now.getFullYear();

    // Past lower bound: earlier of start-of-year and 6-months-ago (so both
    // year-to-date stats and 6-month calendar window are covered).
    const sixMonthsAgo = new Date(now);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const startOfYear = new Date(yr, 0, 1);
    const pastBound = formatDate(startOfYear < sixMonthsAgo ? startOfYear : sixMonthsAgo);

    // Past upper bound is *tomorrow* so that all of today is included
    // (the API treats net__lte=2026-07-30 as ≤ midnight, missing launches
    // that happened earlier today).
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const pastUte = formatDate(tomorrow);

    const today = formatDate(now);
    const sixMonthsFuture = new Date(now);
    sixMonthsFuture.setMonth(sixMonthsFuture.getMonth() + 6);
    const futureBound = formatDate(sixMonthsFuture);

    const loc = 'location__ids=27,12';
    const [pastRes, futureRes] = await Promise.all([
      apiFetch(`/launches/?${loc}&net__gte=${pastBound}&net__lte=${pastUte}&limit=500`),
      apiFetch(`/launches/?${loc}&net__gte=${today}&net__lte=${futureBound}&limit=500`),
    ]);

    const [pastData, futureData]: [LaunchApiResponse, LaunchApiResponse] = await Promise.all([
      pastRes.json(),
      futureRes.json(),
    ]);

    pastLaunches = pastData.results.map(mapLaunch);
    futureLaunches = futureData.results.map(mapLaunch);
  })().catch(e => {
    dataPromise = null;
    throw e;
  });

  return dataPromise;
}

// ---------------------------------------------------------------------------
// Derived fetch functions (all resolve from the shared cache).
// ---------------------------------------------------------------------------

export async function fetchUpcomingLaunches(): Promise<LaunchPage> {
  await ensureData().catch(() => {});
  if (!futureLaunches) return { launches: [], next: null };
  const now = new Date();
  const goStatuses = new Set(['Go', 'Go for Launch']);
  const launches = futureLaunches
    .filter(l => goStatuses.has(l.status) && new Date(l.net) > now)
    .sort((a, b) => new Date(a.net).getTime() - new Date(b.net).getTime());
  return { launches, next: null };
}

export interface LaunchStats {
  week: number;
  month: number;
  year: number;
}

export async function fetchLaunchStats(): Promise<LaunchStats> {
  await ensureData().catch(() => {});
  if (!pastLaunches) return { week: 0, month: 0, year: 0 };

  const now = new Date();
  const yr = now.getFullYear();
  const completedStatuses = new Set([3, 4, 5]);

  const monthStart = `${yr}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthEndDate = new Date(yr, now.getMonth() + 1, 0);
  const monthEnd = formatDate(monthEndDate);

  const weekStart = new Date(now);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  let yearCount = 0;
  let monthCount = 0;
  let weekCount = 0;

  for (const launch of pastLaunches) {
    if (new Date(launch.net) >= now) continue;
    if (!completedStatuses.has(launch.statusId)) continue;
    const netDate = launch.net.split('T')[0];
    if (netDate.startsWith(`${yr}-`)) {
      yearCount++;
    }
    if (netDate >= formatDate(weekStart) && netDate <= formatDate(weekEnd)) {
      weekCount++;
    }
    if (netDate >= monthStart && netDate <= monthEnd) {
      monthCount++;
    }
  }

  return { year: yearCount, month: monthCount, week: weekCount };
}

export async function fetchPreviousLaunches(): Promise<LaunchPage> {
  await ensureData().catch(() => {});
  if (!pastLaunches) return { launches: [], next: null };
  const now = new Date();
  const launches = pastLaunches
    .filter(l => new Date(l.net) < now)
    .sort((a, b) => new Date(b.net).getTime() - new Date(a.net).getTime());
  return { launches, next: null };
}

export async function fetchCalendarLaunches(): Promise<LaunchPage> {
  await ensureData().catch(() => {});

  const now = new Date();
  const sixMonthsAgo = new Date(now);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const sixMonthsFuture = new Date(now);
  sixMonthsFuture.setMonth(sixMonthsFuture.getMonth() + 6);

  const startBound = formatDate(sixMonthsAgo);
  const endBound = formatDate(sixMonthsFuture);

  const seen = new Set<string>();
  const all: Launch[] = [];

  for (const launch of [...(pastLaunches || []), ...(futureLaunches || [])]) {
    if (seen.has(launch.id)) continue;
    seen.add(launch.id);
    const d = launch.net.split('T')[0];
    if (d >= startBound && d <= endBound) {
      all.push(launch);
    }
  }

  all.sort((a, b) => new Date(a.net).getTime() - new Date(b.net).getTime());
  return { launches: all, next: null };
}
