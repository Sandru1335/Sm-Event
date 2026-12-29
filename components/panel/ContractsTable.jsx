import Link from 'next/link';
import { fmtEur } from '@/lib/money';
import { fmtDay } from '@/lib/dates';

const STATUS = { in_asteptare: 'În așteptare', semnat: 'Semnat', anulat: 'Anulat' };

// Registrul contractelor pe un an, de citit. Avansul și starea se schimbă pe fișa evenimentului.
export default function ContractsTable({ contracts, names }) {
  if (!contracts.length) return <p className="adm-muted">Niciun contract în anul ăsta.</p>;
  return (
    <div className="adm-scroll">
      <table className="adm-table adm-table--contracts">
        <thead>
          <tr>
            <th>Contract</th>
            <th>Client</th>
            <th>Eveniment</th>
            <th>DJ</th>
            <th>Total</th>
            <th>Avans</th>
            <th>Stare</th>
          </tr>
        </thead>
        <tbody>
          {contracts.map((c) => (
            <tr key={c.id} className={c.status === 'anulat' ? 'is-off' : ''}>
              <td>
                <Link href={`/boss/evenimente/${c.eventId}?tab=oferta`}>
                  <strong>{c.code}</strong>
                </Link>
              </td>
              <td>{c.clientName}</td>
              <td>{fmtDay(c.eventDate)}</td>
              <td>{c.dj ? names[c.dj] || c.dj : '-'}</td>
              <td>{fmtEur(c.total)}</td>
              <td>{c.advance > 0 ? `${fmtEur(c.advance)} ${c.advancePaid ? 'încasat' : 'de încasat'}` : 'fără'}</td>
              <td>{STATUS[c.status]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
