// Pagina clientului: un singur link, primit pe WhatsApp. Nu apare în motoarele de căutare.
// Oferta, contractul, plățile, planificarea serii și echipa, fiecare pe fila ei.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPortal, portalTabs } from '@/lib/portal';
import { currentSession } from '@/lib/session';
import { isBoss } from '@/lib/auth';
import { fmtDay, todayInRomania } from '@/lib/dates';
import { fmtEur, CATEGORIES } from '@/lib/money';
import { contact, company, crew } from '@/lib/content';
import { waLink } from '@/lib/whatsapp';
import PrintButton from '@/components/PrintButton';
import PlanningForm from '@/components/PlanningForm';
import { getPlanSettings } from '@/lib/planning';
import { planFromTemplate, isEmptyPlan, planLocked } from '@/lib/plan';
import AcceptOffer from '@/components/AcceptOffer';
import CopyText from '@/components/CopyText';
import '../client.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pagina ta | Sound Masters', robots: { index: false, follow: false } };

const fmtSigned = (iso) =>
  new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' }).format(new Date(iso));

// Fila deschisă când clientul intră fără să aleagă: pasul la care a rămas.
function nextTab(p, tabs) {
  const has = (k) => tabs.some(([t]) => t === k);
  const signed = p.contract && (p.contract.signedAt || p.contract.status === 'semnat');
  if (has('contract') && p.offer?.status === 'acceptata' && !signed) return 'contract';
  if (has('plati') && p.payments.some((x) => x.key === 'avans' && !x.paid)) return 'plati';
  if (has('planificare') && p.event.open && !p.event.qSavedAt) return 'planificare';
  if (has('oferta') && !p.contract) return 'oferta';
  return has('planificare') ? 'planificare' : tabs[0]?.[0] || '';
}

export default async function ClientPortal({ params, searchParams }) {
  const { token } = await params;
  const today = todayInRomania();
  const boss = isBoss(await currentSession());
  const p = await getPortal(token, { preview: boss, today });
  if (!p) notFound();
  const sp = (await searchParams) || {};
  const tabs = portalTabs(p);
  const tab = tabs.some(([k]) => k === sp.tab) ? sp.tab : nextTab(p, tabs);

  const first = p.lead.name.split(' ')[0];
  const o = p.offer;
  const k = p.contract;
  const signed = Boolean(k && (k.signedAt || k.status === 'semnat'));
  const canAccept = Boolean(o && !o.expired && (k ? k.status !== 'anulat' && !signed : o.status === 'trimisa'));
  const showAccept = canAccept || o?.status === 'ciorna';
  const phoneOk = !contact.phone.includes('X');
  const href = (t) => `/client/${token}?tab=${t}`;
  const todo = { contract: canAccept, plati: p.payments.some((x) => !x.paid && x.key === 'avans'), planificare: Boolean(p.event?.open && !p.event.qSavedAt) };
  const planSettings = tab === 'planificare' && p.event ? await getPlanSettings() : null;
  const plan = planSettings ? (isEmptyPlan(p.event.plan) ? planFromTemplate(planSettings.templates, p.event.type || p.lead.type) : p.event.plan) : null;
  const locked = planSettings ? planLocked(p.event.date, today, planSettings.lockDays) : false;
  const lockDay = planSettings && p.event.date ? fmtDay(new Date(Date.parse(p.event.date) - planSettings.lockDays * 864e5).toISOString().slice(0, 10)) : '';
  const groups = o ? CATEGORIES.map(([cat, label]) => [label, o.items.filter((it) => it.category === cat)]).filter(([, list]) => list.length) : [];

  return (
    <main className="offer portal">
      {o?.status === 'ciorna' && <p className="offer__draft no-print">Previzualizare: clientul nu vede oferta până nu o trimiți.</p>}

      <header className="offer__head">
        <p className="offer__brand">
          Sound <span>Masters</span>
        </p>
        <p className="offer__muted">{contact.city}</p>
      </header>

      <h1 className="offer__title">Bună, {first}</h1>
      <p className="offer__event">
        {[p.lead.type, p.lead.date ? fmtDay(p.lead.date) : '', p.lead.location, p.lead.guests ? `${p.lead.guests} invitați` : ''].filter(Boolean).join(' · ')}
      </p>

      {tabs.length === 0 ? (
        <p className="portal__intro">Pregătim oferta după întâlnirea noastră. Când e gata, o găsești aici, pe aceeași pagină.</p>
      ) : (
        <nav className="portal__tabs no-print" aria-label="Pagina ta">
          {tabs.map(([key, label]) => (
            <Link key={key} href={href(key)} className="portal__tab" aria-current={tab === key ? 'page' : undefined}>
              {label}
              {todo[key] && <span className="portal__dot" aria-label="de făcut" />}
            </Link>
          ))}
        </nav>
      )}

      {tab === 'oferta' && o && (
        <section aria-label="Oferta">
          {o.expired && <p className="offer__warn">{o.status === 'refuzata' ? 'Oferta aceasta nu mai e valabilă.' : 'Oferta a expirat. Scrie-ne și îți confirmăm prețurile.'}</p>}
          {o.status === 'acceptata' && <p className="offer__ok">Ai acceptat oferta{k ? `. Contractul tău are numărul ${k.code}` : ''}.</p>}

          <div className="offer__items">
            {groups.map(([label, list]) => (
              <div key={label} className="offer__group">
                <h2>{label}</h2>
                <ul>
                  {list.map((it) => (
                    <li key={it.id}>
                      <div>
                        <strong>
                          {it.qty > 1 && `${it.qty} × `}
                          {it.name}
                        </strong>
                        {it.description && <p>{it.description}</p>}
                      </div>
                      <span>{fmtEur(it.qty * it.unitPrice)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <dl className="offer__totals">
            {o.discount > 0 && (
              <>
                <dt>Subtotal</dt>
                <dd>{fmtEur(o.subtotal)}</dd>
                <dt>Reducere</dt>
                <dd>−{fmtEur(o.discount)}</dd>
              </>
            )}
            <dt>Total</dt>
            <dd className="offer__total">{fmtEur(o.total)}</dd>
            {o.advance > 0 && (
              <>
                <dt className="offer__muted">din care avans, la acceptare</dt>
                <dd className="offer__muted">{fmtEur(Math.min(o.advance, o.total))}</dd>
              </>
            )}
          </dl>
          {o.validUntil && !o.expired && o.status !== 'acceptata' && <p className="offer__muted portal__gap">Valabilă până la {fmtDay(o.validUntil)}.</p>}
          {o.clientNote && <p className="offer__note">{o.clientNote}</p>}

          <div className="offer__actions no-print">
            {showAccept && (
              <Link className="btn" href={href('contract')}>
                Accept oferta
              </Link>
            )}
            <PrintButton />
          </div>
        </section>
      )}

      {tab === 'contract' && o && (
        <section aria-label="Contract">
          {signed ? (
            <p className="offer__ok">
              {k.signedAt ? `Ai acceptat pe ${fmtSigned(k.signedAt)}, ca ${k.signedName}.` : 'Contractul e semnat.'} Contractul {k.code}.
            </p>
          ) : (
            k?.status === 'anulat' && <p className="offer__warn">Contractul a fost anulat. Sună-ne dacă e o greșeală.</p>
          )}

          <dl className="portal__facts">
            {k && (
              <>
                <dt>Contract</dt>
                <dd>{k.code}</dd>
              </>
            )}
            <dt>Prestator</dt>
            <dd>{company.legalName || company.name}</dd>
            <dt>Client</dt>
            <dd>{p.lead.name}</dd>
            <dt>Eveniment</dt>
            <dd>{[p.lead.type, p.lead.date ? fmtDay(p.lead.date) : 'data o stabilim împreună', p.lead.location].filter(Boolean).join(', ')}</dd>
            <dt>Servicii</dt>
            <dd>{o.items.map((it) => (it.qty > 1 ? `${it.qty} × ${it.name}` : it.name)).join(', ')}</dd>
            <dt>Total</dt>
            <dd>{fmtEur(k ? k.total : o.total)}</dd>
            {(k ? k.advance : o.advance) > 0 && (
              <>
                <dt>Avans</dt>
                <dd>{fmtEur(k ? k.advance : Math.min(o.advance, o.total))}</dd>
              </>
            )}
          </dl>

          {p.terms && (
            <div className="portal__terms">
              <h2 className="portal__h2">Termenii</h2>
              <div className="portal__text">{p.terms}</div>
            </div>
          )}

          {showAccept && <AcceptOffer token={token} hasTerms={Boolean(p.terms)} preview={o.status === 'ciorna'} />}
          <div className="offer__actions no-print">
            <PrintButton />
          </div>
        </section>
      )}

      {tab === 'plati' && k && (
        <section aria-label="Plăți">
          <ul className="portal__pay">
            {p.payments.map((x) => (
              <li key={x.key}>
                <div>
                  <strong>{x.label}</strong>
                  <p className="offer__muted">{x.due ? `până la ${fmtDay(x.due)}` : 'data o stabilim împreună'}</p>
                </div>
                <span className="portal__amount">{fmtEur(x.amount)}</span>
                <span className={`portal__status${x.paid ? ' is-paid' : ''}`}>{x.paid ? 'Plătit' : 'De plătit'}</span>
              </li>
            ))}
          </ul>

          {p.pay.iban ? (
            <dl className="portal__facts portal__bank">
              <dt>Beneficiar</dt>
              <dd>{p.pay.beneficiary || company.legalName || company.name}</dd>
              <dt>IBAN</dt>
              <dd>
                <CopyText text={p.pay.iban} />
              </dd>
              {p.pay.bank && (
                <>
                  <dt>Banca</dt>
                  <dd>{p.pay.bank}</dd>
                </>
              )}
              <dt>Detalii plată</dt>
              <dd>
                <CopyText text={`${k.code}, ${p.lead.name}`} />
              </dd>
            </dl>
          ) : (
            <p className="portal__intro">Datele pentru transfer ți le trimitem pe WhatsApp.</p>
          )}
          <p className="offer__muted portal__gap">„Plătit” apare după ce vedem banii în cont, de obicei în una-două zile lucrătoare.</p>
        </section>
      )}

      {tab === 'planificare' && p.event && (
        <section aria-label="Planificare">
          {p.event.open ? (
            <p className="quest__intro">
              Ce scrii aici ajunge la DJ și la echipa tehnică. Completează ce știi acum și revino oricând.
              {!locked && lockDay && ` Programul și muzica le poți schimba până pe ${lockDay}.`}
            </p>
          ) : (
            <p className="offer__ok">Planificarea s-a închis. Dacă s-a schimbat ceva, sună-ne.</p>
          )}
          <PlanningForm
            token={p.event.qToken}
            plan={plan}
            answers={p.event.answers}
            savedAt={p.event.qSavedAt}
            open={p.event.open}
            planLocked={locked}
            lockNote={`Programul și muzica nu se mai schimbă de aici cu ${planSettings.lockDays} zile înainte. Dacă vrei să schimbi ceva, scrie-ne și o face DJ-ul.`}
          />
        </section>
      )}

      {tab === 'echipa' && (
        <section aria-label="Echipa ta" className="portal__team">
          {p.team.map((m) => (
            <article key={m.slug} className="portal__member">
              {m.photo ? <img src={m.photo} alt="" loading="lazy" /> : <div className="portal__avatar" aria-hidden="true">{m.name.slice(0, 1)}</div>}
              <div>
                <p className="offer__muted portal__role">{crew.roles[m.role] || 'Echipa'}</p>
                <h2 className="portal__name">{m.name}</h2>
                {m.tagline && <p className="portal__tagline">{m.tagline}</p>}
                {m.bio && <p className="portal__bio">{m.bio}</p>}
              </div>
            </article>
          ))}
        </section>
      )}

      <footer className="offer__foot">
        <p>Întrebări? Scrie-ne pe WhatsApp sau sună-ne.</p>
        <div className="offer__actions no-print">
          {phoneOk && (
            <a className="btn btn--ghost" href={waLink(contact.phone, `Bună! Sunt ${p.lead.name}${p.lead.date ? `, pentru ${fmtDay(p.lead.date)}` : ''}.`)}>
              WhatsApp
            </a>
          )}
          {phoneOk && (
            <a className="btn btn--ghost" href={`tel:${contact.phone.replace(/\s/g, '')}`}>
              {contact.phone}
            </a>
          )}
          <a className="btn btn--ghost" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
        </div>
      </footer>
    </main>
  );
}
