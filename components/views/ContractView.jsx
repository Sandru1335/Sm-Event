import { Fragment } from 'react';
import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getContract } from '@/lib/sales';
import { getMembers } from '@/lib/store';
import { fmtDay, plural, todayInRomania } from '@/lib/dates';
import { fmtEur, CATEGORY_LABEL } from '@/lib/money';
import { getCompany, getPortalSettings } from '@/lib/portal';
import { paymentPlan } from '@/lib/payments';
import PageHead from '@/components/panel/PageHead';
import PrintButton from '@/components/PrintButton';

const STATUS = { in_asteptare: 'În așteptare', semnat: 'Semnat', anulat: 'Anulat' };

// Contractul de printat sau salvat ca PDF: serviciile, sumele și textul din Setări, cum era la confirmare.
// Semnat și Avans se bifează pe fișa evenimentului.
export default async function ContractView({ zone, params }) {
  const { id } = await params;
  await requirePanel(zone);
  if (!/^\d+$/.test(id)) notFound();
  const c = await getContract(id);
  if (!c) notFound();
  const dj = c.dj ? (await getMembers({ withRemoved: true })).find((m) => m.slug === c.dj) : null;
  const [settings, company] = await Promise.all([getPortalSettings(), getCompany()]);
  const terms = c.terms ?? settings.terms;
  const payments = paymentPlan(c, c.eventDate, settings);
  const l = c.lead;
  const o = c.offer;

  return (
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
              {[company.legalName, company.cui && `CUI ${company.cui}`, company.address || company.city, company.phone, company.email].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="adm-doc__code">
            <strong>{c.code}</strong>
            <span className="adm-muted adm-small">din {fmtDay(todayInRomania(new Date(c.createdAt)))}</span>
            <span className="adm-tag">{STATUS[c.status]}</span>
          </div>
        </header>

        <div className="adm-doc__cols">
          <section>
            <h2 className="adm-doc__h">Client</h2>
            <p>
              <strong>{l.name}</strong>
              {[l.phone, l.email].filter(Boolean).map((x) => (
                <span key={x} className="adm-block">
                  {x}
                </span>
              ))}
            </p>
          </section>
          <section>
            <h2 className="adm-doc__h">Eveniment</h2>
            <p>
              <strong>{fmtDay(c.eventDate)}</strong>
              {[l.type, l.location, l.guests && plural(l.guests, 'invitat', 'invitați'), dj && `DJ: ${dj.name}`].filter(Boolean).map((x) => (
                <span key={x} className="adm-block">
                  {x}
                </span>
              ))}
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
              <dd>{fmtEur(-o.discount)}</dd>
            </>
          )}
          <dt>Total</dt>
          <dd className="adm-totals__big">{fmtEur(c.total)}</dd>
          {payments.map((x) => (
            <Fragment key={x.key}>
              <dt>
                {x.label}
                {!x.paid && x.due && `, până la ${fmtDay(x.due)}`}
              </dt>
              <dd>
                {fmtEur(x.amount)}
                {x.paid && ' (încasat)'}
              </dd>
            </Fragment>
          ))}
        </dl>
        {c.signedAt && (
          <p className="adm-muted adm-small">
            Acceptat online de {c.signedName} pe {new Date(c.signedAt).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest', dateStyle: 'long', timeStyle: 'short' })}.
          </p>
        )}

        {o.clientNote && <p className="adm-doc__note">{o.clientNote}</p>}

        {terms && (
          <section>
            <h2 className="adm-doc__h">Termenii contractului</h2>
            <p className="adm-doc__note adm-small">{terms}</p>
          </section>
        )}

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
  );
}
