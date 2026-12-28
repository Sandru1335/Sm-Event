'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtEur, toEuro } from '@/lib/money';
import ExpenseForm from './ExpenseForm';
import DeleteExpense from './DeleteExpense';

// Banii evenimentului, doar pentru boss: venit, onorarii, cheltuieli, amortizare, profit.
export default function EventMoney({ eventId, money, members, categories, categoryLabel, today }) {
  const router = useRouter();
  const [pay, setPay] = useState(money.pay.map((p) => ({ ...p, amount: toEuro(p.amount) })));
  const [revenue, setRevenue] = useState(toEuro(money.revenueManual));
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const t = money.totals;

  async function put(body, msg) {
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch(`/api/boss/events/${eventId}/money`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setPay(j.money.pay.map((p) => ({ ...p, amount: toEuro(p.amount) })));
    setState({ busy: false, error: '', ok: msg });
    router.refresh();
  }

  const row = (i, patch) => setPay((list) => list.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const savePay = (list = pay) => put({ pay: list }, 'Onorariile sunt salvate.');

  return (
    <section className="adm-card adm-section adm-money no-print">
      <h2 className="adm-h2">Bani</h2>

      <dl className="adm-facts adm-money__totals">
        <div>
          <dt>Venit</dt>
          <dd>{fmtEur(t.revenue)}</dd>
        </div>
        <div>
          <dt>Onorarii</dt>
          <dd>− {fmtEur(t.pay)}</dd>
        </div>
        <div>
          <dt>Cheltuieli</dt>
          <dd>− {fmtEur(t.expenses)}</dd>
        </div>
        <div>
          <dt>Amortizare{money.final ? '' : ' (estimat)'}</dt>
          <dd>− {fmtEur(t.depreciation)}</dd>
        </div>
        <div className="adm-money__profit">
          <dt>Profit</dt>
          <dd className={t.profit < 0 ? 'adm-error' : ''}>{fmtEur(t.profit)}</dd>
        </div>
      </dl>

      {!money.hasContract && (
        <form
          className="adm-row adm-section"
          onSubmit={(e) => {
            e.preventDefault();
            put({ revenue }, 'Venitul e salvat.');
          }}
        >
          <label className="field">
            <span>Venit (€), fără contract</span>
            <input value={revenue} onChange={(e) => setRevenue(e.target.value)} inputMode="decimal" />
          </label>
          <button className="btn btn--small btn--ghost" type="submit" disabled={state.busy}>
            Salvează venitul
          </button>
        </form>
      )}

      <h3 className="adm-doc__h adm-section">Onorarii</h3>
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
                      {members.filter((m) => !m.removed).map((m) => (
                        <option key={m.slug} value={m.slug}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    {!p.member && <input value={p.note} onChange={(e) => row(i, { note: e.target.value })} placeholder="pentru cine" maxLength={120} aria-label="Pentru cine" />}
                  </td>
                  <td>
                    <input className="adm-gear__qty adm-pay__amount" value={p.amount} onChange={(e) => row(i, { amount: e.target.value })} inputMode="decimal" aria-label="Suma" />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={p.paid}
                      aria-label={`Plătit ${names[p.member] || p.note}`}
                      onChange={(e) => {
                        const next = pay.map((x, k) => (k === i ? { ...x, paid: e.target.checked } : x));
                        setPay(next);
                        savePay(next);
                      }}
                    />
                  </td>
                  <td>
                    <button type="button" className="adm-link adm-small" onClick={() => setPay(pay.filter((_, k) => k !== i))}>
                      scoate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="adm-row adm-row--wrap">
        <button type="button" className="btn btn--small btn--ghost" onClick={() => setPay([...pay, { member: '', amount: '', paid: false, note: '' }])}>
          + Onorariu
        </button>
        <button type="button" className="btn btn--small" disabled={state.busy} onClick={() => savePay()}>
          Salvează onorariile
        </button>
      </div>

      <h3 className="adm-doc__h adm-section">Cheltuieli la eveniment</h3>
      {money.expenses.length > 0 && (
        <ul className="adm-list">
          {money.expenses.map((x) => (
            <li key={x.id}>
              <strong>{fmtEur(x.amount)}</strong>
              <span className="adm-muted">
                {categoryLabel[x.category]}
                {x.description && `, ${x.description}`} <DeleteExpense id={x.id} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <ExpenseForm categories={categories} today={today} eventId={eventId} />

      <h3 className="adm-doc__h adm-section">Amortizare{money.final ? '' : ', estimată'}</h3>
      {money.depreciation.length === 0 ? (
        <p className="adm-muted adm-small">Nimic. Ori nu e echipament la încărcare, ori echipamentul nu are preț de achiziție.</p>
      ) : (
        <ul className="adm-list">
          {money.depreciation.map((d) => (
            <li key={d.equipmentId}>
              <strong>{fmtEur(d.amount)}</strong>
              <span className="adm-muted">{d.name}</span>
            </li>
          ))}
        </ul>
      )}
      {!money.final && money.status !== 'anulat' && (
        <p className="adm-muted adm-small">Se scade definitiv când evenimentul trece la „terminat” (singur, a doua zi după un eveniment confirmat).</p>
      )}

      {state.error && <p className="adm-error adm-small">{state.error}</p>}
      {state.ok && <p className="adm-ok adm-small">{state.ok}</p>}
    </section>
  );
}
