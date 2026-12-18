'use client';

import { useState } from 'react';
import { CATEGORIES, CATEGORY_LABEL, fmtEur, toEuro } from '@/lib/money';

async function send(url, method, body) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || 'Nu s-a putut salva.');
  return j;
}

// Catalogul de pachete: prețurile de bază din care se fac ofertele.
export default function PackagesEditor({ packages: initial }) {
  const [packages, setPackages] = useState(initial);
  const [showArchived, setShowArchived] = useState(false);
  const replace = (p) => setPackages((ps) => ps.map((x) => (x.id === p.id ? p : x)));
  const archived = packages.filter((p) => !p.active);

  return (
    <div className="adm-stack">
      {CATEGORIES.map(([cat, label]) => {
        const list = packages.filter((p) => p.category === cat && p.active);
        return (
          <section className="adm-card" key={cat}>
            <h2 className="adm-h2">{label}</h2>
            {list.length === 0 && <p className="adm-muted">Niciun pachet aici.</p>}
            <ul className="adm-pkgs">
              {list.map((p) => (
                <PackageRow key={p.id} pkg={p} onChange={replace} />
              ))}
            </ul>
          </section>
        );
      })}

      <NewPackage onAdd={(p) => setPackages((ps) => [...ps, p])} />

      {archived.length > 0 && (
        <section className="adm-card">
          <button type="button" className="adm-link" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? 'Ascunde' : 'Arată'} pachetele scoase din ofertă ({archived.length})
          </button>
          {showArchived && (
            <ul className="adm-list">
              {archived.map((p) => (
                <li key={p.id}>
                  <span>
                    {CATEGORY_LABEL[p.category]}: <strong>{p.name}</strong> <span className="adm-muted">{fmtEur(p.price)}</span>
                  </span>
                  <button type="button" className="adm-link" onClick={() => send(`/api/boss/packages/${p.id}`, 'PATCH', { active: true }).then((j) => replace(j.package))}>
                    Pune înapoi
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function PackageRow({ pkg, onChange }) {
  const [form, setForm] = useState({ name: pkg.name, description: pkg.description, price: toEuro(pkg.price) });
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const dirty = form.name !== pkg.name || form.description !== pkg.description || form.price !== toEuro(pkg.price);

  async function save(body, okText = 'Salvat.') {
    setState({ busy: true, error: '', ok: '' });
    try {
      const j = await send(`/api/boss/packages/${pkg.id}`, 'PATCH', body);
      onChange(j.package);
      setForm({ name: j.package.name, description: j.package.description, price: toEuro(j.package.price) });
      setState({ busy: false, error: '', ok: okText });
    } catch (err) {
      setState({ busy: false, error: err.message, ok: '' });
    }
  }

  return (
    <li className="adm-pkg">
      <form
        className="adm-pkg__form"
        onSubmit={(e) => {
          e.preventDefault();
          save(form);
        }}
      >
        <label className="field adm-pkg__name">
          <span>Nume</span>
          <input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </label>
        <label className="field adm-pkg__price">
          <span>Preț (€)</span>
          <input type="number" min={0} step="0.01" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        </label>
        <label className="field adm-pkg__desc">
          <span>Descriere (o vede clientul)</span>
          <input value={form.description} maxLength={300} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <div className="adm-pkg__actions">
          {pkg.price === 0 && !dirty && <span className="adm-tag adm-tag--off">fără preț</span>}
          {state.error && <span className="adm-error adm-small">{state.error}</span>}
          {state.ok && !dirty && <span className="adm-ok adm-small">{state.ok}</span>}
          <button className="btn btn--small" type="submit" disabled={!dirty || state.busy}>
            Salvează
          </button>
          <button type="button" className="adm-link" disabled={state.busy} onClick={() => save({ active: false }, 'Scos din ofertă.')}>
            Scoate
          </button>
        </div>
      </form>
    </li>
  );
}

function NewPackage({ onAdd }) {
  const [state, setState] = useState({ busy: false, error: '' });

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ busy: true, error: '' });
    try {
      const j = await send('/api/boss/packages', 'POST', Object.fromEntries(new FormData(form)));
      onAdd(j.package);
      form.reset();
      setState({ busy: false, error: '' });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">Pachet nou</h2>
      <div className="adm-grid">
        <label className="field">
          <span>Categorie</span>
          <select name="category" defaultValue="efecte">
            {CATEGORIES.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Preț (€)</span>
          <input name="price" type="number" min={0} step="0.01" inputMode="decimal" />
        </label>
        <label className="field field--wide">
          <span>Nume</span>
          <input name="name" maxLength={80} required placeholder="ex. Ring de dans LED" />
        </label>
        <label className="field field--wide">
          <span>Descriere (o vede clientul)</span>
          <input name="description" maxLength={300} />
        </label>
      </div>
      <div className="adm-row adm-row--end">
        {state.error && <p className="adm-error">{state.error}</p>}
        <button className="btn" type="submit" disabled={state.busy}>
          Adaugă
        </button>
      </div>
    </form>
  );
}
