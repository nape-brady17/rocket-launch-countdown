import { useEffect } from 'react';
import type { Launch } from '../types';
import './LaunchModal.css';

const statusColors: Record<string, string> = {
  'Go for Launch': '#22c55e',
  'Go': '#22c55e',
  'Success': '#22c55e',
  'Hold': '#eab308',
  'TBD': '#6b7280',
  'TBC': '#6b7280',
  'Failure': '#ef4444',
  'Failed': '#ef4444',
  'Launch Successful': '#22c55e',
  'Launch Failure': '#ef4444',
};

function statusStyle(status: string): React.CSSProperties {
  const color = statusColors[status];
  if (!color) return {};
  return { color };
}

interface Props {
  launch: Launch;
  onClose: () => void;
}

export default function LaunchModal({ launch, onClose }: Props) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const hasImage = Boolean(launch.image);

  return (
    <div className="modalBackdrop" onClick={onClose}>
      <div className="modalContent" onClick={e => e.stopPropagation()}>
        <button className="modalClose" onClick={onClose}>×</button>

        {hasImage ? (
          <img className="modalImage" src={launch.image!} alt={launch.name} />
        ) : (
          <div className="modalImagePlaceholder" />
        )}

        <div className={`modalBody${hasImage ? '' : ' noImage'}`}>
          <h2 className="modalName">{launch.name}</h2>
          <p className="modalDate">{new Date(launch.net).toLocaleString()}</p>

          <div className="modalMeta">
            {launch.status && (
              <div className="modalField">
                <span className="modalLabel">Status</span>
                <span className="modalValue" style={statusStyle(launch.status)}>{launch.status}</span>
              </div>
            )}
            {launch.provider && (
              <div className="modalField">
                <span className="modalLabel">Provider</span>
                <span className="modalValue">{launch.provider}</span>
              </div>
            )}
            {launch.rocket && (
              <div className="modalField">
                <span className="modalLabel">Rocket</span>
                <span className="modalValue">{launch.rocket}</span>
              </div>
            )}
            {launch.mission && (
              <div className="modalField">
                <span className="modalLabel">Mission</span>
                <span className="modalValue">{launch.mission}</span>
              </div>
            )}
            {launch.orbit && (
              <div className="modalField">
                <span className="modalLabel">Orbit</span>
                <span className="modalValue">{launch.orbit}</span>
              </div>
            )}
            {launch.pad && (
              <div className="modalField">
                <span className="modalLabel">Launch Pad</span>
                <span className="modalValue">{launch.pad}</span>
              </div>
            )}
            {launch.location && (
              <div className="modalField">
                <span className="modalLabel">Location</span>
                <span className="modalValue">{launch.location}</span>
              </div>
            )}
            {launch.probability != null && (
              <div className="modalField">
                <span className="modalLabel">Probability</span>
                <span className="modalValue">{launch.probability}%</span>
              </div>
            )}
          </div>

          {launch.missionDescription && (
            <div className="modalDescription">
              <h3 className="modalDescTitle">Mission Details</h3>
              <p>{launch.missionDescription}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
