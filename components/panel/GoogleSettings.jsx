'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtWhen } from '@/lib/dates';

const kb = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

// Contul Google: calendarul cu evenimente și backup-ul zilnic în Drive. Plus backup descărcat de mână.
export default function GoogleSettings({ status, flash }) {
  const router = useRouter();
  const [state, setState] = useState({ busy: '', error: flash?.error || '', ok: flash?.ok || '' });

  async function act(action, body = {}, ok = '') {
    setState({ busy: action, error: '', ok: '' });
    const res = await fetch('/api/boss/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...body }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: '', error: j.error || 'Nu s-a putut.', ok: '' });
    setState({ busy: '', error: '', ok: typeof ok === 'function' ? ok(j) : ok });
    router.refresh();
  }

  return (
    <section className="adm-card adm-section" id="google">
      <h2 className="adm-h2">Google Calendar și backup</h2>
      {!status.configured ? (
        <p className="adm-alert adm-small">
          Google nu e setat pe server. Trebuie completate GOOGLE_CLIENT_ID și GOOGLE_CLIENT_SECRET (pașii sunt în README). Backup-ul descărcat de mână, de mai jos, merge și fără.
        </p>
      ) : !status.connected ? (
        <>
          <p className="adm-muted adm-small adm-lead">
            Conectează contul Google al firmei. Evenimentele intră în calendarul lui principal, iar fiecare om din echipă primește invitație pe emailul din profil. În Drive aplicația vede doar folderul ei de backup.
          </p>
          <a className="btn btn--small" href="/api/boss/google/connect">
            Conectează contul Google
          </a>
        </>
      ) : (
        <>
          <p className="adm-muted adm-small adm-lead">
            Conectat ca <strong>{status.email || 'cont Google'}</strong> din {fmtWhen(status.connectedAt)}. Evenimentele noi și cele schimbate intră singure în calendarul firmei. Echipa primește invitație pe email, și una nouă la fiecare schimbare. Cine nu are email în profil nu primește nimic.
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
            <input type="checkbox" defaultChecked={status.autoBackup} onChange={(e) => act('autoBackup', { on: e.target.checked }, e.target.checked ? 'Backup zilnic pornit.' : 'Backup zilnic oprit.')} />
            Backup automat în Drive, o dată pe zi. Se păstrează ultimele 30.
          </label>
          <div className="adm-row adm-row--wrap">
            <button type="button" className="btn btn--small" disabled={Boolean(state.busy)} onClick={() => act('sync', {}, (j) => `Sincronizat: ${j.ok} evenimente${j.failed ? `, ${j.failed} cu eroare` : ''}.`)}>
              {state.busy === 'sync' ? 'Se sincronizează…' : 'Sincronizează calendarul acum'}
            </button>
            <button type="button" className="btn btn--small btn--ghost" disabled={Boolean(state.busy)} onClick={() => act('backup', {}, 'Backup-ul e în Drive.')}>
              {state.busy === 'backup' ? 'Se urcă…' : 'Backup în Drive acum'}
            </button>
            <button type="button" className="adm-link adm-small" disabled={Boolean(state.busy)} onClick={() => act('disconnect', {}, 'Contul Google e deconectat.')}>
              Deconectează
            </button>
          </div>
        </>
      )}
      <p className="adm-row">
        <a className="btn btn--small btn--ghost" href="/api/boss/backup">
          Descarcă backup acum
        </a>
        <span className="adm-muted adm-small">Un fișier .json.gz cu toată baza de date. Pozele și video-urile nu intră.</span>
      </p>
      {state.error && <p className="adm-error adm-small">{state.error}</p>}
      {state.ok && <p className="adm-ok adm-small">{state.ok}</p>}
    </section>
  );
}
