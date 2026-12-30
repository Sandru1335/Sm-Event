import { fmtEur } from '@/lib/money';

// Bare orizontale: numele, bara, suma și, dacă e cazul, ponderea din total. Fiecare rând are cifra scrisă, deci nu mai trebuie axă.
export default function BarList({ rows, label, share = false }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <table className="adm-barlist">
      <caption className="sr-only">{label}</caption>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">{r.label}</th>
            <td className="adm-barlist__plot" aria-hidden="true">
              {r.amount > 0 && <span style={{ width: `${(r.amount / max) * 100}%` }} />}
            </td>
            <td className="adm-num">{fmtEur(r.amount)}</td>
            {share && <td className="adm-num adm-muted">{r.share > 0 && r.share < 0.01 ? 'sub 1%' : `${Math.round(r.share * 100)}%`}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
