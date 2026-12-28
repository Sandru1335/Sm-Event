import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getSchedule } from '@/lib/availability';
import { getClients } from '@/lib/clients';
import { EVENT_STATUSES } from '@/lib/events';
import { todayInRomania, fmtDayShort, daysUntil, relativeDay } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import EventStatusPicker from '@/components/panel/EventStatusPicker';
import NewEventButton from '@/components/panel/NewEventButton';

export const dynamic = 'force-dynamic';

const FILTERS = [
  ['', 'Toate'],
  ['neconfirmat', 'Neconfirmate'],
  ['confirmat', 'Confirmate'],
  ['terminat', 'Terminate'],
  ['anulat', 'Anulate'],
];

// Evenimentele într-o listă, fiecare cu statusul lui (îl schimbi direct din rând).
// Întâi cele care urmează, apoi cele fără dată; cele trecute, la cerere.
// „+ Eveniment nou” → detaliile evenimentului; cu data pusă apare și în calendar (unde se poate face și direct).
export default async function EventsListPage({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 60) : '';
  const status = EVENT_STATUSES.includes(sp.status) ? sp.status : '';
  const showPast = sp.trecute === '1';
  const [all, members, schedule] = await Promise.all([getClients(today, { q }), getMembers({ withRemoved: true }), getSchedule(today)]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));

  const list = all.filter((c) => c.event && (!status || c.status === status));
  const upcoming = list.filter((c) => c.date && c.date >= today).sort((a, b) => (a.date + (a.event.startTime || '')).localeCompare(b.date + (b.event.startTime || '')));
  const undated = list.filter((c) => !c.date);
  const past = list.filter((c) => c.date && c.date < today).sort((a, b) => b.date.localeCompare(a.date));
  const counts = Object.fromEntries(EVENT_STATUSES.map((s) => [s, all.filter((c) => c.event && c.status === s).length]));

  const href = (over) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(status && { status }), ...(showPast && { trecute: '1' }), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `/boss/clienti${s ? `?${s}` : ''}`;
  };

  const row = (c, past = false) => {
    const e = c.event;
    const crew = e.crew.map((s) => names[s] || s).join(', ');
    return (
      <tr key={e.id} className={past ? 'is-past' : undefined}>
        <td className="adm-nowrap">
          {c.date ? fmtDayShort(c.date) : <span className="adm-muted">fără dată</span>}
          {e.startTime && <span className="adm-muted">, {e.startTime}</span>}
          {c.date && !past && <span className="adm-muted adm-small adm-block">{relativeDay(daysUntil(c.date, today))}</span>}
        </td>
        <td className="adm-evtable__title">
          <Link href={`/boss/clienti/${c.lead.id}`}>{e.title}</Link>
          {e.location && <span className="adm-muted adm-small adm-block">{e.location}</span>}
        </td>
        <td className="adm-hide-sm">
          {e.clientName || c.lead.name}
          {(e.clientPhone || c.lead.phone) && <span className="adm-muted adm-small adm-block">{e.clientPhone || c.lead.phone}</span>}
        </td>
        <td className="adm-hide-sm">{crew || <span className="adm-muted">fără echipă</span>}</td>
        <td>
          <EventStatusPicker eventId={e.id} status={c.status} compact />
        </td>
      </tr>
    );
  };

  const table = (rows, isPast = false) => (
    <div className="adm-tablewrap">
      <table className="adm-table adm-evtable">
        <thead>
          <tr>
            <th>Data</th>
            <th>Eveniment</th>
            <th className="adm-hide-sm">Contact</th>
            <th className="adm-hide-sm">Echipa</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>{rows.map((c) => row(c, isPast))}</tbody>
      </table>
    </div>
  );

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main adm-main--wide">
        <div className="adm-head">
          <div>
            <h1 className="adm-title">Evenimente</h1>
            <p className="adm-muted adm-lead">
              Fiecare eveniment cu statusul lui. Apeși pe titlu și ai fișa: detalii, ofertă, contract, planificare, bani.
            </p>
          </div>
        </div>

        <NewEventButton members={members.filter((m) => !m.removed).map(({ slug, name }) => ({ slug, name }))} schedule={schedule} />

        <div className="adm-evlist__tools">
          <form className="adm-search" role="search" action="/boss/clienti">
            {status && <input type="hidden" name="status" value={status} />}
            <label className="field">
              <span className="sr-only">Caută</span>
              <input name="q" type="search" defaultValue={q} placeholder="Caută după nume sau telefon" />
            </label>
          </form>
          <div className="adm-tabs" role="group" aria-label="Status">
            {FILTERS.map(([k, l]) => (
              <Link key={k || 'toate'} href={href({ status: k })} className="chip" aria-pressed={status === k}>
                {l}
                {k && ` (${counts[k]})`}
              </Link>
            ))}
          </div>
        </div>

        {q && (
          <p className="adm-muted">
            Rezultate pentru „{q}”. <Link href={href({ q: '' })}>Arată tot</Link>
          </p>
        )}

        {upcoming.length === 0 && undated.length === 0 ? (
          <p className="adm-card adm-muted">Niciun eveniment de acum încolo{status ? ' cu statusul ăsta' : ''}.</p>
        ) : (
          <>
            {upcoming.length > 0 && table(upcoming)}
            {undated.length > 0 && (
              <section className="adm-section">
                <h2 className="adm-h2">Fără dată</h2>
                {table(undated)}
              </section>
            )}
          </>
        )}

        <section className="adm-section">
          {showPast ? (
            <>
              <h2 className="adm-h2">Au trecut</h2>
              {past.length ? table(past, true) : <p className="adm-muted">Niciunul.</p>}
              <p>
                <Link href={href({ trecute: '' })}>Ascunde cele trecute</Link>
              </p>
            </>
          ) : (
            past.length > 0 && <Link href={href({ trecute: '1' })}>Arată cele trecute ({past.length})</Link>
          )}
        </section>
      </main>
    </>
  );
}
