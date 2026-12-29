'use client';

// Subsolul unui formular, la fel peste tot: în stânga renunți (sau ștergi), în dreapta salvezi.
export default function FormFoot({ left, state = {}, children }) {
  return (
    <div className="adm-foot">
      <div className="adm-foot__l">{left}</div>
      <div className="adm-foot__r">
        <span className="adm-foot__msg" role="status">
          {state.error ? <span className="adm-error">{state.error}</span> : state.ok ? <span className="adm-ok">{state.ok}</span> : null}
        </span>
        {children}
      </div>
    </div>
  );
}
