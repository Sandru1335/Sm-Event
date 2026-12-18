'use client';

import { useState } from 'react';

function PasswordCard({ zone, title, text, isSet, needsCurrent }) {
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const [set, setSet] = useState(isSet);

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data.password !== data.repeat) return setState({ busy: false, error: 'Parolele nu sunt la fel.', ok: '' });
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch('/api/boss/passwords', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zone, password: data.password, current: data.current }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut schimba.', ok: '' });
    form.reset();
    setSet(true);
    setState({
      busy: false,
      error: '',
      ok: zone === 'team' ? 'Parola echipei e schimbată. Toți cei din echipă trebuie să intre din nou cu parola nouă.' : 'Parola ta e schimbată.',
    });
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">{title}</h2>
      <p className="adm-muted adm-lead">
        {text}{' '}
        {set ? <span className="adm-tag adm-tag--ok">✓ setată</span> : <span className="adm-tag adm-tag--off">nu e setată</span>}
      </p>
      <input type="text" name="username" value={zone === 'boss' ? 'boss' : 'echipa'} autoComplete="username" readOnly hidden />
      <div className="adm-grid">
        {needsCurrent && set && (
          <label className="field field--wide">
            <span>Parola actuală</span>
            <input name="current" type="password" autoComplete="current-password" required />
          </label>
        )}
        <label className="field">
          <span>Parolă nouă (minim 8 caractere)</span>
          <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <label className="field">
          <span>Încă o dată</span>
          <input name="repeat" type="password" autoComplete="new-password" minLength={8} required />
        </label>
      </div>
      <div className="adm-row adm-row--end">
        {state.error && (
          <p className="adm-error" role="alert">
            {state.error}
          </p>
        )}
        {state.ok && <p className="adm-ok">{state.ok}</p>}
        <button className="btn" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Schimbă parola'}
        </button>
      </div>
    </form>
  );
}

export default function PasswordSettings({ teamSet, bossSet }) {
  return (
    <div className="adm-stack">
      <PasswordCard
        zone="team"
        title="Parola echipei"
        text="O folosesc toți DJ-ii și Răzvan ca să intre în /echipa. Dacă cineva pleacă din echipă, schimb-o."
        isSet={teamSet}
      />
      <PasswordCard
        zone="boss"
        title="Parola ta"
        text="Doar pentru /boss. Folosește alta decât parola echipei."
        isSet={bossSet}
        needsCurrent
      />
    </div>
  );
}
