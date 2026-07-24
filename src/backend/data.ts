import type { Launch, LaunchApiResponse } from '../types';

// API base: lldev = unlimited requests, less up-to-date (use for development)
//           ll     = production endpoint, rate-limited (switch for production use)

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
    image: result.image,
    probability: result.probability,
    webcastLive: result.webcast_live,
  };
}

export async function fetchUpcomingLaunches(): Promise<LaunchPage> {
  try {
    const res = await fetch(
      'https://lldev.thespacedevs.com/2.2.0/launch/upcoming/?location__ids=27,12&status__ids=1,8&limit=5',
      { mode: 'cors' },
    );
    const data: LaunchApiResponse = await res.json();
    return { launches: data.results.map(mapLaunch), next: data.next };
  } catch (e) {
    console.error('Failed to fetch upcoming launches:', e);
    return { launches: [], next: null };
  }
}

export async function fetchLaunchPage(url: string): Promise<LaunchPage> {
  try {
    const res = await fetch(url, { mode: 'cors' });
    const data: LaunchApiResponse = await res.json();
    return { launches: data.results.map(mapLaunch), next: data.next };
  } catch (e) {
    console.error('Failed to fetch launch page:', e);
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
  const base = 'https://lldev.thespacedevs.com/2.2.0/launch';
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
    const [yearRes, monthRes, weekRes] = await Promise.all([
      fetch(`${base}/?${loc}&net__gte=${yearStart}&net__lte=${yearEnd}&limit=1`, { mode: 'cors' }),
      fetch(`${base}/?${loc}&net__gte=${monthStart}&net__lte=${monthEnd}&limit=1`, { mode: 'cors' }),
      fetch(`${base}/?${loc}&net__gte=${formatDate(weekStart)}&net__lte=${formatDate(weekEnd)}&limit=1`, { mode: 'cors' }),
    ]);

    const [yearData, monthData, weekData] = await Promise.all([
      yearRes.json(),
      monthRes.json(),
      weekRes.json(),
    ]);

    return {
      year: (yearData as { count: number }).count ?? 0,
      month: (monthData as { count: number }).count ?? 0,
      week: (weekData as { count: number }).count ?? 0,
    };
  } catch (e) {
    console.error('Failed to fetch launch stats:', e);
    return { week: 0, month: 0, year: 0 };
  }
}

export async function fetchLaunchesInRange(gte: string, lte: string): Promise<LaunchPage> {
  try {
    const res = await fetch(
      `https://lldev.thespacedevs.com/2.2.0/launch/?location__ids=27,12&net__gte=${gte}&net__lte=${lte}&limit=50`,
      { mode: 'cors' },
    );
    const data: LaunchApiResponse = await res.json();
    return { launches: data.results.map(mapLaunch), next: data.next };
  } catch (e) {
    console.error('Failed to fetch launches in range:', e);
    return { launches: [], next: null };
  }
}

export async function fetchPreviousLaunches(): Promise<LaunchPage> {
  try {
    const res = await fetch(
      'https://lldev.thespacedevs.com/2.2.0/launch/previous/?location__ids=27,12&limit=5',
      { mode: 'cors' },
    );
    const data: LaunchApiResponse = await res.json();
    return { launches: data.results.map(mapLaunch), next: data.next };
  } catch (e) {
    console.error('Failed to fetch previous launches:', e);
    return { launches: [], next: null };
  }
}
