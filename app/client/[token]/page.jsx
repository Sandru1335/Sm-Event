// Pagina clientului: un singur link, primit pe WhatsApp. Nu apare în motoarele de căutare.
// Oferta, contractul, plățile, planificarea serii și echipa, fiecare pe fila ei.
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { getPortal, portalTabs, getCompany, markSeen } from '@/lib/portal';
import { later } from '@/lib/background';
import { currentSession } from '@/lib/session';
import { isBoss } from '@/lib/auth';
import { fmtDay, todayInRomania, plural } from '@/lib/dates';
import { fmtEur, CATEGORIES } from '@/lib/money';
import { crew } from '@/lib/content';
import { waLink } from '@/lib/whatsapp';
import { firstName } from '@/lib/wording';
import Tabs from '@/components/Tabs';
import PrintButton from '@/components/PrintButton';
import PlanningForm from '@/components/PlanningForm';
import { getPlanSettings } from '@/lib/planning';
import { planFromTemplate, isEmptyPlan, planLocked } from '@/lib/plan';
import ClauseText from '@/components/ClauseText';
import CopyText from '@/components/CopyText';
import { ConfirmProvider } from '@/components/panel/Confirm';
import UnsavedGuard from '@/components/panel/UnsavedGuard';
import '../client.css';

export const dynamic = 'force-dynamic';
export const viewport = { themeColor: '#ffffff' };
export const metadata = { title: 'Pagina ta | Sound Masters', robots: { index: false, follow: false } };

// Fila deschisă când clientul intră fără să aleagă: pasul la care a rămas.
// Clientul nu acceptă nimic pe pagină: oferta o confirmăm noi, după ce vorbim cu el.
function nextTab(p, tabs) {
  const has = (k) => tabs.some(([t]) => t === k);
  if (has('plati') && p.payments.some((x) => x.key === 'avans' && !x.paid)) return 'plati';
  if (has('planificare') && p.event.open && !p.event.qSavedAt) return 'planificare';
  if (has('oferta') && !p.contract) return 'oferta';
  return has('planificare') ? 'planificare' : tabs[0]?.[0] || '';
}

export default async function ClientPortal({ params, searchParams }) {
  const { token } = await params;
  const today = todayInRomania();
  const session = await currentSession();
  const [p, company] = await Promise.all([getPortal(token, { preview: isBoss(session), today }), getCompany()]);
  if (!p) notFound();
  // Clientul și-a văzut pagina. Când o deschidem noi, din panou, nu se pune.
  if (!session) {
    const ua = (await headers()).get('user-agent') || '';
    later('pagina clientului', () => markSeen(p.lead.id, ua));
  }
  const sp = (await searchParams) || {};
  const tabs = portalTabs(p);
  const tab = tabs.some(([k]) => k === sp.tab) ? sp.tab : nextTab(p, tabs);

  const first = firstName(p.lead.name);
  // Oferta își așteaptă răspunsul: subsolul devine îndemnul de a ne scrie.
  const waiting = tab === 'oferta' && p.offer?.status === 'trimisa' && !p.offer.expired;
  const o = p.offer;
  const k = p.contract;
  const href = (t) => `/client/${token}?tab=${t}`;
  const todo = { plati: p.payments.some((x) => !x.paid && x.key === 'avans'), planificare: Boolean(p.event?.open && !p.event.qSavedAt) };
  const planSettings = tab === 'planificare' && p.event ? await getPlanSettings() : null;
  const plan = planSettings ? (isEmptyPlan(p.event.plan) ? planFromTemplate(planSettings.templates, p.event.type || p.lead.type) : p.event.plan) : null;
  const locked = planSettings ? planLocked(p.event.date, today, planSettings.lockDays) : false;
  const lockDay = planSettings && p.event.date ? fmtDay(new Date(Date.parse(p.event.date) - planSettings.lockDays * 864e5).toISOString().slice(0, 10)) : '';
  const groups = o ? CATEGORIES.map(([cat, label]) => [label, o.items.filter((it) => it.category === cat)]).filter(([, list]) => list.length) : [];

  return (
    <ConfirmProvider>
      <UnsavedGuard />
      <div className="light portal-page">
      <main className="portal">
        {o?.status === 'ciorna' && <p className="portal__draft no-print">Previzualizare: clientul nu vede oferta până nu o trimiți.</p>}

        <p className="portal__brand">{company.name}</p>
        <p className="portal__paper">{[company.legalName, company.cui && `CUI ${company.cui}`, company.officePhone, company.email].filter(Boolean).join(' · ')}</p>
        <h1 className="portal__title">Bună, {first}</h1>
        <p className="portal__event">
          {[p.lead.type, p.lead.date ? fmtDay(p.lead.date) : '', p.lead.location, p.lead.guests ? plural(p.lead.guests, 'invitat', 'invitați') : ''].filter(Boolean).join(' · ')}
        </p>

        {tabs.length === 0 ? (
          <p className="portal__intro portal__gap">Pregătim oferta după întâlnirea noastră. Când e gata, o găsești aici, pe aceeași pagină.</p>
        ) : (
          <div className="portal__tabs no-print">
            <Tabs label="Pagina ta" current={href(tab)} items={tabs.map(([key, label]) => [href(key), label, null, todo[key]])} />
          </div>
        )}

        {tab === 'oferta' && o && (
          <section aria-label="Oferta">
            {o.expired && <p className="portal__state portal__state--bad">{o.status === 'refuzata' ? 'Oferta aceasta nu mai e valabilă.' : 'Oferta a expirat. Scrie-ne și îți confirmăm prețurile.'}</p>}
            {o.status === 'acceptata' && <p className="portal__state">Oferta e confirmată{k ? `. Contractul tău are numărul ${k.code}` : ''}.</p>}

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

            <dl className="offer__totals">
              {o.discount > 0 && (
                <>
                  <dt>Subtotal</dt>
                  <dd>{fmtEur(o.subtotal)}</dd>
                  <dt>Reducere</dt>
                  <dd>{fmtEur(-o.discount)}</dd>
                </>
              )}
              <dt>Total</dt>
              <dd className="offer__total">{fmtEur(o.total)}</dd>
              {o.advance > 0 && (
                <>
                  <dt className="portal__muted">din care avans, la confirmare</dt>
                  <dd className="portal__muted">{fmtEur(Math.min(o.advance, o.total))}</dd>
                </>
              )}
            </dl>
            {o.validUntil && !o.expired && o.status !== 'acceptata' && <p className="portal__muted portal__gap">Valabilă până la {fmtDay(o.validUntil)}.</p>}
            {o.clientNote && <p className="offer__note">{o.clientNote}</p>}
            {o.conditions && (
              <div className="portal__terms">
                <h2 className="portal__h2">Condiții</h2>
                <div className="portal__text">{o.conditions}</div>
              </div>
            )}

            <div className="portal__actions no-print">
              <PrintButton />
            </div>
          </section>
        )}

        {tab === 'contract' && o && (
          <section aria-label="Contract">
            {k?.status === 'anulat' && <p className="portal__state portal__state--bad">Contractul a fost anulat. Scrie-ne dacă e o greșeală.</p>}

            <dl className="portal__facts">
              {k && (
                <>
                  <dt>Contract</dt>
                  <dd>{k.code}</dd>
                </>
              )}
              <dt>Prestator</dt>
              <dd>{[company.legalName || company.name, company.cui && `CUI ${company.cui}`, company.address].filter(Boolean).join(', ')}</dd>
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

            {p.clauses.length > 0 && (
              <div className="portal__terms">
                <ClauseText clauses={p.clauses} />
              </div>
            )}

            <div className="portal__actions no-print">
              <PrintButton />
            </div>
          </section>
        )}

        {tab === 'plati' && k && (
          <section aria-label="Plăți">
            <ul className="portal__pay">
              {p.payments.map((x) => {
                const late = !x.paid && x.due && x.due < today;
                return (
                  <li key={x.key}>
                    <strong>{x.label}</strong>
                    <span className="portal__amount">{fmtEur(x.amount)}</span>
                    <span className="portal__muted">{x.paid ? '' : x.due ? `${late ? 'termenul a fost' : 'până la'} ${fmtDay(x.due)}` : 'data o stabilim împreună'}</span>
                    <span className={`portal__status${x.paid ? ' is-paid' : late ? ' is-late' : ''}`}>{x.paid ? 'Plătit' : 'De plătit'}</span>
                  </li>
                );
              })}
            </ul>

            {p.payments.every((x) => x.paid) ? (
              <p className="portal__muted portal__gap">Ai plătit tot. Mulțumim!</p>
            ) : (
              <>
                {p.pay.iban ? (
                  <dl className="portal__facts portal__bank">
                    <dt>Beneficiar</dt>
                    <dd>{p.pay.beneficiary}</dd>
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
                  <p className="portal__muted portal__gap">Datele pentru transfer ți le trimitem pe WhatsApp.</p>
                )}
                <p className="portal__muted portal__gap">„Plătit” apare după ce vedem banii în cont, de obicei în una-două zile lucrătoare.</p>
              </>
            )}
          </section>
        )}

        {tab === 'planificare' && p.event && (
          <section aria-label="Planificare">
            {p.event.open ? (
              <p className="portal__intro">
                Ce scrii aici ajunge la DJ și la echipa tehnică. Completează ce știi acum și revino oricând.
                {!locked && lockDay && ` Programul și muzica le poți schimba până pe ${lockDay}.`}
              </p>
            ) : (
              <p className="portal__state">Planificarea s-a închis. Dacă s-a schimbat ceva, scrie-ne.</p>
            )}
            <PlanningForm
              token={p.event.qToken}
              plan={plan}
              answers={{ ...(p.event.address && { address: p.event.address }), ...p.event.answers }}
              savedAt={p.event.qSavedAt}
              open={p.event.open}
              planLocked={locked}
              lockNote={`Cu ${plural(planSettings.lockDays, 'zi', 'zile')} înainte, programul și muzica rămân la DJ, ca să le pregătească. Dacă vrei să schimbi ceva, scrie-ne.`}
            />
          </section>
        )}

        {tab === 'echipa' && (
          <section aria-label="Echipa" className="portal__team">
            {p.team.map((m) => (
              <article key={m.slug} className={`portal__member${m.photo ? '' : ' portal__member--text'}`}>
                {m.photo && <img src={m.photo} alt={m.name} loading="lazy" />}
                <div>
                  <h2 className="portal__name">{m.name}</h2>
                  <p className="portal__muted">{crew.roles[m.role] || 'Echipa'}</p>
                  {m.tagline && <p className="portal__tagline">{m.tagline}</p>}
                  {m.bio && <p className="portal__bio">{m.bio}</p>}
                </div>
              </article>
            ))}
          </section>
        )}

        <footer className="portal__foot">
          <p>
            {waiting ? 'Ți se potrivește? Spune-ne și o confirmăm noi. ' : 'Ai o întrebare? '}
            {company.officePhone ? 'Scrie-ne sau sună-ne.' : 'Răspunde-ne pe WhatsApp, unde ai primit linkul, sau pe email.'}
          </p>
          <div className="portal__actions no-print">
            {company.officePhone && (
              <a className={`btn${waiting ? '' : ' btn--ghost'}`} href={waLink(company.officePhone, `Bună! Sunt ${p.lead.name}${p.lead.date ? `, pentru ${fmtDay(p.lead.date)}` : ''}.`)}>
                WhatsApp
              </a>
            )}
            {company.officePhone && (
              <a className="btn btn--ghost" href={`tel:${company.officePhone.replace(/\s/g, '')}`}>
                {company.officePhone}
              </a>
            )}
            <a className="btn btn--ghost" href={`mailto:${company.email}`}>
              {company.email}
            </a>
          </div>
        </footer>
      </main>
      </div>
    </ConfirmProvider>
  );
}
