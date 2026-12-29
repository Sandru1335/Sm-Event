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
  const [adding, setAdding] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const replace = (p) => setPackages((ps) => ps.map((x) => (x.id === p.id ? p : x)));
  const archived = packages.filter((p) => !p.active);

  return (
    <div className="adm-stack">
      {CATEGORIES.map(([cat, label]) => {
        const list = packages.filter((p) => p.category === cat && p.active);
        return (
          <section className="adm-card" key={cat}>
            <div className="adm-offer__top">
              <h2 className="adm-h2">{label}</h2>
              {adding !== cat && (
                <button type="button" className="btn btn--small btn--ghost" onClick={() => setAdding(cat)}>
                  + Pachet
                </button>
              )}
            </div>
            {list.length === 0 && adding !== cat && <p className="adm-muted">Niciun pachet aici.</p>}
            <ul className="adm-pkgs">
              {list.map((p) => (
                <PackageRow key={p.id} pkg={p} onChange={replace} />
              ))}
              {adding === cat && (
                <PackageRow
                  category={cat}
                  onCancel={() => setAdding('')}
                  onChange={(p) => {
                    setPackages((ps) => [...ps, p]);
                    setAdding('');
                  }}
                />
              )}
            </ul>
          </section>
        );
      })}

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

// Un pachet din listă; fără `pkg` e rândul unuia nou.
function PackageRow({ pkg, category, onChange, onCancel }) {
  const [form, setForm] = useState({ name: pkg?.name || '', description: pkg?.description || '', price: pkg ? toEuro(pkg.price) : '' });
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const dirty = !pkg || form.name !== pkg.name || form.description !== pkg.description || form.price !== toEuro(pkg.price);

  async function save(body) {
    setState({ busy: true, error: '', ok: '' });
    try {
      const j = pkg ? await send(`/api/boss/packages/${pkg.id}`, 'PATCH', body) : await send('/api/boss/packages', 'POST', { ...body, category });
      onChange(j.package);
      if (!pkg) return;
      setForm({ name: j.package.name, description: j.package.description, price: toEuro(j.package.price) });
      setState({ busy: false, error: '', ok: 'Salvat.' });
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
          <input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus={!pkg} placeholder={pkg ? undefined : 'ex. Ring de dans LED'} />
        </label>
        <label className="field adm-pkg__desc">
          <span>Descriere (o vede clientul)</span>
          <input value={form.description} maxLength={300} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="field adm-pkg__price">
          <span>Preț (€){pkg?.price === 0 && !dirty && ', lipsește'}</span>
          <input type="number" min={0} step="0.01" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        </label>
        <div className="adm-pkg__actions">
          <button type="button" className="adm-link" disabled={state.busy} onClick={() => (pkg ? save({ active: false }) : onCancel())}>
            {pkg ? 'Scoate' : 'Renunță'}
          </button>
          <button className="btn btn--small" type="submit" disabled={!dirty || state.busy}>
            Salvează
          </button>
        </div>
        {state.error && <span className="adm-error adm-small adm-pkg__msg">{state.error}</span>}
        {state.ok && !dirty && <span className="adm-ok adm-small adm-pkg__msg">{state.ok}</span>}
      </form>
    </li>
  );
}
