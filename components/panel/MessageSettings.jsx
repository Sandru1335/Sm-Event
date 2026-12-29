'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { plural } from '@/lib/dates';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

const KINDS = [
  ['newLead', 'Cerere nouă de pe site', 'Îți vine imediat, cu numele și telefonul.'],
  ['questionnaire', 'Clientul a completat planificarea', 'Îți vine imediat.'],
  ['clientReceipt', 'Confirmarea cererii', 'Clientul primește „te sunăm”, dacă a lăsat email.'],
];
const VARS = {
  advanceReminder: '{prenume}, {eveniment}, {suma}, {link}, {nume}',
  planningReminder: '{prenume}, {eveniment}, {zile}, {link}, {nume}',
  thanks: '{prenume}, {eveniment}, {recenzie}, {nume}',
};

// Toate emailurile pe care le trimite aplicația: unde ajung ale tale, care sunt pornite și textele pentru clienți.
export default function MessageSettings({ notify, auto, messages, editable, defaults, mail, outbox }) {
  const router = useRouter();
  const [n, setN] = useState(notify);
  const [a, setA] = useState(auto);
  const [open, setOpen] = useState('');
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  const test = useSave();
  useUnsaved(dirty);
  const touch = () => (setDirty(true), clear());

  async function onSubmit(e) {
    e.preventDefault();
    if (!(await save('/api/boss/email', 'PUT', n, ''))) return;
    if (!(await save('/api/boss/auto', 'PUT', a))) return;
    setDirty(false);
    router.refresh();
  }

  const row = (key, label, hint, on, flip, extra) => (
    <li key={key}>
      <label className="adm-check">
        <input type="checkbox" checked={Boolean(on)} onChange={(e) => (flip(e.target.checked), touch())} />
        <span>
          <strong>{label}</strong>
          <span className="adm-muted adm-small adm-block">{hint}</span>
        </span>
      </label>
      {extra}
    </li>
  );
  const stuck = outbox.recent.filter((m) => m.status !== 'sent');

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      {mail.configured ? (
        <p className="adm-muted adm-small adm-lead">
          Pleacă de la <strong>{mail.from}</strong>. Trimise până acum: {outbox.sent}
          {outbox.pending > 0 && `, în așteptare: ${outbox.pending}`}
          {outbox.failed > 0 && `, eșuate: ${outbox.failed}`}.
        </p>
      ) : (
        <p className="adm-alert adm-small adm-lead">Încă nu pleacă niciun email: lipsește căsuța de email a firmei din setările serverului. Pașii sunt în README, la „Email”. Restul aplicației merge și fără.</p>
      )}

      <div className="adm-fields">
        <label className="field field--2">
          <span>Emailurile pentru tine ajung la</span>
          <input type="email" value={n.to} onChange={(e) => (setN({ ...n, to: e.target.value }), touch())} placeholder="ex. boss@soundmasters.ro" />
        </label>
      </div>
      {mail.configured && n.to && !dirty && (
        <p className="adm-small adm-section">
          <button type="button" className="adm-link" disabled={test.state.busy} onClick={() => test.save('/api/boss/email', 'POST', { to: n.to }, `Testul a plecat spre ${n.to}. Caută-l și în Spam.`)}>
            {test.state.busy ? 'Se trimite…' : 'Trimite-mi un email de test'}
          </button>{' '}
          <span role="status" className={test.state.error ? 'adm-error' : 'adm-ok'}>
            {test.state.error || test.state.ok}
          </span>
        </p>
      )}

      <div className="adm-split adm-section">
        <section>
          <h2 className="adm-h2">Când se întâmplă ceva</h2>
          <ul className="adm-auto">{KINDS.map(([k, label, hint]) => row(k, label, hint, n[k], (v) => setN({ ...n, [k]: v })))}</ul>
        </section>
        <section>
          <h2 className="adm-h2">La timpul lor, singure</h2>
          <ul className="adm-auto">
            {messages.map((m) =>
              row(
                m.key,
                m.label,
                m.hint,
                a[m.key],
                (v) => setA({ ...a, [m.key]: v }),
                <>
                  {editable.includes(m.key) && (
                    <button type="button" className="adm-link adm-small" aria-expanded={open === m.key} onClick={() => setOpen(open === m.key ? '' : m.key)}>
                      {open === m.key ? 'Ascunde textul' : 'Schimbă textul'}
                    </button>
                  )}
                  {open === m.key && (
                    <div className="field">
                      <textarea aria-label={`Textul: ${m.label}`} rows={9} maxLength={3000} value={a.texts[m.key]} onChange={(e) => (setA({ ...a, texts: { ...a.texts, [m.key]: e.target.value } }), touch())} />
                      <em className="adm-muted adm-small">
                        Se completează singure: {VARS[m.key]}.{' '}
                        <button type="button" className="adm-link" onClick={() => (setA({ ...a, texts: { ...a.texts, [m.key]: defaults[m.key] } }), touch())}>
                          Pune textul de la început
                        </button>
                      </em>
                    </div>
                  )}
                  {m.key === 'thanks' && (
                    <label className="field">
                      <span>Linkul de recenzie Google</span>
                      <input value={a.reviewUrl} maxLength={500} inputMode="url" placeholder="https://g.page/r/…/review" onChange={(e) => (setA({ ...a, reviewUrl: e.target.value }), touch())} />
                    </label>
                  )}
                </>,
              ),
            )}
          </ul>
        </section>
      </div>
      {stuck.length > 0 && (
        <details className="adm-more">
          <summary>{plural(stuck.length, 'email care n-a plecat', 'emailuri care n-au plecat')}</summary>
          <ul className="adm-list">
            {stuck.map((m) => (
              <li key={m.id}>
                <span className={m.status === 'failed' ? 'adm-error' : ''}>{m.status === 'failed' ? 'Eșuat' : 'În așteptare'}</span>
                <span className="adm-muted adm-small">
                  {m.subject}, către {m.to}
                  {m.error && `. ${m.error}`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <FormFoot state={state} stick />
    </form>
  );
}
