import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Launch } from '../types';
import { fetchLaunchesInRange, getCountdownTime } from '../backend/data';
import CountdownDisplay from './CountdownDisplay';
import './CalendarView.css';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

function fmt(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function CalendarView({ onSelectLaunch }: { onSelectLaunch: (l: Launch) => void }) {
  const [cursor, setCursor] = useState(() => new Date());
  const [byDate, setByDate] = useState<Record<string, Launch[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const range = useMemo(() => {
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const start = new Date(first);
    start.setDate(start.getDate() - start.getDay());
    const end = new Date(last);
    end.setDate(end.getDate() + (6 - end.getDay()));
    return {
      start: fmt(start.getFullYear(), start.getMonth(), start.getDate()),
      end: fmt(end.getFullYear(), end.getMonth(), end.getDate()),
    };
  }, [year, month]);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const page = await fetchLaunchesInRange(range.start, range.end);
        const grouped: Record<string, Launch[]> = {};
        for (const l of page.launches) {
          if (!l.net) continue;
          const key = l.net.split('T')[0];
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(l);
        }
        setByDate(grouped);
      } finally {
        setIsLoading(false);
      }
    };
    load();
    setSelected(null);
  }, [range]);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDow = new Date(year, month, 1).getDay();
  const today = fmt(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

  const cells: { day: number; cur: boolean; ds: string }[] = [];

  const prevLen = new Date(year, month, 0).getDate();
  for (let i = startDow - 1; i >= 0; i--) {
    const d = prevLen - i;
    cells.push({ day: d, cur: false, ds: fmt(year, month - 1, d) });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, cur: true, ds: fmt(year, month, d) });
  }
  const rem = 7 - (cells.length % 7);
  if (rem < 7) {
    for (let d = 1; d <= rem; d++) {
      cells.push({ day: d, cur: false, ds: fmt(year, month + 1, d) });
    }
  }

  const prev = () => setCursor(new Date(year, month - 1, 1));
  const next = () => setCursor(new Date(year, month + 1, 1));
  const goToday = () => {
    const n = new Date();
    setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
  };

  const selectedLaunches = selected ? byDate[selected] || [] : [];

  const [countdowns, setCountdowns] = useState<Record<string, [number, number, number, number]>>({});

  const allLaunches = useMemo(() => {
    return Object.values(byDate).flat();
  }, [byDate]);

  const updateCountdowns = useCallback(() => {
    setCountdowns(prev => {
      const next = { ...prev };
      for (const l of allLaunches) {
        const diff = new Date(l.net).getTime() - Date.now();
        if (diff > 0) {
          next[l.id] = getCountdownTime(l.net);
        } else {
          delete next[l.id];
        }
      }
      return next;
    });
  }, [allLaunches]);

  useEffect(() => {
    updateCountdowns();
    const id = setInterval(updateCountdowns, 1000);
    return () => clearInterval(id);
  }, [updateCountdowns]);

  return (
    <div className="calendarView">
      <div className="calHeader">
        <button className="calNav" onClick={prev}>◀</button>
        <span className="calTitle">{MONTHS[month]} {year}</span>
        <button className="calNav" onClick={next}>▶</button>
      </div>

      {(year !== new Date().getFullYear() || month !== new Date().getMonth() || isLoading) && (
        <div className="calInfo">
          {isLoading ? (
            <span className="calLoading">Loading...</span>
          ) : (
            !(year === new Date().getFullYear() && month === new Date().getMonth()) && (
              <button className="calToday" onClick={goToday}>This month</button>
            )
          )}
        </div>
      )}

      <div className="calGrid">
        {DAYS.map(d => <div key={d} className="calDow">{d}</div>)}
        {cells.map((c, i) => {
          const launches = byDate[c.ds] || [];
          const isToday = c.ds === today;
          const isSel = c.ds === selected;
          return (
            <div
              key={i}
              className={
                'calCell' +
                (c.cur ? '' : ' other') +
                (isToday ? ' today' : '') +
                (isSel ? ' selected' : '') +
                (launches.length > 0 ? ' hasLaunches' : '')
              }
              onClick={() => setSelected(isSel ? null : c.ds)}
            >
              <span className="calNum">{c.day}</span>
              {launches.length > 0 && (
                <div className="calDots">
                  {launches.slice(0, 3).map((_, j) => (
                    <span key={j} className="calDot" />
                  ))}
                  {launches.length > 3 && <span className="calDotMore">+</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selected && (
        <div className="launchList calLaunchList">
          {selectedLaunches.length > 0 ? (
            selectedLaunches.map(l => (
              <div
                key={l.id}
                className="launchCard"
                onClick={() => onSelectLaunch(l)}
              >
                <div className="launchCardHeader">
                  <h3 className="launchName">{l.name}</h3>
                  {l.webcastLive && <span className="liveBadge">LIVE</span>}
                </div>
                <p className="launchTime">{new Date(l.net).toLocaleString()}</p>
                {countdowns[l.id] && <CountdownDisplay countdown={countdowns[l.id]} />}
              </div>
            ))
          ) : (
            <p className="emptyMessage">No launches this day</p>
          )}
        </div>
      )}
    </div>
  );
}

export default CalendarView;
