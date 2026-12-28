import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireBoss } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getClient, timeline } from '@/lib/clients';
import { getContract } from '@/lib/sales';
import { getNotes, questionnaireOpen, EVENT_STATUS_LABEL } from '@/lib/events';
import { checkPhone } from '@/lib/phone';
import { getGear } from '@/lib/warehouse';
import { getSchedule } from '@/lib/availability';
import { autoSentFor } from '@/lib/automessages';
import { eventMoney, EXPENSE_CATEGORIES, EXPENSE_LABEL } from '@/lib/finance';
import { answeredCount } from '@/lib/questionnaire';
import { filledMoments } from '@/lib/plan';
import PlanView from '@/components/PlanView';
import { todayInRomania, fmtDayLong, fmtWhen, daysUntil, relativeDay } from '@/lib/dates';
import { fmtEur } from '@/lib/money';
import { waLink } from '@/lib/whatsapp';
import PanelBar from '@/components/panel/PanelBar';
import EventStatusPicker from '@/components/panel/EventStatusPicker';
import MeetingForm from '@/components/panel/MeetingForm';
import ClientDetails from '@/components/panel/ClientDetails';
import ClientNotes from '@/components/panel/ClientNotes';
import NewOfferButton from '@/components/panel/NewOfferButton';
import DeleteEvent from '@/components/panel/DeleteEvent';
import ContractControls from '@/components/panel/ContractControls';
import EventDetailsForm from '@/components/panel/EventDetailsForm';
import ClientLink from '@/components/panel/ClientLink';
import QuestionnaireAnswers from '@/components/panel/QuestionnaireAnswers';
import EventMoney from '@/components/panel/EventMoney';

export const dynamic = 'force-dynamic';

const TABS = [
  ['eveniment', 'Eveniment'],
  ['client', 'Client'],
  ['oferta', 'Ofertă și contract'],
  ['chestionar', 'Planificare'],
  ['bani', 'Bani'],
  ['notite', 'Notițe'],
];
const OFFER_LABEL = { ciorna: 'Ciornă', trimisa: 'Trimisă', acceptata: 'Acceptată', refuzata: 'Refuzată' };

// Fișa evenimentului: tot ce ține de un eveniment, de la primul telefon la ultima plată, pe o pagină.
// (Adresa rămâne /boss/clienti/<fișa>: linkurile vechi din emailuri merg mai departe.)
export default async function EventFilePage({ params, searchParams }) {
  const { id } = await params;
  const session = await requireBoss();
  if (!/^\d+$/.test(id)) notFound();
  const today = todayInRomania();
  const c = await getClient(id, today);
  if (!c) notFound();
  const sp = (await searchParams) || {};
  const tab = sp.tab === 'rezumat' ? 'client' : TABS.some(([k]) => k === sp.tab) ? sp.tab : 'eveniment';
  const l = c.lead;
  const e = c.event;

  const members = await getMembers({ withRemoved: true });
  const djs = members.filter((m) => m.role === 'dj' && !m.removed).map(({ slug, name }) => ({ slug, name }));
  const [contract, notes, gear, money, schedule] = await Promise.all([
    tab === 'oferta' && c.contract ? getContract(c.contract.id) : null,
    tab === 'notite' && e ? getNotes(e.id) : [],
    tab === 'eveniment' && e ? getGear(e.id) : [],
    tab === 'bani' && e ? eventMoney(e.id) : null,
    tab === 'eveniment' && e ? getSchedule(today) : null,
  ]);
  if (tab === 'client') c.autoSent = await autoSentFor(l.id);

  const openOffer = c.offers.filter((o) => o.status === 'ciorna' || o.status === 'trimisa').at(-1);
  const filled = e ? answeredCount(e.answers) + filledMoments(e.plan) : 0;
  const shownPhone = e?.clientPhone || l.phone;
  const phone = (checkPhone(shownPhone).phone || shownPhone).replace(/\s/g, '');
  const email = e?.clientEmail || l.email;

  // Butonul principal: următorul pas, după etapă.
  let next = null;
  if (c.stage === 'avans') next = <Link className="btn btn--small" href={`/boss/clienti/${l.id}?tab=oferta`}>Bifează avansul</Link>;
  else if (c.status === 'confirmat' && e && !filled && questionnaireOpen(e, today)) next = <ClientLink token={l.portalToken} name={l.name} phone={l.phone} date={c.date} planning />;
  else if (openOffer) next = <Link className="btn btn--small" href={`/boss/oferte/${openOffer.id}`}>{openOffer.status === 'trimisa' ? 'Deschide oferta' : 'Continuă oferta'}</Link>;
  else if (!c.contract && c.status === 'neconfirmat') next = <NewOfferButton leadId={l.id} />;

  const empty = (text) => <p className="adm-card adm-muted adm-section">{text}</p>;

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main adm-main--wide">
        <Link href="/boss/clienti" className="adm-back">
          ← Evenimente
        </Link>

        <header className="adm-client__head">
          <div>
            <h1 className="adm-title">{e?.title || l.name}</h1>
            <p className="adm-muted">
              {c.date ? fmtDayLong(c.date) : 'Fără dată'}
              {c.date && c.date >= today && ` · ${relativeDay(daysUntil(c.date, today))}`}
              {(e?.clientName || l.name) && ` · ${e?.clientName || l.name}`} · <span className={`adm-st adm-st--${c.status}`}>{EVENT_STATUS_LABEL[c.status]}</span>
            </p>
          </div>
          <div className="adm-row adm-row--wrap">
            {phone && (
              <a className="btn btn--small btn--ghost" href={`tel:${phone}`}>
                Sună {shownPhone}
              </a>
            )}
            {phone && (
              <a className="btn btn--small btn--ghost" href={waLink(shownPhone)} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            )}
            {email && (
              <a className="btn btn--small btn--ghost" href={`mailto:${email}`}>
                Email
              </a>
            )}
            {next}
          </div>
        </header>

        <nav className="adm-tabs adm-client__tabs" aria-label="Fișa evenimentului">
          {TABS.map(([k, label]) => (
            <Link key={k} href={`/boss/clienti/${l.id}${k === 'eveniment' ? '' : `?tab=${k}`}`} className="chip" aria-current={tab === k ? 'page' : undefined} aria-pressed={tab === k}>
              {label}
            </Link>
          ))}
        </nav>

        <div className="adm-client">
          <div className="adm-client__main">
            {tab === 'client' && (
              <>
                <ClientDetails lead={l} djs={djs} />
                <section className="adm-card adm-section">
                  <h2 className="adm-h2">Ce s-a întâmplat</h2>
                  <ul className="adm-activity">
                    {timeline(c).map((x, i) => (
                      <li key={i}>
                        <time className="adm-muted adm-small" dateTime={x.at}>
                          {fmtWhen(x.at)}
                        </time>
                        <span>{x.text}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}

            {tab === 'oferta' && (
              <>
                <section className="adm-card adm-section">
                  <h2 className="adm-h2">Oferte</h2>
                  {c.offers.length === 0 ? (
                    <p className="adm-muted">Nicio ofertă încă.</p>
                  ) : (
                    <ul className="adm-list">
                      {c.offers.map((o) => (
                        <li key={o.id}>
                          <span>
                            <Link href={`/boss/oferte/${o.id}`}>Oferta din {new Date(o.createdAt).toLocaleDateString('ro-RO')}</Link>{' '}
                            <span className={`adm-tag${o.status === 'acceptata' ? ' adm-tag--ok' : o.status === 'refuzata' ? ' adm-tag--off' : ''}`}>{OFFER_LABEL[o.status]}</span>
                          </span>
                          <span>{fmtEur(o.total)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {!c.contract && c.status !== 'anulat' && (
                    <p className="adm-row">
                      <NewOfferButton leadId={l.id} label={c.offers.length ? '+ Altă ofertă' : 'Fă oferta'} className={c.offers.length ? 'btn btn--small btn--ghost' : 'btn btn--small'} />
                    </p>
                  )}
                </section>
                {contract ? <ContractControls contract={contract} /> : c.offers.length > 0 && <p className="adm-muted">Contractul apare când clientul acceptă oferta pe pagina lui, sau când confirmi tu din editorul ofertei că a acceptat la telefon.</p>}
              </>
            )}

            {tab === 'eveniment' &&
              (e ? (
                <>
                  <EventDetailsForm
                    event={e}
                    members={members.filter((m) => !m.removed || e.crew.includes(m.slug)).map(({ slug, name, role }) => ({ slug, name, role }))}
                    hasContract={Boolean(e.contractId)}
                    schedule={schedule}
                  />
                  <section className="adm-card adm-section">
                    <h2 className="adm-h2">De încărcat</h2>
                    {gear.length === 0 ? (
                      <p className="adm-muted">Echipa n-a ales încă echipamentul din depozit.</p>
                    ) : (
                      <ul className="adm-list">
                        {gear.map((g) => (
                          <li key={g.equipmentId}>
                            <span>{g.name}</span>
                            <span>
                              × {g.qty}
                              {g.loaded && ' · în dubă'}
                              {g.returned && ' · înapoi'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              ) : (
                empty('Fișa n-are eveniment. Pune-l din Calendar.')
              ))}

            {tab === 'chestionar' &&
              (e ? (
                <section className="adm-card adm-section">
                  <h2 className="adm-h2">Planificarea serii</h2>
                  <p className="adm-muted adm-small adm-lead">
                    {e.qSavedAt ? `Ultima salvare: ${fmtWhen(e.qSavedAt)}.` : 'Clientul n-a completat-o încă.'}
                    {questionnaireOpen(e, today) ? ' Clientul o completează pe pagina lui, la Planificare. DJ-ul o poate schimba din zona echipei.' : ' Nu se mai poate schimba.'}
                  </p>
                  <PlanView plan={e.plan} djNotes={e.djNotes} />
                  <QuestionnaireAnswers answers={e.answers} />
                </section>
              ) : (
                empty('Fișa n-are eveniment.')
              ))}

            {tab === 'bani' &&
              (e ? (
                <EventMoney eventId={e.id} money={money} members={members.map(({ slug, name, removed }) => ({ slug, name, removed }))} categories={EXPENSE_CATEGORIES} categoryLabel={EXPENSE_LABEL} today={today} />
              ) : (
                empty('Fișa n-are eveniment.')
              ))}

            {tab === 'notite' && (
              <>
                <ClientNotes leadId={l.id} notes={l.notes} />
                {e && (
                  <section className="adm-card adm-section">
                    <h2 className="adm-h2">Notițele echipei</h2>
                    {notes.length === 0 ? (
                      <p className="adm-muted">Niciuna. Echipa le scrie pe pagina evenimentului.</p>
                    ) : (
                      <ul className="adm-activity">
                        {notes.map((n) => (
                          <li key={n.id}>
                            <time className="adm-muted adm-small" dateTime={n.at}>
                              {fmtWhen(n.at)}
                            </time>
                            <span>
                              <strong>{n.actor}</strong> {n.text}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </>
            )}
          </div>

          <aside className="adm-client__side">
            <section className="adm-card adm-stage">
              {e && <EventStatusPicker eventId={e.id} status={e.status} />}
              {e?.contractId && <p className="adm-muted adm-small">Are contract: s-a confirmat singur când clientul a acceptat oferta.</p>}
              <MeetingForm leadId={l.id} meetingAt={l.meetingAt} />
            </section>
            {(c.offers.some((o) => o.status !== 'ciorna') || c.status === 'confirmat') && <ClientLink token={l.portalToken} name={e?.clientName || l.name} phone={shownPhone} date={c.date} stage={c.stage} />}
            {e && !c.contract && <DeleteEvent eventId={e.id} />}
          </aside>
        </div>
      </main>
    </>
  );
}
