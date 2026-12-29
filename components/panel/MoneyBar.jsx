import { fmtEur } from '@/lib/money';

const minus = (v) => fmtEur(-v || 0);

// Socoteala, la fel pe eveniment și pe an: venit, minus ce s-a dus, egal profit.
export default function MoneyBar({ totals: t, note }) {
  const cells = [
    ['Venit', fmtEur(t.revenue)],
    ['Onorarii', minus(t.pay)],
    ['Cheltuieli', minus(t.expenses)],
    ['Amortizare', minus(t.depreciation)],
    ['Profit', fmtEur(t.profit), t.profit < 0 ? 'adm-error' : 'adm-ok'],
  ];
  return (
    <section className="adm-card adm-moneybar">
      <dl>
        {cells.map(([label, value, tone]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={tone}>{value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="adm-muted adm-small">{note}</p>}
    </section>
  );
}
