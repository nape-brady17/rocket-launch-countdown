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

function toLaunchPage(data: LaunchApiResponse): LaunchPage {
  return { launches: data.results.map(mapLaunch), next: data.next };
}

export async function fetchUpcomingLaunches(): Promise<LaunchPage> {
  // Location 27 = Cape Canaveral SFS, 12 = Kennedy Space Center.
  // Status 1 = Go, 8 = Go for Launch.
  try {
    const res = await apiFetch('/launches/upcoming/?location__ids=27,12&status__ids=1,8&limit=20');
    const data: LaunchApiResponse = await res.json();
    return toLaunchPage(data);
  } catch (e) {
    console.error('Failed to fetch upcoming launches:', e);
    return { launches: [], next: null };
  }
}

export interface LaunchStats {
  week: number;
  month: number;
  year: number;
}

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

export async function fetchLaunchStats(): Promise<LaunchStats> {
  const now = new Date();
  const yr = now.getFullYear();
  const loc = 'location__ids=27,12';
  const yearStart = `${yr}-01-01`;
  const yearEnd = `${yr}-12-31`;

  const monthStart = `${yr}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthEndDate = new Date(yr, now.getMonth() + 1, 0);
  const monthEnd = formatDate(monthEndDate);

  const weekStart = new Date(now);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  try {
    const res = await apiFetch(`/launches/?${loc}&net__gte=${yearStart}&net__lte=${yearEnd}&limit=500`);
    const data: LaunchApiResponse = await res.json();

    const completedStatuses = new Set([3, 4, 5]);
    let monthCount = 0;
    let weekCount = 0;
    for (const result of data.results) {
      if (!completedStatuses.has(result.status.id)) continue;
      const net = result.net.split('T')[0];
      if (net >= formatDate(weekStart) && net <= formatDate(weekEnd)) {
        weekCount++;
      }
      if (net >= monthStart && net <= monthEnd) {
        monthCount++;
      }
    }

    return {
      year: data.count,
      month: monthCount,
      week: weekCount,
    };
  } catch (e) {
    console.error('Failed to fetch launch stats:', e);
    return { week: 0, month: 0, year: 0 };
  }
}

export async function fetchPreviousLaunches(): Promise<LaunchPage> {
  // Location 27 = Cape Canaveral SFS, 12 = Kennedy Space Center.
  try {
    const res = await apiFetch('/launches/previous/?location__ids=27,12&limit=20');
    const data: LaunchApiResponse = await res.json();
    return toLaunchPage(data);
  } catch (e) {
    console.error('Failed to fetch previous launches:', e);
    return { launches: [], next: null };
  }
}

export async function fetchCalendarLaunches(): Promise<LaunchPage> {
  const now = new Date();
  const start = new Date(now);
  start.setMonth(start.getMonth() - 6);
  const end = new Date(now);
  end.setMonth(end.getMonth() + 6);
  const gte = formatDate(start);
  const lte = formatDate(end);

  try {
    const res = await apiFetch(`/launches/?location__ids=27,12&net__gte=${gte}&net__lte=${lte}&limit=500`);
    const data: LaunchApiResponse = await res.json();
    return toLaunchPage(data);
  } catch (e) {
    console.error('Failed to fetch calendar launches:', e);
    return { launches: [], next: null };
  }
}
