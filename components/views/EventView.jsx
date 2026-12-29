import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMembers } from '@/lib/store';
import { getClient, leadIdForEvent, offerFor } from '@/lib/clients';
import { getContract, getOffer, getPackages, hideFee } from '@/lib/sales';
import { getEvent, questionnaireOpen } from '@/lib/events';
import { checkPhone } from '@/lib/phone';
import { getGear, getEquipment, availabilityOn, gearShortages, GEAR_CATEGORIES } from '@/lib/warehouse';
import { getSchedule } from '@/lib/availability';
import { busyOn } from '@/lib/crew';
import { eventMoney, EXPENSE_CATEGORIES, EXPENSE_LABEL } from '@/lib/finance';
import { getPlanSettings } from '@/lib/planning';
import { planFromTemplate, planLocked } from '@/lib/plan';
import { todayInRomania, fmtDayLong, fmtWhen, daysUntil, relativeDay } from '@/lib/dates';
import { fmtEur } from '@/lib/money';
import { waLink } from '@/lib/whatsapp';
import PanelBar from '@/components/panel/PanelBar';
import PageHead from '@/components/panel/PageHead';
import EventStatusPicker from '@/components/panel/EventStatusPicker';
import EventDetailsForm from '@/components/panel/EventDetailsForm';
import OfferEditor from '@/components/panel/OfferEditor';
import ContractControls from '@/components/panel/ContractControls';
import SendLink from '@/components/panel/SendLink';
import TeamPlan from '@/components/panel/TeamPlan';
import QuestionnaireAnswers from '@/components/panel/QuestionnaireAnswers';
import GearEditor from '@/components/panel/GearEditor';
import PrepList from '@/components/panel/PrepList';
import EventMoney from '@/components/panel/EventMoney';

const TABS = [
  ['detalii', 'Detalii eveniment'],
  ['oferta', 'Ofertă și contract'],
  ['planificare', 'Planificare'],
  ['pregatire', 'Pregătire'],
  ['bani', 'Bani'],
];
// Numele vechi ale filelor, din linkuri mai vechi.
const OLD = { eveniment: 'detalii', rezumat: 'detalii', client: 'detalii', notite: 'detalii', chestionar: 'planificare' };

// Fișa evenimentului: tot ce ține de el, de la primul telefon la ultima plată. La fel pentru boss și echipă;
// fila Bani o are doar boss-ul.
export default async function EventView({ zone, params, searchParams }) {
  const { id } = await params;
  const session = await requirePanel(zone);
  if (!/^\d+$/.test(id)) notFound();
  const boss = zone === 'boss';
  const base = baseOf(zone);
  const today = todayInRomania();
  const [e, leadId] = await Promise.all([getEvent(id), leadIdForEvent(id)]);
  if (!e || !leadId) notFound();
  const c = await getClient(leadId, today);
  const l = c.lead;
  const tabs = TABS.filter(([k]) => boss || k !== 'bani');
  const sp = (await searchParams) || {};
  const asked = OLD[sp.tab] || sp.tab;
  const tab = tabs.some(([k]) => k === asked) ? asked : 'detalii';
  const members = await getMembers({ withRemoved: true });

  const phone = checkPhone(e.clientPhone || l.phone).phone || e.clientPhone || l.phone;
  const live = ['confirmat', 'neconfirmat'].includes(e.status);

  let body = null;
  if (tab === 'detalii') {
    body = (
      <EventDetailsForm
        event={e}
        members={members.filter((m) => !m.removed || e.crew.includes(m.slug)).map(({ slug, name }) => ({ slug, name }))}
        hasContract={Boolean(c.contract)}
        schedule={await getSchedule(today)}
        meetingAt={l.meetingAt}
        notes={l.notes}
      />
    );
  }

  if (tab === 'oferta') {
    if (c.contract) {
      const contract = await getContract(c.contract.id);
      const o = contract.offer;
      body = (
        <div className="adm-split">
          <section className="adm-card">
            <h2 className="adm-h2">Oferta acceptată</h2>
            <ul className="adm-list">
              {o.items.map((it) => (
                <li key={it.id}>
                  <span>
                    {it.qty > 1 && `${it.qty} × `}
                    {it.name}
                    {it.description && <span className="adm-muted adm-small adm-block">{it.description}</span>}
                  </span>
                  <span>{fmtEur(it.qty * it.unitPrice)}</span>
                </li>
              ))}
              {o.discount > 0 && (
                <li>
                  <span>Reducere</span>
                  <span>−{fmtEur(o.discount)}</span>
                </li>
              )}
              <li>
                <strong>Total</strong>
                <strong>{fmtEur(contract.total)}</strong>
              </li>
            </ul>
          </section>
          <ContractControls contract={hideFee({ ...contract, offer: undefined, lead: undefined }, session)}>
            {contract.status !== 'anulat' && (
              <SendLink token={l.portalToken} tab="plati" name={e.clientName || l.name} phone={phone} date={e.date}>
                Trimite pe WhatsApp
              </SendLink>
            )}
          </ContractControls>
        </div>
      );
    } else if (e.status === 'anulat') {
      body = <p className="adm-card adm-muted">Evenimentul e anulat. Dacă se reia, schimbă-i statusul și faci oferta aici.</p>;
    } else {
      const open = c.offers.filter((o) => o.status === 'ciorna' || o.status === 'trimisa').at(-1);
      const [offer, packages, schedule] = await Promise.all([open ? getOffer(open.id) : null, getPackages({ activeOnly: true }), e.date ? getSchedule(today) : null]);
      if (offer) delete offer.lead;
      body = (
        <OfferEditor
          offer={hideFee(offer, session)}
          leadId={leadId}
          eventId={e.id}
          client={{ name: e.clientName || l.name, phone, token: l.portalToken, date: e.date, title: e.title }}
          packages={packages}
          djs={members.filter((m) => m.role === 'dj' && !m.removed).map(({ slug, name }) => ({ slug, name }))}
          djBusy={schedule ? busyOn(schedule, e.date, e.id) : {}}
          showFee={boss}
          confirmed={e.status !== 'neconfirmat'}
        />
      );
    }
  }

  if (tab === 'planificare') {
    const settings = await getPlanSettings();
    const open = questionnaireOpen(e, today);
    body = (
      <div className="adm-split">
        <section className="adm-card">
          <h2 className="adm-h2">Programul și muzica</h2>
          <TeamPlan eventId={e.id} plan={e.plan} starter={planFromTemplate(settings.templates, e.type || e.title)} djNotes={e.djNotes} locked={planLocked(e.date, today, settings.lockDays)} />
        </section>
        <section className="adm-card">
          <h2 className="adm-h2">Ce a completat clientul</h2>
          <p className="adm-muted adm-small">{e.qSavedAt ? `Ultima salvare: ${fmtWhen(e.qSavedAt)}.` : 'Încă nimic.'}</p>
          <QuestionnaireAnswers answers={e.answers} />
          {open && (
            <div className="adm-foot">
              <div className="adm-foot__l">
                <span className="adm-muted adm-small">{e.status === 'confirmat' ? '' : 'Clientul o poate completa după ce confirmi evenimentul.'}</span>
              </div>
              {e.status === 'confirmat' && (
                <div className="adm-foot__r">
                  <SendLink token={l.portalToken} tab="planificare" name={e.clientName || l.name} phone={phone} date={e.date}>
                    Trimite-i planificarea pe WhatsApp
                  </SendLink>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (tab === 'pregatire') {
    const [gear, stock, avail, short, settings] = await Promise.all([getGear(e.id), getEquipment(), availabilityOn(e.date, e.id), live ? gearShortages(e.id, e.date) : [], getPlanSettings()]);
    body = (
      <div className="adm-split">
        <section className="adm-card">
          <h2 className="adm-h2">Ce încărcăm</h2>
          {e.tech.length > 0 && <p className="adm-muted adm-small">Din ofertă: {e.tech.map((t) => t.text).join(', ')}.</p>}
          {short.length > 0 && <p className="adm-alert adm-small">Lipsește: {short.map((s) => `${s.name} (${s.missing} buc., ${s.free ? `libere doar ${s.free}` : 'nimic liber'})`).join(', ')}.</p>}
          <GearEditor
            eventId={e.id}
            initial={gear}
            options={stock.map((i) => ({ id: i.id, name: i.name, category: i.category, free: avail[i.id]?.free ?? 0 }))}
            categories={GEAR_CATEGORIES}
            readOnly={e.status === 'anulat'}
          />
        </section>
        <section className="adm-card">
          <h2 className="adm-h2">Lista de pregătire</h2>
          <PrepList eventId={e.id} items={settings.prep} initial={e.prep} readOnly={e.status === 'anulat'} />
        </section>
      </div>
    );
  }

  if (tab === 'bani') {
    body = (
      <EventMoney
        eventId={e.id}
        money={await eventMoney(e.id)}
        members={members.map(({ slug, name, removed }) => ({ slug, name, removed }))}
        categories={EXPENSE_CATEGORIES}
        categoryLabel={EXPENSE_LABEL}
        today={today}
      />
    );
  }

  const href = (k) => `${base}/evenimente/${e.id}${k === 'detalii' ? '' : `?tab=${k}`}`;
  return (
    <>
      <PanelBar session={session} zone={zone} />
      <main className="adm-main">
        <PageHead
          back={{ href: `${base}/evenimente`, label: 'Evenimente' }}
          title={e.title}
          meta={[e.date ? fmtDayLong(e.date) : 'fără dată', e.startTime && `de la ${e.startTime}`, e.date && e.date >= today && relativeDay(daysUntil(e.date, today)), e.location]
            .filter(Boolean)
            .join(' · ')}
        >
          {phone && (
            <a className="btn btn--small btn--ghost" href={`tel:${phone.replace(/\s/g, '')}`}>
              Sună {phone}
            </a>
          )}
          {phone && (
            <a className="btn btn--small btn--ghost" href={waLink(phone)} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          )}
          <Link className="btn btn--small btn--ghost" href={`${base}/evenimente/${e.id}/fisa`}>
            Fișa A4
          </Link>
        </PageHead>

        <div className="adm-evbar">
          <nav className="adm-tabline" aria-label="Fișa evenimentului">
            {tabs.map(([k, label]) => (
              <Link key={k} href={href(k)} aria-current={tab === k ? 'page' : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <EventStatusPicker eventId={e.id} status={e.status} offer={offerFor(c)} />
        </div>

        {/* cheia: după o salvare în altă parte (ex. statusul face contractul), fila se reconstruiește */}
        <div key={`${tab}-${c.contract?.id || 0}-${e.status}`}>{body}</div>
      </main>
    </>
  );
}
