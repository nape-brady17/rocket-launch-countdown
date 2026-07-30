import { CiCircleInfo } from 'react-icons/ci';
import './InfoIcon.css';

const VIEW_INFO: Record<string, string[]> = {
  home: [
    'Only Florida launches (KSC + CCSFS)',
    'Includes only completed launches',
    'Powered by Launch Library 2 which may contain errors',
  ],
  upcoming: [
    'Only Florida launches (KSC + CCSFS)',
    'Filtered by Go / Go-for-Launch status automatically',
    'Shows all launches up to 6 months ahead',
    'Powered by Launch Library 2 which may contain errors',
  ],
  previous: [
    'Only Florida launches (KSC + CCSFS)',
    'Shows all launches up to 6 months back',
    'Powered by Launch Library 2 which may contain errors',
  ],
  calendar: [
    'Only Florida launches (KSC + CCSFS)',
    'Limited to 6 months before and after today',
    'Powered by Launch Library 2 which may contain errors',
  ],
};

function InfoIcon({ view }: { view: keyof typeof VIEW_INFO }) {
  const lines = VIEW_INFO[view];

  return (
    <span className="infoIcon">
      <CiCircleInfo className="infoIconTrigger" />
      <span className="infoTooltip">
        {lines.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </span>
    </span>
  );
}

export default InfoIcon;