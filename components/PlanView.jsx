import { isLink } from '@/lib/plan';
import './plan.css';

// Planul serii, de citit: momentele în ordine, cu ora, dorința și piesele; apoi ce nu cântăm și ce se ascultă.
export default function PlanView({ plan, djNotes = '', compact = false, empty = 'Clientul n-a completat încă programul și muzica.' }) {
  const moments = (plan?.moments || []).filter((m) => m.time || m.wish || m.songs.length || !compact);
  const has = moments.some((m) => m.time || m.wish || m.songs.length) || plan?.noPlay?.length || plan?.styles;
  if (!has && !djNotes) return <p className="adm-muted">{empty}</p>;
  return (
    <div className={`plan-view${compact ? ' plan-view--compact' : ''}`}>
      {has && (
        <ol className="plan-view__moments">
          {moments.map((m) => (
            <li key={m.id}>
              <span className="plan-view__time">{m.time || (compact ? '' : 'fără oră')}</span>
              <div>
                <strong>{m.name}</strong>
                {m.wish && <p>{m.wish}</p>}
                {m.songs.length > 0 && (
                  <ul className="plan-view__songs">
                    {m.songs.map((s, i) => (
                      <li key={i}>
                        {isLink(s) ? (
                          <a href={s} target="_blank" rel="noopener noreferrer">
                            {s.replace(/^https:\/\/(www\.)?/, '')}
                          </a>
                        ) : (
                          s
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {plan?.noPlay?.length > 0 && (
        <div className="plan-view__block">
          <strong>Nu cântați</strong>
          <p>{plan.noPlay.join(', ')}</p>
        </div>
      )}
      {plan?.styles && (
        <div className="plan-view__block">
          <strong>Ce se ascultă la ei</strong>
          <p>{plan.styles}</p>
        </div>
      )}
      {djNotes && (
        <div className="plan-view__block">
          <strong>Notițele DJ-ului</strong>
          <p>{djNotes}</p>
        </div>
      )}
    </div>
  );
}
