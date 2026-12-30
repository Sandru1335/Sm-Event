'use client';

import { useState } from 'react';
import { fmtEur } from '@/lib/money';
import OfferEditor from './OfferEditor';

// Oferta din care s-a făcut contractul. Boss-ul o mai poate schimba cât timp nu e nimic semnat sau plătit.
export default function AcceptedOffer({ offer, total, open, boss, client, packages, children }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <OfferEditor offer={offer} client={client} packages={packages} accepted onClose={() => setEditing(false)} />;

  return (
    <div className="adm-split">
      <section className="adm-card">
        <h2 className="adm-h2">Oferta acceptată</h2>
        <ul className="adm-list">
          {offer.items.map((it) => (
            <li key={it.id}>
              <span>
                {it.qty > 1 && `${it.qty} × `}
                {it.name}
                {it.description && <span className="adm-muted adm-small adm-block">{it.description}</span>}
              </span>
              <span>{fmtEur(it.qty * it.unitPrice)}</span>
            </li>
          ))}
          {offer.discount > 0 && (
            <li>
              <span>Reducere</span>
              <span>{fmtEur(-offer.discount)}</span>
            </li>
          )}
          <li>
            <strong>Total</strong>
            <strong>{fmtEur(total)}</strong>
          </li>
        </ul>
        {boss && <div className="adm-foot">
          <div className="adm-foot__l">{!open && <span className="adm-muted adm-small">Ca s-o schimbi, debifează întâi „Semnat” și „Avans încasat”.</span>}</div>
          {open && (
            <div className="adm-foot__r">
              <button type="button" className="btn btn--small btn--ghost" onClick={() => setEditing(true)}>
                Schimbă oferta
              </button>
            </div>
          )}
        </div>}
      </section>
      {children}
    </div>
  );
}
