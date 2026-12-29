import Link from 'next/link';
import { fmtEur } from '@/lib/money';
import { fmtDay } from '@/lib/dates';

const STATUS = { in_asteptare: 'nesemnat', semnat: 'semnat', anulat: 'anulat' };

// Registrul contractelor pe un an, în ordinea numerelor, de citit (pentru contabil). Se schimbă pe fișa evenimentului.
export default function ContractsTable({ contracts, names }) {
  return (
    <table className="adm-table adm-table--contracts">
      <thead>
        <tr>
          <th>Contract</th>
          <th>Client</th>
          <th className="adm-hide-sm">Eveniment</th>
          <th className="adm-hide-md">DJ</th>
          <th className="adm-num">Total</th>
          <th className="adm-hide-sm">Încasat</th>
          <th className="adm-hide-sm">Stare</th>
        </tr>
      </thead>
      <tbody>
        {contracts.map((c) => (
          <tr key={c.id} className={c.status === 'anulat' ? 'is-off' : ''}>
            <td className="adm-nowrap">
              <Link href={`/boss/evenimente/${c.eventId}?tab=oferta`}>{c.code}</Link>
            </td>
            <td>{c.clientName}</td>
            <td className="adm-hide-sm">{fmtDay(c.eventDate)}</td>
            <td className="adm-hide-md">{c.dj ? names[c.dj] || c.dj : ''}</td>
            <td className="adm-num">{fmtEur(c.total)}</td>
            <td className="adm-hide-sm">{c.balancePaid ? 'tot' : c.advancePaid ? 'avansul' : 'nimic'}</td>
            <td className="adm-hide-sm">{STATUS[c.status]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
