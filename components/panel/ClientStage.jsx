'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Etapa clientului. Nou, Sunat, Întâlnire și Pierdut le alegi tu.
// Ofertă trimisă, Așteaptă avansul, Confirmat și Terminat se schimbă singure, din ofertă, contract și dată.
export default function ClientStage({ leadId, stage, stageLabel, manual, meetingAt }) {
  const router = useRouter();
  const [meeting, setMeeting] = useState(meetingAt);
  const [state, setState] = useState({ busy: false, error: '' });

  async function move(body) {
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/boss/leads/${leadId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    setState({ busy: false, error: '' });
    router.refresh();
  }

  return (
    <section className="adm-card adm-stage">
      <p className="adm-stage__now">
        <span className="adm-muted adm-small">Etapa</span>
        <strong>{stageLabel}</strong>
      </p>

      {stage === 'pierdut' ? (
        <button type="button" className="btn btn--small btn--ghost" disabled={state.busy} onClick={() => move({ stage: 'redeschide' })}>
          Redeschide
        </button>
      ) : manual ? (
        <>
          <div className="adm-stage__steps" role="group" aria-label="Mută clientul">
            <button type="button" className="chip" aria-pressed={stage === 'nou'} disabled={state.busy} onClick={() => move({ stage: 'nou' })}>
              Nou
            </button>
            <button type="button" className="chip" aria-pressed={stage === 'sunat'} disabled={state.busy} onClick={() => move({ stage: 'sunat' })}>
              Sunat
            </button>
          </div>
          <form
            className="adm-stage__meet"
            onSubmit={(e) => {
              e.preventDefault();
              move({ stage: 'intalnire', meetingAt: meeting });
            }}
          >
            <label className="field">
              <span>Întâlnirea</span>
              <input type="datetime-local" value={meeting} step={900} onChange={(e) => setMeeting(e.target.value)} required />
            </label>
            <button type="submit" className="btn btn--small" disabled={state.busy || !meeting || meeting === meetingAt}>
              {meetingAt ? 'Mută întâlnirea' : 'Stabilește'}
            </button>
          </form>
        </>
      ) : (
        <p className="adm-muted adm-small">Se mută singură când trimiți oferta, faci contractul, bifezi avansul sau trece data.</p>
      )}

      {stage !== 'pierdut' && stage !== 'terminat' && (
        <button type="button" className="adm-link adm-small adm-stage__lost" disabled={state.busy} onClick={() => move({ stage: 'pierdut' })}>
          Marchează pierdut
        </button>
      )}
      {state.error && (
        <p className="adm-error adm-small" role="alert">
          {state.error}
        </p>
      )}
    </section>
  );
}
