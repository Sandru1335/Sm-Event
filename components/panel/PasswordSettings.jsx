'use client';

import { useState } from 'react';
import FormFoot from './FormFoot';
import useSave from './useSave';

function PasswordCard({ zone, title, text, first, needsCurrent }) {
  const { state, save, fail } = useSave();
  const [temporary, setTemporary] = useState(first);

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data.password !== data.repeat) return fail('Parolele nu sunt la fel.');
    const ok = zone === 'team' ? 'Schimbată. Toți din echipă intră din nou, cu parola nouă.' : 'Schimbată.';
    if (!(await save('/api/boss/passwords', 'POST', { zone, password: data.password, current: data.current }, ok))) return;
    form.reset();
    setTemporary(false);
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">{title}</h2>
      <p className="adm-muted adm-lead">{text}</p>
      {temporary && <p className="adm-alert adm-small">Încă e parola provizorie, de la publicare. Schimb-o.</p>}
      <input type="text" name="username" value={zone === 'boss' ? 'boss' : 'echipa'} autoComplete="username" readOnly hidden />
      <div className="adm-fields">
        {needsCurrent && (
          <label className="field field--all">
            <span>Parola actuală</span>
            <input name="current" type="password" autoComplete="current-password" required />
          </label>
        )}
        <label className="field">
          <span>Parola nouă (minim 8 caractere)</span>
          <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <label className="field">
          <span>Încă o dată</span>
          <input name="repeat" type="password" autoComplete="new-password" minLength={8} required />
        </label>
      </div>
      <FormFoot state={state} label="Schimbă parola" />
    </form>
  );
}

// `teamFirst`, `bossFirst`: încă se folosește parola pusă la publicare, nu una aleasă de aici.
export default function PasswordSettings({ teamFirst, bossFirst, bossSet }) {
  return (
    <div className="adm-stack">
      <PasswordCard zone="team" title="Parola echipei" text="E aceeași pentru toată echipa. Dacă pleacă cineva, schimb-o." first={teamFirst} />
      <PasswordCard zone="boss" title="Parola ta" text="Deschide zona de boss, cu banii. Alta decât cea a echipei." first={bossFirst} needsCurrent={bossSet} />
    </div>
  );
}
