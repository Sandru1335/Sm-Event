'use client';

// Subsolul unui formular, la fel peste tot: în stânga renunți (sau ștergi), în dreapta salvezi.
// `stick`: la formularele lungi, rămâne la vedere cât derulezi.
export default function FormFoot({ left, state = {}, label = 'Salvează', stick = false, children }) {
  return (
    <div className={`adm-foot${stick ? ' adm-foot--stick' : ''}`}>
      <div className="adm-foot__l">{left}</div>
      <div className="adm-foot__r">
        <span className="adm-foot__msg" role="status">
          {state.error ? <span className="adm-error">{state.error}</span> : state.ok ? <span className="adm-ok">{state.ok}</span> : null}
        </span>
        {children ?? (
          <button className="btn btn--small" type="submit" disabled={state.busy}>
            {state.busy ? 'Se salvează…' : label}
          </button>
        )}
      </div>
    </div>
  );
}
