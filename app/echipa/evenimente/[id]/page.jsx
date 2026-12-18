import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getEvent, getNotes, EVENT_STATUS_LABEL } from '@/lib/events';
import { getGear, getEquipment, availabilityOn, gearShortages, GEAR_CATEGORIES } from '@/lib/warehouse';
import { todayInRomania, fmtDayLong, daysUntil, relativeDay } from '@/lib/dates';
import { crewLabel } from '@/lib/crew';
import TeamPlan from '@/components/panel/TeamPlan';
import PrepList from '@/components/panel/PrepList';
import { getPlanSettings } from '@/lib/planning';
import { planFromTemplate, planLocked } from '@/lib/plan';
import PanelBar from '@/components/panel/PanelBar';
import QuestionnaireAnswers from '@/components/panel/QuestionnaireAnswers';
import GearEditor from '@/components/panel/GearEditor';
import EventNotes from '@/components/panel/EventNotes';

export const dynamic = 'force-dynamic';

// Evenimentul, pentru echipă: program, loc, ce vrea clientul, ce se încarcă și notițele. Fără bani.
export default async function EventPage({ params }) {
  const { id } = await params;
  const session = await requireTeam();
  if (!/^\d+$/.test(id)) notFound();
  const e = await getEvent(id);
  if (!e) notFound();
  const today = todayInRomania();
  const [members, notes, gear, stock, avail, short, planSettings] = await Promise.all([
    getMembers({ withRemoved: true }),
    getNotes(e.id),
    getGear(e.id),
    getEquipment(),
    availabilityOn(e.date, e.id),
    e.status === 'programat' ? gearShortages(e.id, e.date) : [],
    getPlanSettings(),
  ]);
  const options = stock.map((i) => ({ id: i.id, name: i.name, category: i.category, free: avail[i.id]?.free ?? 0 }));
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const hours = [e.startTime, e.endTime].filter(Boolean).join(' - ');
  const address = e.address || e.answers.address;

  return (
    <>
      <PanelBar session={session} zone="team" />
      <main className="adm-main">
        <Link href={`/echipa/evenimente${e.date ? `?luna=${e.date.slice(0, 7)}` : ''}`} className="adm-back">
          ← Evenimente
        </Link>
        <h1 className="adm-title">{e.title}</h1>
        <p className="adm-muted adm-lead">
          {fmtDayLong(e.date)}
          {e.date && ` · ${relativeDay(daysUntil(e.date, today))}`}
          {e.status !== 'programat' && (
            <>
              {' '}
              <span className={`adm-tag${e.status === 'anulat' ? ' adm-tag--off' : ''}`}>{EVENT_STATUS_LABEL[e.status]}</span>
            </>
          )}
        </p>
        <p className="adm-row">
          <Link href={`/echipa/evenimente/${e.id}/fisa`} className="btn btn--small">
            Fișa A4 pentru DJ
          </Link>
        </p>

        <section className="adm-card adm-section">
          <dl className="adm-facts">
            <div>
              <dt>Echipa ajunge la</dt>
              <dd>{e.arriveTime || 'nestabilit'}</dd>
            </div>
            <div>
              <dt>Program</dt>
              <dd>{hours || 'nestabilit'}</dd>
            </div>
            <div>
              <dt>Locație</dt>
              <dd>
                {e.location || 'nestabilită'}
                {address && (
                  <>
                    <br />
                    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer">
                      {address}
                    </a>
                  </>
                )}
              </dd>
            </div>
            {e.guests && (
              <div>
                <dt>Invitați</dt>
                <dd>{e.guests}</dd>
              </div>
            )}
            <div>
              <dt>Client</dt>
              <dd>
                {e.clientName || '-'}
                {e.clientPhone && (
                  <>
                    <br />
                    <a href={`tel:${e.clientPhone.replace(/\s/g, '')}`}>{e.clientPhone}</a>
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt>Cine merge</dt>
              <dd>{e.crew.length ? crewLabel(e, names) : 'nimeni încă'}</dd>
            </div>
          </dl>
          {e.brief && (
            <>
              <h2 className="adm-doc__h adm-section">Instrucțiuni</h2>
              <p className="adm-pre">{e.brief}</p>
            </>
          )}
        </section>

        <section className="adm-card adm-section">
          <h2 className="adm-h2">Programul și muzica</h2>
          <TeamPlan
            eventId={e.id}
            plan={e.plan}
            starter={planFromTemplate(planSettings.templates, e.type)}
            djNotes={e.djNotes}
            locked={planLocked(e.date, today, planSettings.lockDays)}
          />
        </section>

        <section className="adm-card adm-section">
          <h2 className="adm-h2">Locația și ziua evenimentului</h2>
          {Object.keys(e.answers).length ? <QuestionnaireAnswers answers={e.answers} /> : <p className="adm-muted">Clientul nu a completat încă.</p>}
        </section>

        <section className="adm-card adm-section">
          <h2 className="adm-h2">Pregătire</h2>
          <PrepList eventId={e.id} items={planSettings.prep} initial={e.prep} readOnly={e.status === 'anulat'} />
        </section>

        <section className="adm-card adm-section">
          <h2 className="adm-h2">Încărcare din depozit</h2>
          {e.tech.length > 0 && <p className="adm-muted adm-small">Din ofertă: {e.tech.map((t) => t.text).join(', ')}.</p>}
          {short.length > 0 && (
            <p className="adm-alert adm-small">
              Lipsește: {short.map((s) => `${s.name} (${s.missing} buc., ${s.free ? `libere doar ${s.free}` : 'nimic liber'})`).join(', ')}.
            </p>
          )}
          <GearEditor eventId={e.id} initial={gear} options={options} categories={GEAR_CATEGORIES} readOnly={e.status === 'anulat'} />
        </section>

        <section className="adm-card adm-section">
          <h2 className="adm-h2">Notițe</h2>
          <EventNotes eventId={e.id} initial={notes} me={session.actor} />
        </section>
      </main>
    </>
  );
}
