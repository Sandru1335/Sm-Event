'use client';

import { useState } from 'react';
import Link from 'next/link';
import useRefresh from './useRefresh';
import { fmtEur } from '@/lib/money';
import { fmtDay, fmtDayShort, todayInRomania } from '@/lib/dates';
import { api } from '@/lib/api';

const STATUS = { in_asteptare: ['Nesemnat', 'neconfirmat'], semnat: ['Semnat', 'confirmat'], anulat: ['Anulat', 'anulat'] };

// Registrul, în ordinea numerelor. Semnarea și avansul se bifează pe fișa evenimentului; aici doar factura și „achitat integral”.
export default function ContractsTable({ contracts }) {
  return (
    <table className="adm-evtable adm-evtable--contracts">
      <thead>
        <tr>
          <th>Contract</th>
          <th>Eveniment</th>
          <th className="adm-hide-sm">Data</th>
          <th className="adm-num">Total</th>
          <th className="adm-hide-sm">Stare</th>
          <th>Încasat</th>
          <th>Factură</th>
        </tr>
      </thead>
      <tbody>
        {contracts.map((c) => (
          <Row key={c.id} c={c} />
        ))}
      </tbody>
    </table>
  );
}

function Row({ c }) {
  const refresh = useRefresh();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [number, setNumber] = useState(null); // null: câmpul facturii e închis
  const paid = c.balancePaid && (c.advancePaid || !c.advance);
  const [label, look] = STATUS[c.status];

  async function patch(body) {
    setBusy(true);
    setError('');
    const j = await api(`/api/boss/contracts/${c.id}`, 'PATCH', body);
    setBusy(false);
    if (j.error) return setError(j.error);
    setNumber(null);
    refresh();
  }

  return (
    <tr>
      <td className="adm-nowrap">
        <Link href={`/boss/contracte/${c.id}`}>{c.code}</Link>
      </td>
      <td className="adm-evtable__title">
        <Link href={`/boss/evenimente/${c.eventId}?tab=oferta`}>{c.eventTitle || c.clientName}</Link>
        <span className="adm-muted adm-small adm-block adm-show-sm">
          {fmtDay(c.eventDate)}, {label.toLowerCase()}
        </span>
        {error && <span className="adm-error adm-small adm-block">{error}</span>}
      </td>
      <td className="adm-hide-sm adm-nowrap">{fmtDay(c.eventDate)}</td>
      <td className="adm-num">{fmtEur(c.total)}</td>
      <td className="adm-hide-sm">
        <span className={`adm-st adm-st--${look}`}>{label}</span>
      </td>
      <td>
        {c.held && c.status !== 'anulat' ? (
          <label className="adm-check">
            <input type="checkbox" checked={paid} disabled={busy} onChange={(e) => patch({ advancePaid: e.target.checked, balancePaid: e.target.checked })} />
            Achitat integral
          </label>
        ) : paid ? (
          'tot'
        ) : c.advancePaid ? (
          'avansul'
        ) : (
          <span className="adm-muted">nimic</span>
        )}
      </td>
      <td>
        {number !== null ? (
          <form
            className="adm-inline"
            onSubmit={(e) => {
              e.preventDefault();
              patch({ invoiced: true, invoiceNo: number });
            }}
          >
            <label className="field">
              <span className="sr-only">Numărul facturii, dacă îl ai</span>
              <input value={number} maxLength={40} autoFocus placeholder="Nr. facturii" onChange={(e) => setNumber(e.target.value)} />
            </label>
            <button type="button" className="adm-link" onClick={() => setNumber(null)}>
              Renunță
            </button>
            <button type="submit" className="btn btn--small" disabled={busy}>
              Salvează
            </button>
          </form>
        ) : c.invoicedAt ? (
          <>
            {c.invoiceNo || 'emisă'}
            <span className="adm-muted adm-small adm-block">{fmtDayShort(todayInRomania(new Date(c.invoicedAt)))}</span>
            <button type="button" className="adm-link adm-small" disabled={busy} onClick={() => patch({ invoiced: false })}>
              Scoate factura
            </button>
          </>
        ) : c.status === 'anulat' ? null : (
          <button type="button" className="btn btn--small btn--ghost" onClick={() => setNumber('')}>
            Am emis factura
          </button>
        )}
      </td>
    </tr>
  );
}
