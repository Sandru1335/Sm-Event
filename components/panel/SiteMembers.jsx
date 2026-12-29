'use client';

import { useState } from 'react';
import Link from 'next/link';
import useBase from './useBase';

// Cine e în echipă și în ce ordine apare la „Meet the team”. Poza, textul și mixurile sunt în profilul fiecăruia.
export default function SiteMembers({ members: initial }) {
  const base = useBase();
  const [members, setMembers] = useState(initial);
  const [state, setState] = useState({ busy: '', error: '' });

  async function send(url, method, body) {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || 'Nu s-a putut salva.');
    return j;
  }

  async function run(key, fn) {
    setState({ busy: key, error: '' });
    try {
      await fn();
      setState({ busy: '', error: '' });
    } catch (e) {
      setState({ busy: '', error: e.message });
    }
  }

  const rename = (m, name) =>
    run(m.slug, async () => {
      const j = await send(`/api/boss/members/${m.slug}`, 'PATCH', { name });
      setMembers((ms) => ms.map((x) => (x.slug === m.slug ? j.member : x)));
    });

  const remove = (m) => {
    if (!window.confirm(`Îl scoți pe ${m.name} din echipă? Dispare de pe site și din aplicație. Evenimentele vechi îi păstrează numele.`)) return;
    run(m.slug, async () => {
      await send(`/api/boss/members/${m.slug}`, 'DELETE');
      setMembers((ms) => ms.filter((x) => x.slug !== m.slug));
    });
  };

  async function add(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = form.elements.name.value.trim();
    if (!name) return;
    run('new', async () => {
      const j = await send('/api/boss/members', 'POST', { name });
      setMembers((ms) => [...ms, j.member]);
      form.reset();
    });
  }

  return (
    <section className="adm-card">
      <h2 className="adm-h2">Echipa de pe site</h2>
      <p className="adm-muted adm-small adm-lead">Ordinea de aici e ordinea de pe site. Poza, textul, mixurile și emailul sunt în profil.</p>
      <ul className="adm-sitemembers">
        {members.map((m) => (
          <li key={m.slug}>
            <input
              defaultValue={m.name}
              maxLength={40}
              aria-label={`Numele lui ${m.name}`}
              disabled={state.busy === m.slug}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== m.name) rename(m, v);
                else e.target.value = m.name;
              }}
            />
            <Link href={`${base}/membri/${m.slug}`} className="btn btn--small btn--ghost">
              Profil
            </Link>
            <button type="button" className="adm-link adm-link--danger" disabled={state.busy === m.slug} onClick={() => remove(m)}>
              Scoate
            </button>
          </li>
        ))}
      </ul>
      <form className="adm-row adm-members__add" onSubmit={add}>
        <input name="name" maxLength={40} placeholder="Nume nou" aria-label="Numele membrului nou" />
        <button className="btn btn--small" type="submit" disabled={state.busy === 'new'}>
          Adaugă
        </button>
      </form>
      {state.error && <p className="adm-error adm-small">{state.error}</p>}
    </section>
  );
}
