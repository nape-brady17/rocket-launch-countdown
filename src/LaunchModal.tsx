import { useEffect } from 'react';
import type { Launch } from './types';
import './LaunchModal.css';

interface Props {
  launch: Launch;
  onClose: () => void;
}

export default function LaunchModal({ launch, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modalBackdrop" onClick={onClose}>
      <div className="modalContent" onClick={e => e.stopPropagation()}>
        <button className="modalClose" onClick={onClose}>×</button>

        {launch.image && (
          <img
            className="modalImage"
            src={launch.image}
            alt={launch.name}
          />
        )}

        <div className="modalBody">
          <h2 className="modalName">{launch.name}</h2>
          <p className="modalDate">{new Date(launch.net).toLocaleString()}</p>

          <div className="modalMeta">
            {launch.status && (
              <div className="modalField">
                <span className="modalLabel">Status</span>
                <span className="modalValue">{launch.status}</span>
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
                <span className="modalLabel">Weather Probability</span>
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
