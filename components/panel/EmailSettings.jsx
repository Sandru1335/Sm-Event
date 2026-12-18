'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const KINDS = [
  ['newLead', 'Client nou de pe site'],
  ['clientReceipt', 'Confirmare pentru client („te sunăm”), dacă a lăsat email'],
  ['accepted', 'Clientul a acceptat oferta pe pagina lui'],
  ['questionnaire', 'Clientul a completat planificarea'],
];

// Unde ajung notificările, care sunt pornite și un email de test.
export default function EmailSettings({ configured, from, notify, outbox }) {
  const router = useRouter();
  const [s, setS] = useState(notify);
  const [test, setTest] = useState(notify.to || '');
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function req(method, body, ok) {
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch('/api/boss/email', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut.', ok: '' });
    setState({ busy: false, error: '', ok });
    router.refresh();
  }

  return (
    <section className="adm-card adm-section" id="email">
      <h2 className="adm-h2">Email</h2>
      {configured ? (
        <p className="adm-muted adm-small adm-lead">
          Emailurile pleacă de la <strong>{from}</strong>. Trimise: {outbox.sent}
          {outbox.pending > 0 && `, în așteptare: ${outbox.pending}`}
          {outbox.failed > 0 && `, eșuate: ${outbox.failed}`}.
        </p>
      ) : (
        <p className="adm-alert adm-small">
          Emailul nu e setat pe server. Trebuie completate SMTP_HOST, SMTP_USER, SMTP_PASS și MAIL_FROM (vezi README). Până atunci nu pleacă niciun email, dar restul aplicației merge.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          req('PUT', s, 'Salvat.');
        }}
      >
        <label className="field">
          <span>Notificările ajung la</span>
          <input type="email" value={s.to} onChange={(e) => setS({ ...s, to: e.target.value })} placeholder="ex. boss@soundmasters.ro" />
        </label>
        <div className="adm-checks">
          {KINDS.map(([k, l]) => (
            <label key={k} className="adm-check">
              <input type="checkbox" checked={Boolean(s[k])} onChange={(e) => setS({ ...s, [k]: e.target.checked })} />
              {l}
            </label>
          ))}
        </div>
        <div className="adm-row">
          <button className="btn btn--small" type="submit" disabled={state.busy}>
            Salvează
          </button>
        </div>
      </form>
      {configured && (
        <form
          className="adm-row adm-row--wrap adm-section"
          onSubmit={(e) => {
            e.preventDefault();
            req('POST', { to: test }, `Testul a plecat spre ${test}. Verifică și în Spam.`);
          }}
        >
          <label className="field adm-grow">
            <span>Trimite un email de test la</span>
            <input type="email" value={test} onChange={(e) => setTest(e.target.value)} required />
          </label>
          <button className="btn btn--small btn--ghost" type="submit" disabled={state.busy}>
            {state.busy ? 'Se trimite…' : 'Trimite testul'}
          </button>
        </form>
      )}
      {state.error && <p className="adm-error adm-small">{state.error}</p>}
      {state.ok && <p className="adm-ok adm-small">{state.ok}</p>}
      {outbox.recent.some((m) => m.status !== 'sent') && (
        <ul className="adm-list adm-section">
          {outbox.recent
            .filter((m) => m.status !== 'sent')
            .map((m) => (
              <li key={m.id}>
                <strong className={m.status === 'failed' ? 'adm-error' : ''}>{m.status === 'failed' ? 'Eșuat' : 'În așteptare'}</strong>
                <span className="adm-muted adm-small">
                  {m.subject}, către {m.to}
                  {m.error && `. ${m.error}`}
                </span>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
