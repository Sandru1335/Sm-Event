import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMembers } from '@/lib/store';
import { getClient, leadIdForEvent, offerFor } from '@/lib/clients';
import { getContract, getOffer, getPackages, hideFee, contractOpen, contractGaps } from '@/lib/sales';
import { getEvent, questionnaireOpen } from '@/lib/events';
import { checkPhone } from '@/lib/phone';
import { getGear, getEquipment, availabilityOn, gearShortages, GEAR_CATEGORIES } from '@/lib/warehouse';
import { getSchedule } from '@/lib/availability';
import { busyOn } from '@/lib/crew';
import { eventMoney, EXPENSE_CATEGORIES, EXPENSE_LABEL } from '@/lib/finance';
import { getPlanSettings } from '@/lib/planning';
import { getPortalSettings, getCompany } from '@/lib/portal';
import { getTemplates } from '@/lib/templateStore';
import { paymentPlan } from '@/lib/payments';
import { answersFor } from '@/lib/questionnaire';
import { planFromTemplate, planLocked } from '@/lib/plan';
import { todayInRomania, fmtDayLong, fmtWhen, daysUntil, relativeDay } from '@/lib/dates';
import { waLink } from '@/lib/whatsapp';
import PageHead from '@/components/panel/PageHead';
import EventStatusPicker from '@/components/panel/EventStatusPicker';
import EventDetailsForm from '@/components/panel/EventDetailsForm';
import OfferEditor from '@/components/panel/OfferEditor';
import AcceptedOffer from '@/components/panel/AcceptedOffer';
import Tabs from '@/components/Tabs';
import ContractControls from '@/components/panel/ContractControls';
import SendLink from '@/components/panel/SendLink';
import TeamPlan from '@/components/panel/TeamPlan';
import QuestionnaireAnswers from '@/components/panel/QuestionnaireAnswers';
import GearEditor from '@/components/panel/GearEditor';
import PrepList from '@/components/panel/PrepList';
import EventMoney from '@/components/panel/EventMoney';

const TABS = [
  ['detalii', 'Detalii', ' eveniment'],
  ['oferta', 'Ofertă'],
  ['planificare', 'Planificare'],
  ['pregatire', 'Pregătire'],
  ['bani', 'Bani'],
];
// Numele vechi ale filelor, din linkuri mai vechi.
const OLD = { eveniment: 'detalii', rezumat: 'detalii', client: 'detalii', notite: 'detalii', chestionar: 'planificare' };

// Fișa evenimentului: tot ce ține de el, de la primul telefon la ultima plată. La fel pentru boss și echipă;
// contractul și fila Bani le are doar boss-ul.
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
  const live = ['confirmat', 'neconfirmat', 'draft'].includes(e.status);

  // Oferta care devine contract, cu ce ar rămâne gol în el: doar boss-ul îl generează.
  const openOffer = offerFor(c);
  const gaps = boss && openOffer ? await contractGaps(e, l, await getOffer(openOffer.id)) : [];
  const company = await getCompany();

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
      const open = boss && contractOpen(contract);
      const due = Object.fromEntries(paymentPlan(contract, e.date, await getPortalSettings()).map((x) => [x.key, x.due]));
      body = (
        <AcceptedOffer
          offer={hideFee(contract.offer, session)}
          total={contract.total}
          open={open}
          boss={boss}
          client={{ name: e.clientName || l.name, phone }}
          packages={open ? await getPackages({ activeOnly: true }) : []}
        >
          {boss ? (
            <ContractControls contract={{ ...contract, offer: undefined, lead: undefined, terms: undefined, signedTerms: undefined }} due={due}>
              {contract.status !== 'anulat' && (
                <SendLink token={l.portalToken} tab="plati" name={e.clientName || l.name} phone={phone} date={e.date} office={company.officePhone}>
                  Trimite pe WhatsApp
                </SendLink>
              )}
            </ContractControls>
          ) : (
            <section className="adm-card">
              <p className="adm-muted">Contractul e făcut. De el și de plăți se ocupă boss-ul.</p>
            </section>
          )}
        </AcceptedOffer>
      );
    } else if (e.status === 'anulat') {
      body = <p className="adm-card adm-muted">Evenimentul e anulat. Dacă se reia, schimbă-i statusul și faci oferta aici.</p>;
    } else {
      const open = c.offers.filter((o) => o.status === 'ciorna' || o.status === 'trimisa').at(-1);
      const [offer, packages, schedule, templates] = await Promise.all([open ? getOffer(open.id) : null, getPackages({ activeOnly: true }), e.date ? getSchedule(today) : null, getTemplates()]);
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
          boss={boss}
          template={templates.offer}
          office={company.officePhone}
          gaps={gaps}
          seenAt={l.seenAt}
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
          <h2 className="adm-h2">Locația și contactul</h2>
          <p className="adm-muted adm-small">{e.qSavedAt ? `Completat de client pe ${fmtWhen(e.qSavedAt)}.` : 'Le completează clientul, împreună cu programul și muzica, pe pagina lui.'}</p>
          <QuestionnaireAnswers answers={answersFor(e)} />
          {open && e.status !== 'confirmat' && <p className="adm-muted adm-small adm-section">Pagina se deschide după ce confirmi evenimentul.</p>}
          {open && e.status === 'confirmat' && (
            <div className="adm-foot">
              <div className="adm-foot__r">
                <SendLink
                  className={`btn btn--small${e.qSavedAt ? ' btn--ghost' : ''}`}
                  token={l.portalToken}
                  tab="planificare"
                  name={e.clientName || l.name}
                  phone={phone}
                  date={e.date}
                  office={company.officePhone}
                >
                  {e.qSavedAt ? 'Mai trimite-i linkul' : 'Trimite-i planificarea pe WhatsApp'}
                </SendLink>
              </div>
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
        crew={e.crew}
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
            Sună <span className="adm-wide">{phone}</span>
          </a>
        )}
        {phone && (
          <a className="btn btn--small btn--ghost" href={waLink(phone)} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        )}
        <Link className="btn btn--small btn--ghost" href={`${base}/evenimente/${e.id}/fisa`}>
          Fișa <span className="adm-wide">A4</span>
        </Link>
      </PageHead>

      <div className="adm-evbar">
        <Tabs label="Fișa evenimentului" current={href(tab)} items={tabs.map(([k, label, more]) => [href(k), label, more])} />
        <EventStatusPicker eventId={e.id} title={e.title} status={e.status} missing={c.missing} boss={boss} offer={openOffer && { ...openOffer, gaps }} contract={c.contract && c.contract.status !== 'anulat' ? c.contract.code : ''} />
      </div>

      {c.missing.length > 0 && ['draft', 'confirmat'].includes(e.status) && <p className="adm-alert">Informație incompletă: lipsește {c.missing.join(', ')}.</p>}

      {/* cheia: când statusul face contractul, fila Ofertă se reconstruiește; ce scriai în Detalii rămâne */}
      <div key={`${tab}-${c.contract?.id || 0}`}>{body}</div>
    </main>
  );
}
