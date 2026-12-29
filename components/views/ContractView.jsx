import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getContract } from '@/lib/sales';
import { getMembers } from '@/lib/store';
import { fmtDay } from '@/lib/dates';
import { fmtEur, CATEGORY_LABEL } from '@/lib/money';
import { contact } from '@/lib/content';
import PanelBar from '@/components/panel/PanelBar';
import PageHead from '@/components/panel/PageHead';
import PrintButton from '@/components/PrintButton';

const STATUS = { in_asteptare: 'În așteptare', semnat: 'Semnat', anulat: 'Anulat' };

// Rezumatul contractului, de printat sau salvat ca PDF. Starea și avansul se schimbă pe fișa evenimentului. Textul juridic rămâne al vostru.
export default async function ContractView({ zone, params }) {
  const { id } = await params;
  const session = await requirePanel(zone);
  if (!/^\d+$/.test(id)) notFound();
  const c = await getContract(id);
  if (!c) notFound();
  const dj = c.dj ? (await getMembers({ withRemoved: true })).find((m) => m.slug === c.dj) : null;
  const l = c.lead;
  const o = c.offer;

  return (
    <>
      <div className="no-print">
        <PanelBar session={session} zone={zone} />
      </div>
      <main className="adm-main">
        <div className="no-print">
          <PageHead back={{ href: `${baseOf(zone)}/evenimente/${c.eventId}?tab=oferta`, label: 'eveniment' }} title={`Contract ${c.code}`}>
            <PrintButton className="btn btn--small" />
          </PageHead>
        </div>

        <article className="adm-card adm-doc">
          <header className="adm-doc__head">
            <div>
              <p className="adm-brand">
                Sound Masters <span>Events</span>
              </p>
              <p className="adm-muted adm-small">
                {contact.city} · {contact.phone} · {contact.email}
              </p>
            </div>
            <div className="adm-doc__code">
              <strong>{c.code}</strong>
              <span className="adm-muted adm-small">din {new Date(c.createdAt).toLocaleDateString('ro-RO')}</span>
              <span className="adm-tag">{STATUS[c.status]}</span>
            </div>
          </header>

          <div className="adm-doc__cols">
            <section>
              <h2 className="adm-doc__h">Client</h2>
              <p>
                <strong>{l.name}</strong>
                <br />
                {l.phone}
                {l.email && (
                  <>
                    <br />
                    {l.email}
                  </>
                )}
              </p>
            </section>
            <section>
              <h2 className="adm-doc__h">Eveniment</h2>
              <p>
                <strong>{fmtDay(c.eventDate)}</strong>
                {l.type && (
                  <>
                    <br />
                    {l.type}
                  </>
                )}
                {l.location && (
                  <>
                    <br />
                    {l.location}
                  </>
                )}
                {l.guests && (
                  <>
                    <br />
                    {l.guests} invitați
                  </>
                )}
                {dj && (
                  <>
                    <br />
                    DJ: {dj.name}
                  </>
                )}
              </p>
            </section>
          </div>

          <table className="adm-table adm-doc__items">
            <thead>
              <tr>
                <th>Servicii</th>
                <th>Buc.</th>
                <th>Preț</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((it) => (
                <tr key={it.id}>
                  <td>
                    <span className="adm-muted adm-small">{CATEGORY_LABEL[it.category]}</span>
                    <br />
                    {it.name}
                    {it.description && <span className="adm-muted adm-small"> · {it.description}</span>}
                  </td>
                  <td>{it.qty}</td>
                  <td>{fmtEur(it.unitPrice)}</td>
                  <td>{fmtEur(it.qty * it.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="adm-totals adm-doc__totals">
            {o.discount > 0 && (
              <>
                <dt>Subtotal</dt>
                <dd>{fmtEur(o.subtotal)}</dd>
                <dt>Reducere</dt>
                <dd>−{fmtEur(o.discount)}</dd>
              </>
            )}
            <dt>Total</dt>
            <dd className="adm-totals__big">{fmtEur(c.total)}</dd>
            <dt>Avans</dt>
            <dd>
              {fmtEur(c.advance)} {c.advance > 0 && (c.advancePaid ? '(încasat)' : '(de achitat)')}
            </dd>
            <dt>Rest de plată</dt>
            <dd>
              {fmtEur(c.total - c.advance)} {c.balancePaid && '(încasat)'}
            </dd>
          </dl>
          {c.signedAt && (
            <p className="adm-muted adm-small">
              Acceptat online de {c.signedName} pe {new Date(c.signedAt).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest', dateStyle: 'long', timeStyle: 'short' })}.
            </p>
          )}

          {o.clientNote && <p className="adm-doc__note">{o.clientNote}</p>}

          <div className="adm-doc__sign">
            <div>
              Prestator
              <span />
            </div>
            <div>
              Client
              <span />
            </div>
          </div>
        </article>
      </main>
    </>
  );
}
