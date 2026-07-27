import { useEffect, useState } from 'react';
import type { Launch } from './types';
import { fetchUpcomingLaunches, fetchPreviousLaunches, fetchLaunchPage, fetchLaunchStats, getCountdownTime } from './backend/data';
import type { LaunchStats } from './backend/data';
import LaunchModal from './components/LaunchModal';
import CalendarView from './components/CalendarView';
import CountdownDisplay from './components/CountdownDisplay';
import './App.css';

function App() {
  const [launches, setLaunches] = useState<Launch[]>([]);
  const [viewTitle, setViewTitle] = useState<string>('');
  const [viewMode, setViewMode] = useState<'upcoming' | 'previous' | 'calendar' | null>(null);
  const [nextLaunch, setNextLaunch] = useState<Launch | null>(null);
  const [nextLaunchCountdown, setNextLaunchCountdown] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [launchCountdowns, setLaunchCountdowns] = useState<Record<string, [number, number, number, number]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [selectedLaunch, setSelectedLaunch] = useState<Launch | null>(null);
  const [stats, setStats] = useState<LaunchStats | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);

  useEffect(() => {
    const fetchNextLaunch = async () => {
      try {
        const [upcomingPage, launchStats] = await Promise.all([
          fetchUpcomingLaunches(),
          fetchLaunchStats(),
        ]);
        if (upcomingPage.launches.length > 0) {
          setNextLaunch(upcomingPage.launches[0]);
        }
        setStats(launchStats);
      } catch (error) {
        console.log('An error occurred fetching the next launch: ', error);
      }
    };
    fetchNextLaunch();
  }, []);

  useEffect(() => {
    const updateAll = () => {
      if (nextLaunch) {
        setNextLaunchCountdown(getCountdownTime(nextLaunch.net));
      }
      if (viewMode === 'upcoming' && launches.length > 0) {
        setLaunchCountdowns(prev => {
          const next = { ...prev };
          launches.forEach(l => {
            next[l.id] = getCountdownTime(l.net);
          });
          return next;
        });
      }
    };

    updateAll();
    const interval = setInterval(updateAll, 1000);
    return () => clearInterval(interval);
  }, [nextLaunch, launches, viewMode]);

  const handleShowUpcoming = async () => {
    if (viewMode === 'upcoming') {
      setViewMode(null);
      setLaunches([]);
      setViewTitle('');
      setNextUrl(null);
      return;
    }
    setIsLoading(true);
    try {
      const page = await fetchUpcomingLaunches();
      const filtered = page.launches.filter(l => l.name !== nextLaunch?.name);
      setLaunches(filtered);
      setNextUrl(page.next);
      setViewTitle('Upcoming Launches');
      setViewMode('upcoming');
    } catch (error) {
      console.log('An error occurred fetching upcoming launches: ', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleShowPrevious = async () => {
    if (viewMode === 'previous') {
      setViewMode(null);
      setLaunches([]);
      setViewTitle('');
      setNextUrl(null);
      return;
    }
    setIsLoading(true);
    try {
      const page = await fetchPreviousLaunches();
      setLaunches(page.launches);
      setNextUrl(page.next);
      setViewTitle('Previous Launches');
      setViewMode('previous');
      setLaunchCountdowns({});
    } catch (error) {
      console.log('An error occurred fetching previous launches: ', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleShowCalendar = () => {
    if (viewMode === 'calendar') {
      setViewMode(null);
      setLaunches([]);
      setViewTitle('');
      setNextUrl(null);
      return;
    }
    setLaunches([]);
    setViewTitle('');
    setViewMode('calendar');
    setNextUrl(null);
  };

  const handleLoadMore = async () => {
    if (!nextUrl) return;
    setIsLoadingMore(true);
    try {
      const page = await fetchLaunchPage(nextUrl);
      setLaunches(prev => [...prev, ...page.launches]);
      setNextUrl(page.next);
    } catch (error) {
      console.log('An error occurred loading more launches: ', error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <>
      <div className="tabBar">
        <button
          className={`tab ${viewMode === 'upcoming' ? 'active' : ''}`}
          onClick={handleShowUpcoming}
        >
          Upcoming
        </button>
        <button
          className={`tab ${viewMode === 'previous' ? 'active' : ''}`}
          onClick={handleShowPrevious}
        >
          Previous
        </button>
        <button
          className={`tab ${viewMode === 'calendar' ? 'active' : ''}`}
          onClick={handleShowCalendar}
        >
          Calendar
        </button>
      </div>

      <h1 className="title">Florida Rocket Launch Countdown</h1>

      {nextLaunch && (
        <section className="section">
          <h2 className="sectionTitle">Next Launch</h2>
          <div
            className={`launchCard hero${nextLaunch.image ? ' hasImage' : ''}`}
            onClick={() => setSelectedLaunch(nextLaunch)}
            style={nextLaunch.image ? { backgroundImage: `url(${nextLaunch.image})` } : undefined}
          >
            <div className="launchCardHeader">
              <h2 className="nextLaunchName">{nextLaunch.name}</h2>
              {nextLaunch.webcastLive && <span className="liveBadge">LIVE</span>}
            </div>
            <p className="nextLaunchDate">{new Date(nextLaunch.net).toLocaleString()}</p>
            <CountdownDisplay countdown={nextLaunchCountdown} />
          </div>
        </section>
      )}

      {!viewMode && stats && (
        <section className="section">
          <h2 className="sectionTitle">Florida Launches</h2>
          <div className="statsRow">
            <div className="statCard">
              <span className="statNumber">{stats.week}</span>
              <span className="statLabel">This Week</span>
            </div>
            <div className="statCard">
              <span className="statNumber">{stats.month}</span>
              <span className="statLabel">This Month</span>
            </div>
            <div className="statCard">
              <span className="statNumber">{stats.year}</span>
              <span className="statLabel">This Year</span>
            </div>
          </div>
        </section>
      )}

      {viewMode === 'calendar' && (
        <section className="section">
          <CalendarView onSelectLaunch={(l) => setSelectedLaunch(l)} />
        </section>
      )}

      {viewMode && viewMode !== 'calendar' && (
        <section className="section">
          <h2 className="sectionTitle">{viewTitle}</h2>
          {isLoading ? (
            <p className="loading">Loading...</p>
          ) : launches.length === 0 ? (
            <p className="emptyMessage">No launches to show</p>
          ) : (
            <>
              <div className="launchList">
                {launches.map((launch, index) => (
                  <div
                    key={launch.id || index}
                    className="launchCard"
                    style={{ animationDelay: `${index * 0.06}s` }}
                    onClick={() => setSelectedLaunch(launch)}
                  >
                    <div className="launchCardHeader">
                      <h3 className="launchName">{launch.name}</h3>
                      {launch.webcastLive && <span className="liveBadge">LIVE</span>}
                    </div>
                    <p className="launchTime">{launch.net ? new Date(launch.net).toLocaleString() : ''}</p>
                    {viewMode === 'upcoming' && launchCountdowns[launch.id] && (
                      <CountdownDisplay countdown={launchCountdowns[launch.id]} />
                    )}
                  </div>
                ))}
              </div>
              {nextUrl && (
                <button className="loadMore" onClick={handleLoadMore} disabled={isLoadingMore}>
                  {isLoadingMore ? 'Loading...' : 'Load More'}
                </button>
              )}
            </>
          )}
        </section>
      )}

      {selectedLaunch && (
        <LaunchModal launch={selectedLaunch} onClose={() => setSelectedLaunch(null)} />
      )}
    </>
  );
}

export default App;
