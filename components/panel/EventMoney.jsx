'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtEur, toEuro } from '@/lib/money';
import { plural } from '@/lib/dates';
import Icon from '@/components/Icon';
import FormFoot from './FormFoot';
import ExpenseForm from './ExpenseForm';
import DeleteExpense from './DeleteExpense';
import MoneyBar from './MoneyBar';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

const rows = (pay) => pay.map((p, i) => ({ ...p, key: p.id || `n${i}`, amount: toEuro(p.amount) }));

// Banii evenimentului, doar pentru boss: venit, onorarii, cheltuieli, amortizare, profit.
export default function EventMoney({ eventId, crew, money, members, categories, categoryLabel, today }) {
  const [adding, setAdding] = useState(false);
  const dep = money.depreciation.length;
  const note = dep
    ? money.final || money.status === 'anulat'
      ? `Amortizarea vine din ${plural(dep, 'echipament', 'echipamente')}.`
      : 'Amortizarea e o estimare. Se scade definitiv când evenimentul se termină.'
    : 'Amortizarea e zero: nu e echipament la încărcare sau n-are preț de achiziție în Setări.';

  return (
    <div className="adm-stack">
      <MoneyBar totals={money.totals} note={note} />
      <div className="adm-split">
        <Fees eventId={eventId} crew={crew} pay={money.pay} members={members} />
        <div className="adm-stack">
          {!money.hasContract && <Revenue eventId={eventId} value={money.revenueManual} />}
          <section className="adm-card">
            <div className="adm-offer__top">
              <h2 className="adm-h2">Cheltuieli</h2>
              {!adding && (
                <button type="button" className="btn btn--small btn--ghost" onClick={() => setAdding(true)}>
                  + Cheltuială
                </button>
              )}
            </div>
            {money.expenses.length > 0 ? (
              <ul className="adm-list adm-list--x">
                {money.expenses.map((x) => (
                  <li key={x.id}>
                    <span>
                      {categoryLabel[x.category]}
                      {x.description && <span className="adm-muted">, {x.description}</span>}
                    </span>
                    <span className="adm-nowrap">
                      {fmtEur(x.amount)}
                      <DeleteExpense id={x.id} what={`${x.description || categoryLabel[x.category]}, ${fmtEur(x.amount)}`} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              !adding && <p className="adm-muted">Nicio cheltuială încă.</p>
            )}
            {adding && <ExpenseForm categories={categories} today={today} eventId={eventId} onCancel={() => setAdding(false)} />}
          </section>
        </div>
      </div>
    </div>
  );
}

// Cât primește fiecare om de la evenimentul ăsta și dacă a fost plătit.
function Fees({ eventId, crew, pay: initial, members }) {
  const router = useRouter();
  const [pay, setPay] = useState(() => rows(initial));
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  useUnsaved(dirty);
  const set = (next) => (setPay(next), setDirty(true), clear());
  const row = (key, patch) => set(pay.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  // Rândul nou e pentru următorul om: întâi cei care merg la eveniment, apoi restul echipei.
  const add = () => {
    const team = members.filter((m) => !m.removed).map((m) => m.slug);
    const member = [...crew, ...team].find((s) => team.includes(s) && !pay.some((p) => p.member === s)) || '';
    set([...pay, { key: `n${Date.now()}`, member, amount: '', paid: false, note: '' }]);
  };

  async function onSubmit(e) {
    e.preventDefault();
    const j = await save(`/api/boss/events/${eventId}/money`, 'PUT', { pay: pay.map(({ key, ...p }) => p) });
    if (!j) return;
    setPay(rows(j.money.pay));
    setDirty(false);
    router.refresh();
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">Onorarii</h2>
      {pay.length === 0 && <p className="adm-muted">Niciun onorariu încă.</p>}
      {pay.length > 0 && (
        <div className="adm-fees">
          <div className="adm-fee adm-fee--head" aria-hidden="true">
            <span>Cine</span>
            <span>Suma (€)</span>
            <span>Plătit</span>
          </div>
          {pay.map((p) => {
            const who = members.find((m) => m.slug === p.member)?.name || p.note || 'rând nou';
            return (
              <div className="adm-fee field" key={p.key} role="group" aria-label={who}>
                <select value={p.member} onChange={(e) => row(p.key, { member: e.target.value })} aria-label="Cine">
                  {members
                    .filter((m) => !m.removed || m.slug === p.member)
                    .map((m) => (
                      <option key={m.slug} value={m.slug}>
                        {m.name}
                      </option>
                    ))}
                  <option value="">Altcineva</option>
                </select>
                <input value={p.amount} onChange={(e) => row(p.key, { amount: e.target.value })} inputMode="decimal" aria-label="Suma" />
                <label className="adm-hit">
                  <input type="checkbox" checked={p.paid} aria-label={`Plătit: ${who}`} onChange={(e) => row(p.key, { paid: e.target.checked })} />
                </label>
                <button type="button" className="adm-x" aria-label={`Scoate: ${who}`} title="Scoate" onClick={() => set(pay.filter((x) => x.key !== p.key))}>
                  <Icon name="x" />
                </button>
                {!p.member && <input className="adm-fee__who" value={p.note} onChange={(e) => row(p.key, { note: e.target.value })} placeholder="pentru cine" maxLength={120} aria-label="Pentru cine" />}
              </div>
            );
          })}
        </div>
      )}
      <FormFoot
        state={state}
        left={
          <button type="button" className="btn btn--small btn--ghost" onClick={add}>
            + Onorariu
          </button>
        }
      />
    </form>
  );
}

// Venitul scris de mână, doar la evenimentele fără contract.
function Revenue({ eventId, value }) {
  const router = useRouter();
  const [revenue, setRevenue] = useState(toEuro(value));
  const { state, save, clear } = useSave();
  useUnsaved(revenue !== toEuro(value));

  async function onSubmit(e) {
    e.preventDefault();
    if (await save(`/api/boss/events/${eventId}/money`, 'PUT', { revenue })) router.refresh();
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">Venit</h2>
      <label className="field">
        <span>Suma (€), fiindcă evenimentul nu are contract</span>
        <input value={revenue} onChange={(e) => (setRevenue(e.target.value), clear())} inputMode="decimal" />
      </label>
      <FormFoot state={state} />
    </form>
  );
}
