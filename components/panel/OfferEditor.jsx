'use client';

import Icon from '@/components/Icon';
import { useMemo, useState } from 'react';
import useRefresh from './useRefresh';
import { CATEGORIES, fmtEur, toEuro, toCents, offerTotals, advanceFor, ADVANCE_PERCENT } from '@/lib/money';
import { fmtDay, fmtWhen, todayInRomania } from '@/lib/dates';
import { waLink } from '@/lib/whatsapp';
import { offerValues, fillMessage } from '@/lib/templates';
import { addDays } from '@/lib/calendar';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';
import { useConfirm } from './Confirm';
import { contractPrompt } from './contractPrompt';

let keySeq = 0;
const withKey = (it) => ({ ...it, key: ++keySeq, unitPrice: toEuro(it.unitPrice) });

// Descrierea crește cât textul, ca să se vadă toată.
const fit = (el) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
};

// Oferta nouă pornește din template: pachetele, mesajul și valabilitatea alese de boss.
const fromTemplate = (t, packages) => ({
  items: t.packages.map(({ id, qty }) => ({ p: packages.find((x) => x.id === id), qty })).filter((x) => x.p).map(({ p, qty }) => ({ packageId: p.id, category: p.category, name: p.name, description: p.description, qty, unitPrice: p.price })),
  validUntil: t.validDays ? addDays(todayInRomania(), Number(t.validDays)) : '',
  clientNote: t.note,
});

// Oferta, direct în fișa evenimentului: o salvezi, o trimiți pe WhatsApp, apoi treci că a acceptat-o clientul.
// Contractul îl generează din ea doar boss-ul (`boss`). `offer` e null până la prima salvare.
// `template`: template-ul de ofertă. `gaps`: ce ar rămâne gol în contract. `office`: telefonul firmei, pentru mesaj.
// `accepted`: oferta unui contract nesemnat și neplătit. Se schimbă liniile, reducerea și mesajul, iar contractul ia totalul nou.
export default function OfferEditor({ offer: saved0, template, office = '', gaps = [], leadId, client, packages, djs = [], djBusy = {}, boss = false, eventId, seenAt = '', accepted = false, onClose }) {
  const refresh = useRefresh();
  const confirm = useConfirm();
  const [offer, setOffer] = useState(saved0);
  const [initial] = useState(() => saved0 || (template && fromTemplate(template, packages)));
  const [items, setItems] = useState(() => (initial?.items || []).map(withKey));
  const [form, setForm] = useState({
    dj: initial?.dj || '',
    djFee: toEuro(initial?.djFee || 0),
    discount: toEuro(initial?.discount || 0),
    validUntil: initial?.validUntil || '',
    clientNote: initial?.clientNote || '',
  });
  const [dirty, setDirty] = useState(false);
  const { state, save, fail, clear } = useSave();
  useUnsaved(dirty, 'oferta');

  const totals = useMemo(
    () =>
      offerTotals(
        items.map((it) => ({ qty: Number(it.qty) || 0, unitPrice: toCents(it.unitPrice) || 0 })),
        toCents(form.discount) || 0,
      ),
    [items, form.discount],
  );
  const unpriced = items.filter((it) => !toCents(it.unitPrice)).length;
  const saved = Boolean(offer) && !dirty;
  const ready = saved && items.length > 0 && totals.total > 0;

  const touch = () => (setDirty(true), clear());
  const change = (patch) => (setForm((f) => ({ ...f, ...patch })), touch());
  const setItem = (key, patch) => (setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x))), touch());
  const add = (it) => (setItems((xs) => [...xs, withKey(it)]), touch());

  function addPackage(id) {
    const p = packages.find((x) => String(x.id) === id);
    if (p) add({ packageId: p.id, category: p.category, name: p.name, description: p.description, qty: 1, unitPrice: p.price });
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!items.length) return fail('Adaugă cel puțin o linie.');
    let id = offer?.id;
    if (!id) {
      const made = await save('/api/boss/offers', 'POST', { leadId }, '');
      if (!made) return;
      id = made.id;
      setOffer({ id });
    }
    const { djFee, ...rest } = form;
    const j = await save(`/api/boss/offers/${id}`, 'PATCH', { ...rest, ...(boss && { djFee }), items: items.map(({ key, ...it }) => it) }, 'Salvată.');
    if (!j) return;
    setOffer(j.offer);
    setDirty(false);
    refresh();
    onClose?.();
  }

  async function sendWhatsApp() {
    const link = `${window.location.origin}/client/${client.token}?tab=oferta`;
    const text = fillMessage(template.message, offerValues({ client, totals, validUntil: form.validUntil, link, phone: office }));
    window.open(waLink(client.phone, text), '_blank', 'noopener');
    if (offer.status === 'trimisa') return;
    const j = await save(`/api/boss/offers/${offer.id}/status`, 'POST', { status: 'trimisa' }, 'Trimisă.');
    if (!j) return;
    setOffer(j.offer);
    refresh();
  }

  async function setAgreed(agreed) {
    const j = await save(`/api/boss/offers/${offer.id}/status`, 'POST', { agreed }, '');
    if (!j) return;
    setOffer(j.offer);
    refresh();
  }

  async function makeContract() {
    if (!(await confirm(contractPrompt({ total: totals.total, advance: advanceFor(totals.total), gaps })))) return;
    if (await save(`/api/boss/events/${eventId}`, 'PATCH', { status: 'confirmat' }, '')) refresh();
  }

  const money = { type: 'number', min: 0, step: '0.01', inputMode: 'decimal' };
  const hint = accepted ? (
    <button type="button" className="adm-link" onClick={onClose}>
      Renunță
    </button>
  ) : ready && offer.agreedAt ? (
    <span className="adm-small">
      <span className="adm-ok">Clientul a acceptat oferta.</span> {!boss && 'Contractul îl generează boss-ul.'}{' '}
      <button type="button" className="adm-link" onClick={() => setAgreed(false)} disabled={state.busy}>
        N-a acceptat-o
      </button>
    </span>
  ) : ready ? (
    <button type="button" className="adm-link" onClick={() => setAgreed(true)} disabled={state.busy}>
      Clientul a acceptat oferta
    </button>
  ) : saved && !totals.total ? (
    <span className="adm-warn adm-small">Pune prețurile ca s-o poți trimite. Prețurile standard se trec o dată, în Setări, la Pachete.</span>
  ) : !client.phone ? (
    <span className="adm-warn adm-small">Lipsește telefonul: pune-l în Detalii.</span>
  ) : items.length > 0 ? (
    <span className="adm-muted adm-small">Întâi salvezi, apoi o trimiți.</span>
  ) : null;

  return (
    <form className="adm-card adm-offer" onSubmit={onSubmit}>
      <div className="adm-offer__main">
        <div className="adm-offer__top">
          <h2 className="adm-h2">{accepted ? 'Schimbă oferta' : 'Ofertă'}</h2>
          {!accepted && offer?.sentAt && (
            <span className="adm-muted adm-small">
              Trimisă pe {fmtDay(offer.sentAt.slice(0, 10))}. {seenAt > offer.sentAt ? `Clientul a deschis-o ${fmtWhen(seenAt)}.` : 'Clientul n-a deschis-o încă.'}
            </span>
          )}
        </div>
        {items.length > 0 ? (
          <div className="adm-lines">
            <div className="adm-line adm-line--head" aria-hidden="true">
              <span>Serviciu</span>
              <span>Descriere</span>
              <span>Buc.</span>
              <span>Preț (€)</span>
              <span className="adm-line__total">Total</span>
            </div>
            {items.map((it) => (
              <div key={it.key} className="adm-line field" role="group" aria-label={it.name || 'Linie nouă'}>
                <input className="adm-line__name" aria-label="Serviciu" value={it.name} maxLength={80} required onChange={(e) => setItem(it.key, { name: e.target.value })} placeholder="Ce e" />
                <textarea
                  className="adm-line__desc"
                  aria-label="Descriere"
                  rows={1}
                  ref={fit}
                  value={it.description}
                  maxLength={300}
                  onChange={(e) => (fit(e.target), setItem(it.key, { description: e.target.value }))}
                  placeholder="Descriere, dacă vrei"
                />
                <label className="adm-line__qty">
                  <span>Buc.</span>
                  <input type="number" min={1} max={999} inputMode="numeric" value={it.qty} onChange={(e) => setItem(it.key, { qty: e.target.value })} />
                </label>
                <label className="adm-line__price">
                  <span>Preț (€)</span>
                  <input {...money} value={it.unitPrice} onChange={(e) => setItem(it.key, { unitPrice: e.target.value })} />
                </label>
                <strong className="adm-line__total">{fmtEur((Number(it.qty) || 0) * (toCents(it.unitPrice) || 0))}</strong>
                <button type="button" className="adm-x adm-line__x" onClick={() => (setItems((xs) => xs.filter((x) => x.key !== it.key)), touch())} aria-label={`Scoate ${it.name || 'linia'}`} title="Scoate">
                  <Icon name="x" size={16} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="adm-muted">Alege primul pachet. Prețul vine din Setări și îl poți schimba doar aici, pentru evenimentul ăsta.</p>
        )}
        <label className="field adm-offer__add">
          <span className={items.length ? 'sr-only' : undefined}>Adaugă în ofertă</span>
          <select value="" onChange={(e) => (e.target.value === 'liber' ? add({ packageId: null, category: 'altele', name: '', description: '', qty: 1, unitPrice: 0 }) : addPackage(e.target.value))}>
            <option value="">{items.length ? '+ Încă un pachet' : 'Alege un pachet'}</option>
            <option value="liber">Altceva, scriu eu</option>
            {CATEGORIES.map(([cat, label]) => (
              <optgroup key={cat} label={label}>
                {packages
                  .filter((p) => p.category === cat)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.price ? fmtEur(p.price) : 'fără preț'}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Mesaj pentru client (apare pe ofertă)</span>
          <textarea rows={2} maxLength={1000} value={form.clientNote} onChange={(e) => change({ clientNote: e.target.value })} placeholder="ex. Prețul include transportul și montajul în Timișoara." />
        </label>
      </div>

      <div className="adm-offer__side">
        <label className="field">
          <span>Reducere (€)</span>
          <input {...money} value={form.discount} onChange={(e) => change({ discount: e.target.value })} />
        </label>
        {!accepted && (
          <>
            <label className="field">
              <span>Valabilă până la</span>
              <input type="date" value={form.validUntil} onChange={(e) => change({ validUntil: e.target.value })} />
            </label>
            <label className="field">
              <span>DJ</span>
              <select value={form.dj} onChange={(e) => change({ dj: e.target.value })}>
                <option value="">Nehotărât</option>
                {djs.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {d.name}
                    {djBusy[d.slug] ? ` (${djBusy[d.slug]})` : ''}
                  </option>
                ))}
              </select>
              {form.dj && djBusy[form.dj] && <em className="adm-warn adm-small">În ziua evenimentului {djBusy[form.dj]}.</em>}
            </label>
            {boss && (
              <label className="field">
                <span>Onorariu DJ (€), îl vezi doar tu</span>
                <input {...money} value={form.djFee} onChange={(e) => change({ djFee: e.target.value })} />
              </label>
            )}
          </>
        )}
        <dl className="adm-totals">
          {totals.discount > 0 && (
            <>
              <dt>Subtotal</dt>
              <dd>{fmtEur(totals.subtotal)}</dd>
              <dt>Reducere</dt>
              <dd>{fmtEur(-totals.discount)}</dd>
            </>
          )}
          <dt className="adm-totals__k">Total</dt>
          <dd className="adm-totals__big">{fmtEur(totals.total)}</dd>
          <dt>Avans ({ADVANCE_PERCENT}%)</dt>
          <dd>{fmtEur(advanceFor(totals.total))}</dd>
        </dl>
        {unpriced > 0 && <p className="adm-warn adm-small">{unpriced === 1 ? 'O linie nu are preț.' : `${unpriced} linii nu au preț.`}</p>}
      </div>

      <FormFoot state={state} stick left={hint}>
        <button className={`btn btn--small${ready && !accepted ? ' btn--ghost' : ''}`} type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Salvează'}
        </button>
        {!accepted && (
          <button className={`btn btn--small${ready && !offer.agreedAt ? '' : ' btn--ghost'}`} type="button" onClick={sendWhatsApp} disabled={!ready || !client.phone || state.busy}>
            Trimite pe WhatsApp
          </button>
        )}
        {!accepted && boss && ready && (
          <button className={`btn btn--small${offer.agreedAt ? '' : ' btn--ghost'}`} type="button" onClick={makeContract} disabled={state.busy || !client.phone}>
            Generează contractul din ofertă
          </button>
        )}
      </FormFoot>
    </form>
  );
}
