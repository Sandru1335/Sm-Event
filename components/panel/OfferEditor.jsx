'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CATEGORIES, CATEGORY_LABEL, fmtEur, toEuro, toCents, offerTotals } from '@/lib/money';
import { fmtDay } from '@/lib/dates';
import { waLink } from '@/lib/whatsapp';

const STATUS = { ciorna: 'Ciornă', trimisa: 'Trimisă', acceptata: 'Acceptată', refuzata: 'Refuzată' };
let keySeq = 0;
const withKey = (it) => ({ ...it, key: ++keySeq, unitPrice: toEuro(it.unitPrice) });

async function send(url, method, body) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || 'Nu a mers.');
  return j;
}

export default function OfferEditor({ offer: initial, packages, djs, djBusy = {} }) {
  const router = useRouter();
  const [offer, setOffer] = useState(initial);
  const [items, setItems] = useState(() => initial.items.map(withKey));
  const [form, setForm] = useState({
    dj: initial.dj,
    djFee: toEuro(initial.djFee),
    discount: toEuro(initial.discount),
    advance: toEuro(initial.advance),
    validUntil: initial.validUntil,
    clientNote: initial.clientNote,
  });
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const [confirming, setConfirming] = useState(false);
  const locked = offer.status === 'acceptata';

  const totals = useMemo(
    () => offerTotals(items.map((it) => ({ qty: Number(it.qty) || 0, unitPrice: toCents(it.unitPrice) || 0 })), toCents(form.discount) || 0),
    [items, form.discount]
  );
  const unpriced = items.filter((it) => !toCents(it.unitPrice)).length;

  const setItem = (key, patch) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  function addPackage(id) {
    const p = packages.find((x) => String(x.id) === id);
    if (!p) return;
    setItems((xs) => [...xs, withKey({ packageId: p.id, category: p.category, name: p.name, description: p.description, qty: 1, unitPrice: p.price })]);
  }

  const payload = () => ({ ...form, items: items.map(({ key, ...it }) => it) });

  async function save(okText = 'Oferta e salvată.') {
    setState({ busy: true, error: '', ok: '' });
    try {
      const j = await send(`/api/boss/offers/${offer.id}`, 'PATCH', payload());
      setOffer((o) => ({ ...o, ...j.offer }));
      setState({ busy: false, error: '', ok: okText });
      return true;
    } catch (err) {
      setState({ busy: false, error: err.message, ok: '' });
      return false;
    }
  }

  async function setStatus(status, okText) {
    setState({ busy: true, error: '', ok: '' });
    try {
      const j = await send(`/api/boss/offers/${offer.id}/status`, 'POST', { status });
      setOffer((o) => ({ ...o, status: j.offer.status, sentAt: j.offer.sentAt }));
      setState({ busy: false, error: '', ok: okText });
      return true;
    } catch (err) {
      setState({ busy: false, error: err.message, ok: '' });
      return false;
    }
  }

  const publicUrl = () => `${window.location.origin}/client/${offer.lead.portalToken}`;
  const message = () => {
    const first = offer.lead.name.split(' ')[0];
    const what = [offer.lead.type || 'evenimentul', offer.lead.date ? `din ${fmtDay(offer.lead.date)}` : ''].filter(Boolean).join(' ');
    return [
      `Bună, ${first}! Aici e oferta Sound Masters pentru ${what}:`,
      publicUrl(),
      `Total: ${fmtEur(totals.total)}.`,
      form.validUntil ? `Oferta e valabilă până la ${fmtDay(form.validUntil)}.` : '',
      'Dacă îți place, o accepți direct din pagină. Pentru întrebări, scrie-ne aici.',
    ]
      .filter(Boolean)
      .join('\n');
  };

  async function sendWhatsApp() {
    if (!items.length) return setState({ busy: false, error: 'Adaugă ceva în ofertă înainte să o trimiți.', ok: '' });
    const win = window.open('', '_blank'); // deschis acum, ca browserul să nu-l blocheze
    const ok = (await save()) && (offer.status === 'trimisa' || (await setStatus('trimisa', 'Oferta e trimisă. Cererea a trecut la „ofertă trimisă”.')));
    if (ok && win) win.location.href = waLink(offer.lead.phone, message());
    else win?.close();
  }

  async function copyLink() {
    if (!(await save())) return;
    try {
      await navigator.clipboard.writeText(message());
      setState({ busy: false, error: '', ok: 'Mesajul cu linkul e copiat. Îl poți lipi oriunde (SMS, email).' });
    } catch {
      setState({ busy: false, error: '', ok: publicUrl() });
    }
  }

  async function confirm(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!(await save())) return;
    setState({ busy: true, error: '', ok: '' });
    try {
      const j = await send(`/api/boss/offers/${offer.id}/confirm`, 'POST', data);
      router.push(`/boss/clienti/${offer.leadId}?tab=oferta`);
      router.refresh();
    } catch (err) {
      setState({ busy: false, error: err.message, ok: '' });
    }
  }

  if (locked) {
    return (
      <section className="adm-card">
        <p>
          <span className="adm-tag adm-tag--ok">Acceptată</span> Oferta a devenit contract și nu se mai schimbă.
        </p>
        <ul className="adm-list">
          {offer.items.map((it) => (
            <li key={it.id}>
              <span>
                {it.qty > 1 && `${it.qty} × `}
                {it.name}
              </span>
              <span>{fmtEur(it.qty * it.unitPrice)}</span>
            </li>
          ))}
          <li>
            <strong>Total</strong>
            <strong>{fmtEur(offer.total)}</strong>
          </li>
        </ul>
        {offer.contract && (
          <p className="adm-row">
            <Link className="btn btn--small" href={`/boss/clienti/${offer.leadId}?tab=oferta`}>
              Contractul {offer.contract.code}
            </Link>
          </p>
        )}
      </section>
    );
  }

  return (
    <div className="adm-stack">
      <section className="adm-card">
        <div className="adm-row adm-row--wrap adm-offer__status">
          <span className={`adm-tag ${offer.status === 'trimisa' ? 'adm-tag--ok' : offer.status === 'refuzata' ? 'adm-tag--off' : ''}`}>{STATUS[offer.status]}</span>
          {offer.sentAt && <span className="adm-muted adm-small">trimisă pe {fmtDay(offer.sentAt.slice(0, 10))}</span>}
        </div>

        <h2 className="adm-h2">Ce intră în ofertă</h2>
        {items.length === 0 && <p className="adm-muted">Alege pachete din listă sau adaugă o linie.</p>}
        <ul className="adm-lines">
          {items.map((it) => (
            <li key={it.key} className="adm-line">
              <span className="adm-tag">{CATEGORY_LABEL[it.category] || 'Altele'}</span>
              <label className="field adm-line__name">
                <span className="sr-only">Nume</span>
                <input value={it.name} maxLength={80} onChange={(e) => setItem(it.key, { name: e.target.value })} placeholder="Nume" />
              </label>
              <label className="field adm-line__desc">
                <span className="sr-only">Descriere</span>
                <input value={it.description} maxLength={300} onChange={(e) => setItem(it.key, { description: e.target.value })} placeholder="Descriere (opțional)" />
              </label>
              <label className="field adm-line__qty">
                <span>Buc.</span>
                <input type="number" min={1} max={999} value={it.qty} onChange={(e) => setItem(it.key, { qty: e.target.value })} />
              </label>
              <label className="field adm-line__price">
                <span>Preț (€)</span>
                <input type="number" min={0} step="0.01" inputMode="decimal" value={it.unitPrice} onChange={(e) => setItem(it.key, { unitPrice: e.target.value })} />
              </label>
              <strong className="adm-line__total">{fmtEur((Number(it.qty) || 0) * (toCents(it.unitPrice) || 0))}</strong>
              <button type="button" className="adm-link adm-line__del" onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))} aria-label={`Scoate ${it.name}`}>
                Scoate
              </button>
            </li>
          ))}
        </ul>

        <div className="adm-row adm-row--wrap">
          <label className="field adm-grow">
            <span>Adaugă din pachete</span>
            <select value="" onChange={(e) => addPackage(e.target.value)}>
              <option value="">Alege…</option>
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
          <button
            type="button"
            className="btn btn--small btn--ghost"
            onClick={() => setItems((xs) => [...xs, withKey({ packageId: null, category: 'altele', name: '', description: '', qty: 1, unitPrice: 0 })])}
          >
            + Linie liberă
          </button>
        </div>

        <div className="adm-grid adm-offer__money">
          <div className="adm-stack">
            <label className="field">
              <span>Reducere (€)</span>
              <input type="number" min={0} step="0.01" inputMode="decimal" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
            </label>
            <label className="field">
              <span>Avans la acceptare (€)</span>
              <input type="number" min={0} step="0.01" inputMode="decimal" value={form.advance} onChange={(e) => setForm({ ...form, advance: e.target.value })} />
            </label>
          </div>
          <dl className="adm-totals">
            <dt>Subtotal</dt>
            <dd>{fmtEur(totals.subtotal)}</dd>
            {totals.discount > 0 && (
              <>
                <dt>Reducere</dt>
                <dd>−{fmtEur(totals.discount)}</dd>
              </>
            )}
            <dt>Total</dt>
            <dd className="adm-totals__big">{fmtEur(totals.total)}</dd>
          </dl>
        </div>
        {unpriced > 0 && <p className="adm-error adm-small">{unpriced === 1 ? 'O linie nu are preț.' : `${unpriced} linii nu au preț.`}</p>}
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">Detalii</h2>
        <div className="adm-grid">
          <label className="field">
            <span>DJ</span>
            <select value={form.dj} onChange={(e) => setForm({ ...form, dj: e.target.value })}>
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
          <label className="field">
            <span>Onorariu DJ (€) · intern, clientul nu-l vede</span>
            <input type="number" min={0} step="0.01" inputMode="decimal" value={form.djFee} onChange={(e) => setForm({ ...form, djFee: e.target.value })} />
          </label>
          <label className="field">
            <span>Valabilă până la</span>
            <input type="date" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} />
          </label>
          <label className="field field--wide">
            <span>Mesaj pentru client (apare pe ofertă)</span>
            <textarea rows={3} maxLength={1000} value={form.clientNote} onChange={(e) => setForm({ ...form, clientNote: e.target.value })} placeholder="ex. Prețul include transportul și montajul în Timișoara." />
          </label>
        </div>
      </section>

      <section className="adm-card adm-offer__actions">
        <div className="adm-row adm-row--wrap">
          <button className="btn" type="button" onClick={() => save()} disabled={state.busy}>
            Salvează
          </button>
          <button className="btn btn--ghost" type="button" onClick={sendWhatsApp} disabled={state.busy}>
            Trimite pe WhatsApp
          </button>
          <button className="btn btn--small btn--ghost" type="button" onClick={copyLink} disabled={state.busy}>
            Copiază mesajul cu linkul
          </button>
          <a className="adm-link" href={`/client/${offer.lead.portalToken}?tab=oferta`} target="_blank" rel="noopener noreferrer">
            Cum o vede clientul
          </a>
        </div>
        {state.error && (
          <p className="adm-error" role="alert">
            {state.error}
          </p>
        )}
        {state.ok && <p className="adm-ok">{state.ok}</p>}

        <hr className="adm-sep" />

        {confirming ? (
          <form className="adm-grid" onSubmit={confirm}>
            <p className="field--wide">
              Clientul a acceptat la telefon? Contractul primește următorul număr, cu avansul din ofertă ({fmtEur(Math.min(toCents(form.advance) || 0, totals.total))}), iar oferta nu se mai poate modifica.
              Clientul își vede contractul și plățile pe pagina lui. Dacă acceptă singur de acolo, nu mai apeși nimic.
            </p>
            <label className="field">
              <span>Notițe la contract (interne)</span>
              <input name="notes" maxLength={1000} />
            </label>
            <div className="adm-row field--wide">
              <button className="btn" type="submit" disabled={state.busy}>
                Fă contractul
              </button>
              <button type="button" className="adm-link" onClick={() => setConfirming(false)}>
                Renunță
              </button>
            </div>
          </form>
        ) : (
          <div className="adm-row adm-row--wrap">
            <button className="btn btn--small" type="button" onClick={() => setConfirming(true)} disabled={state.busy || !items.length}>
              Clientul a acceptat la telefon → contract
            </button>
            {offer.status === 'refuzata' ? (
              <button type="button" className="adm-link" onClick={() => setStatus('ciorna', 'Oferta e din nou ciornă.')}>
                Redeschide oferta
              </button>
            ) : (
              <button type="button" className="adm-link" onClick={() => setStatus('refuzata', 'Oferta e marcată ca refuzată.')}>
                Clientul a refuzat
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
