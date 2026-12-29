// Fișa A4 pentru DJ: tot ce trebuie la eveniment, pe o foaie. Fără bani.
import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMembers } from '@/lib/store';
import { getEvent } from '@/lib/events';
import { getGear } from '@/lib/warehouse';
import { fmtDayLong, fmtWhen } from '@/lib/dates';
import { getCompany } from '@/lib/portal';
import { crewLabel } from '@/lib/crew';
import Icon from '@/components/Icon';
import PlanView from '@/components/PlanView';
import { getPlanSettings } from '@/lib/planning';
import { answersFor } from '@/lib/questionnaire';
import PageHead from '@/components/panel/PageHead';
import PrintButton from '@/components/PrintButton';
import QuestionnaireAnswers from '@/components/panel/QuestionnaireAnswers';

export default async function SheetView({ zone, params }) {
  const { id } = await params;
  await requirePanel(zone);
  if (!/^\d+$/.test(id)) notFound();
  const e = await getEvent(id);
  if (!e) notFound();
  const [members, gear, planSettings, company] = await Promise.all([getMembers({ withRemoved: true }), getGear(e.id), getPlanSettings(), getCompany()]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const address = e.address || e.answers.address || '';
  // Adresa și ora de montaj sunt deja sus.
  const { setupFrom, ...answers } = answersFor(e);
  if (!e.address) delete answers.address;

  return (
    <main className="adm-main adm-sheet">
      <div className="no-print">
        <PageHead back={{ href: `${baseOf(zone)}/evenimente/${e.id}`, label: 'eveniment' }} title="Fișa A4">
          <PrintButton className="btn btn--small" />
        </PageHead>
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
            {company.phone && <span className="adm-muted adm-small">Birou: {company.phone}</span>}
          </div>
        </header>

        <dl className="adm-facts">
          <div>
            <dt>Echipa ajunge</dt>
            <dd>{e.arriveTime || '______'}</dd>
          </div>
          <div>
            <dt>Montaj de la</dt>
            <dd>{setupFrom || '______'}</dd>
          </div>
          <div>
            <dt>Începe</dt>
            <dd>{e.startTime || '______'}</dd>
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

        <section>
          <h2 className="adm-doc__h">Programul și muzica</h2>
          <PlanView plan={e.plan} djNotes={e.djNotes} compact empty="Clientul n-a trimis programul și muzica." />
        </section>

        {Object.keys(answers).length > 0 && (
          <section>
            <h2 className="adm-doc__h">De la client</h2>
            <QuestionnaireAnswers answers={answers} compact />
          </section>
        )}

        {planSettings.prep.length > 0 && (
          <section>
            <h2 className="adm-doc__h">Pregătire</h2>
            <ul className="adm-sheet__tech">
              {planSettings.prep.map((i) => (
                <li key={i}>
                  <span className="adm-sheet__box" aria-hidden="true">
                    {e.prep[i] && <Icon name="check" size={12} />}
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
                    {g.loaded && <Icon name="check" size={12} />}
                  </span>
                  {g.qty > 1 ? `${g.name} × ${g.qty}` : g.name}
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </main>
  );
}
