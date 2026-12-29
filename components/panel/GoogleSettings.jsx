'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtWhen, plural } from '@/lib/dates';
import useSave from './useSave';
import { useConfirm } from './Confirm';

const kb = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

// Contul Google: calendarul cu evenimente și backup-ul zilnic în Drive. Plus backup descărcat de mână.
export default function GoogleSettings({ status, flash }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { state, save, done } = useSave();
  const [first, setFirst] = useState(flash); // mesajul cu care te-ai întors de la Google

  async function act(action, ok, body = {}) {
    setFirst(null);
    const j = await save('/api/boss/google', 'POST', { action, ...body }, '');
    if (!j) return;
    done(typeof ok === 'function' ? ok(j) : ok);
    router.refresh();
  }
  async function disconnect() {
    const yes = await confirm({
      title: 'Deconectezi contul Google?',
      body: <p>Evenimentele noi nu mai intră în calendarul firmei, iar backup-ul zilnic se oprește. Ce e deja acolo rămâne.</p>,
      confirmLabel: 'Deconectează',
      cancelLabel: 'Rămâne conectat',
      danger: true,
    });
    if (yes) act('disconnect', 'Contul Google e deconectat.');
  }
  const error = state.error || first?.error;
  const ok = state.ok || first?.ok;

  return (
    <section className="adm-card" id="google">
      <h2 className="adm-h2">Google Calendar și backup</h2>
      {!status.configured ? (
        <p className="adm-alert adm-small">Conectarea cu Google nu e pregătită pe server. Pașii sunt în README, la „Google”. Backup-ul descărcat de mână merge și fără.</p>
      ) : !status.connected ? (
        <>
          <p className="adm-muted adm-lead">
            Evenimentele confirmate intră în calendarul contului pe care îl conectezi, iar fiecare om din echipă primește invitație pe emailul din profil. În Drive se salvează zilnic o copie a bazei de date.
          </p>
          <a className="btn btn--small" href="/api/boss/google/connect">
            Conectează contul Google
          </a>
        </>
      ) : (
        <>
          <p className="adm-muted adm-lead">
            Conectat ca <strong>{status.email || 'cont Google'}</strong> din {fmtWhen(status.connectedAt)}. Evenimentele confirmate intră singure în calendar, cu invitație pentru cine are emailul în profil.
          </p>
          <dl className="adm-facts">
            <div>
              <dt>Ultima sincronizare</dt>
              <dd>{status.lastSync ? fmtWhen(status.lastSync) : 'încă nu'}</dd>
            </div>
            <div>
              <dt>Ultimul backup în Drive</dt>
              <dd>{status.lastBackup ? `${fmtWhen(status.lastBackup.at)}, ${kb(status.lastBackup.size)}` : 'încă nu'}</dd>
            </div>
          </dl>
          {status.lastError && <p className="adm-alert adm-small">{status.lastError}</p>}
          <label className="adm-check adm-section">
            <input type="checkbox" defaultChecked={status.autoBackup} onChange={(e) => act('autoBackup', e.target.checked ? 'Backup zilnic pornit.' : 'Backup zilnic oprit.', { on: e.target.checked })} />
            Backup în Drive în fiecare zi (rămân ultimele 30)
          </label>
          <div className="adm-row adm-row--wrap">
            <button type="button" className="btn btn--small btn--ghost" disabled={state.busy} onClick={() => act('sync', (j) => `Sincronizat: ${plural(j.ok, 'eveniment', 'evenimente')}${j.failed ? `, ${j.failed} cu eroare` : ''}.`)}>
              Sincronizează calendarul
            </button>
            <button type="button" className="btn btn--small btn--ghost" disabled={state.busy} onClick={() => act('backup', 'Backup-ul e în Drive.')}>
              Backup în Drive acum
            </button>
            <button type="button" className="adm-link adm-link--danger" disabled={state.busy} onClick={disconnect}>
              Deconectează
            </button>
          </div>
        </>
      )}
      <p className="adm-row adm-row--wrap">
        <a className="btn btn--small btn--ghost" href="/api/boss/backup" download>
          Descarcă backup
        </a>
        <span className="adm-muted adm-small">Toată baza de date, într-un fișier. Fără poze și filmări.</span>
      </p>
      <p role="status" className={`adm-small ${error ? 'adm-error' : 'adm-ok'}`}>
        {state.busy ? '' : error || ok}
      </p>
    </section>
  );
}
