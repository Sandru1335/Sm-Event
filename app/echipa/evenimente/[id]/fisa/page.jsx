// Fișa A4 pentru DJ: tot ce trebuie la eveniment, pe o foaie. Fără bani.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getEvent, getNotes } from '@/lib/events';
import { getGear } from '@/lib/warehouse';
import { fmtDayLong, fmtWhen } from '@/lib/dates';
import { contact } from '@/lib/content';
import { crewLabel } from '@/lib/crew';
import PlanView from '@/components/PlanView';
import { getPlanSettings } from '@/lib/planning';
import PrintButton from '@/components/PrintButton';
import QuestionnaireAnswers from '@/components/panel/QuestionnaireAnswers';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fișă eveniment | Sound Masters', robots: { index: false, follow: false } };

export default async function EventSheet({ params }) {
  const { id } = await params;
  await requireTeam();
  if (!/^\d+$/.test(id)) notFound();
  const e = await getEvent(id);
  if (!e) notFound();
  const [members, notes, gear, planSettings] = await Promise.all([getMembers({ withRemoved: true }), getNotes(e.id), getGear(e.id), getPlanSettings()]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const hours = [e.startTime, e.endTime].filter(Boolean).join(' - ');
  const address = e.address || e.answers.address || '';

  return (
    <main className="adm-main adm-sheet">
      <div className="no-print adm-row adm-row--wrap adm-sheet__tools">
        <Link href={`/echipa/evenimente/${e.id}`} className="adm-back">
          ← Înapoi la eveniment
        </Link>
        <PrintButton className="btn btn--small" />
      </div>

      <article className="adm-doc adm-sheet__page">
        <header className="adm-doc__head">
          <div>
            <p className="adm-brand">
              Sound Masters <span>fișă eveniment</span>
            </p>
            <h1 className="adm-sheet__title">{e.title}</h1>
            <p>
              <strong>{fmtDayLong(e.date)}</strong>
              {e.status === 'anulat' && ' · ANULAT'}
            </p>
          </div>
          <div className="adm-doc__code">
            <span className="adm-muted adm-small">Tipărită {fmtWhen(new Date().toISOString())}</span>
            {!contact.phone.includes('X') && <span className="adm-muted adm-small">Birou: {contact.phone}</span>}
          </div>
        </header>

        <dl className="adm-facts adm-facts--sheet">
          <div>
            <dt>Echipa ajunge</dt>
            <dd>{e.arriveTime || '______'}</dd>
          </div>
          <div>
            <dt>Montaj de la</dt>
            <dd>{e.answers.setupFrom || '______'}</dd>
          </div>
          <div>
            <dt>Program</dt>
            <dd>{hours || '______'}</dd>
          </div>
          <div>
            <dt>Invitați</dt>
            <dd>{e.guests || '-'}</dd>
          </div>
          <div className="is-wide">
            <dt>Locație</dt>
            <dd>
              {e.location || '-'}
              {address && `, ${address}`}
            </dd>
          </div>
          <div>
            <dt>Client</dt>
            <dd>
              {e.clientName || '-'}
              {e.clientPhone && ` · ${e.clientPhone}`}
            </dd>
          </div>
          <div>
            <dt>Echipa</dt>
            <dd>{crewLabel(e, names) || '-'}</dd>
          </div>
        </dl>

        {e.brief && (
          <section>
            <h2 className="adm-doc__h">Instrucțiuni</h2>
            <p className="adm-pre">{e.brief}</p>
          </section>
        )}

        <section>
          <h2 className="adm-doc__h">Programul și muzica</h2>
          <PlanView plan={e.plan} djNotes={e.djNotes} compact empty="Clientul n-a trimis programul și muzica." />
        </section>

        {Object.keys(e.answers).length > 0 && (
          <section>
            <h2 className="adm-doc__h">Locația și ziua evenimentului</h2>
            <QuestionnaireAnswers answers={e.answers} compact />
          </section>
        )}

        {planSettings.prep.length > 0 && (
          <section>
            <h2 className="adm-doc__h">Pregătire</h2>
            <ul className="adm-sheet__tech">
              {planSettings.prep.map((i) => (
                <li key={i}>
                  <span className="adm-sheet__box" aria-hidden="true">
                    {e.prep[i] ? '✓' : ''}
                  </span>
                  {i}
                </li>
              ))}
            </ul>
          </section>
        )}

        {gear.length > 0 && (
          <section>
            <h2 className="adm-doc__h">De încărcat</h2>
            <ul className="adm-sheet__tech">
              {gear.map((g) => (
                <li key={g.equipmentId}>
                  <span className="adm-sheet__box" aria-hidden="true">
                    {g.loaded ? '✓' : ''}
                  </span>
                  {g.qty > 1 ? `${g.name} × ${g.qty}` : g.name}
                </li>
              ))}
            </ul>
          </section>
        )}


        {notes.length > 0 && (
          <section>
            <h2 className="adm-doc__h">Notițe</h2>
            <ul className="adm-notes adm-notes--sheet">
              {notes.slice(0, 8).map((n) => (
                <li key={n.id}>
                  <span className="adm-muted adm-small">
                    {n.actor}, {fmtWhen(n.at)}:
                  </span>{' '}
                  {n.text}
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </main>
  );
}
