'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CATEGORIES, CATEGORY_LABEL, fmtEur, toCents, toEuro } from '@/lib/money';
import Icon from '@/components/Icon';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

const rows = (list) => list.map((p) => ({ ...p, key: `p${p.id}`, price: p.price ? toEuro(p.price) : '' }));

// Catalogul de pachete: prețurile de la care pornesc ofertele. O singură listă și un singur Salvează.
// Un pachet scos nu dispare din ofertele vechi și se poate pune înapoi.
export default function PackagesEditor({ packages }) {
  const router = useRouter();
  const [list, setList] = useState(() => rows(packages));
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  useUnsaved(dirty);

  const set = (next) => (setList(next), setDirty(true), clear());
  const patch = (key, p) => set(list.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const drop = (p) => (p.id ? patch(p.key, { active: false }) : set(list.filter((x) => x.key !== p.key)));
  const on = list.filter((p) => p.active);
  const off = list.filter((p) => !p.active);
  const unpriced = on.filter((p) => !toCents(p.price)).length;

  async function onSubmit(e) {
    e.preventDefault();
    // Ordinea din catalog: pe categorii, cum se vede pe pagină.
    const ordered = CATEGORIES.flatMap(([cat]) => on.filter((p) => p.category === cat));
    const j = await save('/api/boss/packages', 'PUT', {
      packages: ordered.map(({ id, category, name, description, price }) => ({ id, category, name, description, price: price || 0 })),
      removed: off.map((p) => p.id),
    });
    if (!j) return;
    setList(rows(j.packages));
    setDirty(false);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="adm-card">
        {unpriced > 0 && <p className="adm-alert adm-small">{unpriced === 1 ? 'Un pachet n-are preț.' : `${unpriced} pachete n-au preț.`} Fără preț, oferta nu se poate trimite.</p>}
        <div className="adm-pkg adm-pkg--head" aria-hidden="true">
          <span>Pachet</span>
          <span>Descriere (o vede clientul)</span>
          <span>Preț (€)</span>
        </div>
        {CATEGORIES.map(([cat, label]) => (
          <section key={cat} className="adm-pkgs">
            <h2 className="adm-pkgs__cat">{label}</h2>
            {on
              .filter((p) => p.category === cat)
              .map((p) => (
                <div className="adm-pkg field" key={p.key} role="group" aria-label={p.name || 'Pachet nou'}>
                  <input aria-label="Pachet" value={p.name} maxLength={80} required autoFocus={!p.id && !p.name} placeholder="ex. Ring de dans LED" onChange={(e) => patch(p.key, { name: e.target.value })} />
                  <input aria-label="Descriere" value={p.description} maxLength={300} placeholder="Descriere, dacă vrei" onChange={(e) => patch(p.key, { description: e.target.value })} />
                  <input aria-label="Preț în euro" type="number" min={0} step="0.01" inputMode="decimal" placeholder="Preț (€)" value={p.price} onChange={(e) => patch(p.key, { price: e.target.value })} />
                  <button type="button" className="adm-x" onClick={() => drop(p)} aria-label={`Scoate ${p.name || 'pachetul'}`} title="Scoate din ofertă">
                    <Icon name="x" />
                  </button>
                </div>
              ))}
            <button type="button" className="adm-link" onClick={() => set([...list, { key: `n${Date.now()}`, category: cat, name: '', description: '', price: '', active: true }])}>
              + Pachet la {label}
            </button>
          </section>
        ))}
        {off.length > 0 && (
          <details className="adm-more">
            <summary>Scoase din ofertă ({off.length})</summary>
            <ul className="adm-list">
              {off.map((p) => (
                <li key={p.key}>
                  <span>
                    {p.name}{' '}
                    <span className="adm-muted">
                      {CATEGORY_LABEL[p.category]}, {fmtEur(toCents(p.price) || 0)}
                    </span>
                  </span>
                  <button type="button" className="adm-link" onClick={() => patch(p.key, { active: true })}>
                    Pune înapoi
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
        <FormFoot state={state} stick left={dirty && <span className="adm-muted adm-small">Ai schimbări nesalvate.</span>} />
      </div>
    </form>
  );
}
