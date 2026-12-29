'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtEur, toEuro } from '@/lib/money';
import Icon from '@/components/Icon';
import FormFoot from './FormFoot';
import ExpenseForm from './ExpenseForm';
import DeleteExpense from './DeleteExpense';

const minus = (v) => (v ? `− ${fmtEur(v)}` : fmtEur(0));

// Banii evenimentului, doar pentru boss: venit, onorarii, cheltuieli, amortizare, profit.
export default function EventMoney({ eventId, money, members, categories, categoryLabel, today }) {
  const router = useRouter();
  const [pay, setPay] = useState(money.pay.map((p) => ({ ...p, amount: toEuro(p.amount) })));
  const [revenue, setRevenue] = useState(toEuro(money.revenueManual));
  const [adding, setAdding] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState({ where: '', busy: false, error: '', ok: '' });
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const t = money.totals;

  async function put(where, body) {
    setState({ where, busy: true, error: '', ok: '' });
    const res = await fetch(`/api/boss/events/${eventId}/money`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return void setState({ where, busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setPay(j.money.pay.map((p) => ({ ...p, amount: toEuro(p.amount) })));
    setState({ where, busy: false, error: '', ok: 'Salvat.' });
    router.refresh();
    return true;
  }

  const row = (i, patch) => (setPay((list) => list.map((p, k) => (k === i ? { ...p, ...patch } : p))), setDirty(true));

  return (
    <div className="adm-stack">
      <dl className="adm-card adm-money__totals">
        <div>
          <dt>Venit</dt>
          <dd>{fmtEur(t.revenue)}</dd>
        </div>
        <div>
          <dt>Onorarii</dt>
          <dd>{minus(t.pay)}</dd>
        </div>
        <div>
          <dt>Cheltuieli</dt>
          <dd>{minus(t.expenses)}</dd>
        </div>
        <div title={money.depreciation.map((d) => `${d.name}: ${fmtEur(d.amount)}`).join('\n') || undefined}>
          <dt>Amortizare{money.final ? '' : ' (estimat)'}</dt>
          <dd>{minus(t.depreciation)}</dd>
        </div>
        <div className="adm-money__profit">
          <dt>Profit</dt>
          <dd className={t.profit < 0 ? 'adm-error' : ''}>{fmtEur(t.profit)}</dd>
        </div>
      </dl>

      <div className="adm-split">
        <section className="adm-card">
          <h2 className="adm-h2">Onorarii</h2>
          {pay.length === 0 && <p className="adm-muted">Niciun onorariu încă.</p>}
          {pay.length > 0 && (
            <div className="adm-scroll">
              <table className="adm-gear adm-pay">
                <thead>
                  <tr>
                    <th>Cine</th>
                    <th>Suma (€)</th>
                    <th>Plătit</th>
                    <th aria-label="Scoate" />
                  </tr>
                </thead>
                <tbody>
                  {pay.map((p, i) => (
                    <tr key={p.id || `n${i}`}>
                      <td>
                        <select value={p.member} onChange={(e) => row(i, { member: e.target.value })} aria-label="Cine">
                          <option value="">Altcineva</option>
                          {members
                            .filter((m) => !m.removed || m.slug === p.member)
                            .map((m) => (
                              <option key={m.slug} value={m.slug}>
                                {m.name}
                              </option>
                            ))}
                        </select>
                        {!p.member && <input value={p.note} onChange={(e) => row(i, { note: e.target.value })} placeholder="pentru cine" maxLength={120} aria-label="Pentru cine" />}
                      </td>
                      <td>
                        <input className="adm-pay__amount" value={p.amount} onChange={(e) => row(i, { amount: e.target.value })} inputMode="decimal" aria-label="Suma" />
                      </td>
                      <td>
                        <input type="checkbox" checked={p.paid} aria-label={`Plătit ${names[p.member] || p.note}`} onChange={(e) => row(i, { paid: e.target.checked })} />
                      </td>
                      <td>
                        <button type="button" className="adm-x" aria-label="Scoate" title="Scoate" onClick={() => (setPay(pay.filter((_, k) => k !== i)), setDirty(true))}>
                          <Icon name="x" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <FormFoot
            state={state.where === 'pay' ? state : {}}
            left={
              <button type="button" className="btn btn--small btn--ghost" onClick={() => (setPay([...pay, { member: '', amount: '', paid: false, note: '' }]), setDirty(true))}>
                + Onorariu
              </button>
            }
          >
            <button type="button" className="btn btn--small" disabled={state.busy || !dirty} onClick={() => put('pay', { pay }).then((ok) => ok && setDirty(false))}>
              Salvează
            </button>
          </FormFoot>
        </section>

        <div className="adm-stack">
          {!money.hasContract && (
            <form
              className="adm-card"
              onSubmit={(e) => {
                e.preventDefault();
                put('revenue', { revenue });
              }}
            >
              <h2 className="adm-h2">Venit</h2>
              <label className="field">
                <span>Suma (€), fiindcă evenimentul nu are contract</span>
                <input value={revenue} onChange={(e) => setRevenue(e.target.value)} inputMode="decimal" />
              </label>
              <FormFoot state={state.where === 'revenue' ? state : {}}>
                <button className="btn btn--small" type="submit" disabled={state.busy}>
                  Salvează
                </button>
              </FormFoot>
            </form>
          )}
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
              <ul className="adm-list">
                {money.expenses.map((x) => (
                  <li key={x.id}>
                    <span>
                      {categoryLabel[x.category]}
                      {x.description && <span className="adm-muted">, {x.description}</span>}
                    </span>
                    <span className="adm-nowrap">
                      {fmtEur(x.amount)} <DeleteExpense id={x.id} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              !adding && <p className="adm-muted">Nicio cheltuială încă.</p>
            )}
            {adding && <ExpenseForm categories={categories} today={today} eventId={eventId} onCancel={() => setAdding(false)} />}
          </section>
          <p className="adm-muted adm-small">
            {money.depreciation.length === 0
              ? 'Amortizarea e zero: nu e echipament la încărcare sau echipamentul nu are preț de achiziție.'
              : money.final || money.status === 'anulat'
                ? `Amortizarea vine din ${money.depreciation.length} echipamente.`
                : 'Amortizarea se scade definitiv când evenimentul se termină.'}
          </p>
        </div>
      </div>
    </div>
  );
}
