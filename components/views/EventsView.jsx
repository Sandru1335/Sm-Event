import Link from 'next/link';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMembers } from '@/lib/store';
import { getSchedule } from '@/lib/availability';
import { getClients, offerFor } from '@/lib/clients';
import { EVENT_STATUSES } from '@/lib/events';
import { todayInRomania, fmtDayShort, daysUntil, relativeDay } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import EventStatusPicker from '@/components/panel/EventStatusPicker';
import NewEventButton from '@/components/panel/NewEventButton';

const FILTERS = [
  ['', 'Toate'],
  ['neconfirmat', 'Neconfirmate'],
  ['confirmat', 'Confirmate'],
  ['terminat', 'Terminate'],
  ['anulat', 'Anulate'],
];

// Evenimentele într-un tabel, fiecare cu statusul lui (îl schimbi direct din rând).
// Întâi cele care urmează, apoi cele fără dată; cele trecute, la cerere sau când alegi „Terminate”.
// „+ Eveniment nou” → detaliile evenimentului; cu data pusă apare și în calendar.
export default async function EventsView({ zone, searchParams }) {
  const session = await requirePanel(zone);
  const base = baseOf(zone);
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 60) : '';
  const status = EVENT_STATUSES.includes(sp.status) ? sp.status : '';
  const showPast = sp.trecute === '1' || status === 'terminat' || Boolean(q);
  const [all, members, schedule] = await Promise.all([getClients(today, { q }), getMembers({ withRemoved: true }), getSchedule(today)]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));

  const list = all.filter((c) => c.event && (!status || c.status === status));
  const upcoming = list.filter((c) => c.date && c.date >= today).sort((a, b) => (a.date + (a.event.startTime || '')).localeCompare(b.date + (b.event.startTime || '')));
  const undated = list.filter((c) => !c.date);
  const past = list.filter((c) => c.date && c.date < today).sort((a, b) => b.date.localeCompare(a.date));
  const counts = Object.fromEntries(EVENT_STATUSES.map((s) => [s, all.filter((c) => c.event && c.status === s).length]));
  const groups = [
    [upcoming, ''],
    [undated, 'Fără dată'],
    [showPast ? past : [], 'Au trecut'],
  ].filter(([rows]) => rows.length);

  const href = (over) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(status && { status }), ...(sp.trecute === '1' && { trecute: '1' }), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `${base}/evenimente${s ? `?${s}` : ''}`;
  };

  const row = (c) => {
    const e = c.event;
    const isPast = c.date && c.date < today;
    return (
      <tr key={e.id} className={isPast ? 'is-past' : undefined}>
        <td className="adm-nowrap">
          {c.date ? fmtDayShort(c.date) : <span className="adm-muted">fără dată</span>}
          {c.date && !isPast && <span className="adm-muted adm-small adm-block">{relativeDay(daysUntil(c.date, today))}</span>}
        </td>
        <td className="adm-hide-md">{e.startTime || <span className="adm-muted">-</span>}</td>
        <td className="adm-evtable__title">
          <Link href={`${base}/evenimente/${e.id}`}>{e.title}</Link>
          <span className="adm-muted adm-small adm-block adm-show-sm">{e.crew.map((s) => names[s] || s).join(', ')}</span>
        </td>
        <td className="adm-hide-md">{e.location || <span className="adm-muted">-</span>}</td>
        <td className="adm-hide-sm">{e.clientName || c.lead.name}</td>
        <td className="adm-hide-sm adm-nowrap">
          <a href={`tel:${(e.clientPhone || c.lead.phone).replace(/\s/g, '')}`}>{e.clientPhone || c.lead.phone}</a>
        </td>
        <td className="adm-hide-sm">{e.crew.map((s) => names[s] || s).join(', ') || <span className="adm-muted">fără echipă</span>}</td>
        <td>
          <EventStatusPicker eventId={e.id} status={c.status} offer={offerFor(c)} compact />
        </td>
      </tr>
    );
  };

  return (
    <>
      <PanelBar session={session} zone={zone} />
      <main className="adm-main">
        <NewEventButton title="Evenimente" members={members.filter((m) => !m.removed).map(({ slug, name }) => ({ slug, name }))} schedule={schedule} />

        <div className="adm-filters">
          <div className="adm-tabs" role="group" aria-label="Status">
            {FILTERS.map(([k, l]) => (
              <Link key={k || 'toate'} href={href({ status: k })} className="chip" aria-current={status === k ? 'true' : undefined}>
                {l}
                {k && <span className="chip__n">{counts[k]}</span>}
              </Link>
            ))}
          </div>
          <form className="adm-search" role="search" action={`${base}/evenimente`}>
            {status && <input type="hidden" name="status" value={status} />}
            <label className="field">
              <span className="sr-only">Caută</span>
              <input name="q" type="search" defaultValue={q} placeholder="Caută după titlu, nume sau telefon" />
            </label>
          </form>
        </div>

        {groups.length === 0 ? (
          <p className="adm-card adm-muted">
            {q ? `Nimic pentru „${q}”.` : status ? 'Niciun eveniment cu statusul ăsta.' : 'Niciun eveniment încă. Apasă „+ Eveniment nou”.'}{' '}
            {(q || status) && <Link href={`${base}/evenimente`}>Arată toate</Link>}
          </p>
        ) : (
          <div className="adm-tablewrap adm-card adm-card--flush">
            <table className="adm-evtable">
              <thead>
                <tr>
                  <th>Data</th>
                  <th className="adm-hide-md">Ora</th>
                  <th>Eveniment</th>
                  <th className="adm-hide-md">Locație</th>
                  <th className="adm-hide-sm">Contact</th>
                  <th className="adm-hide-sm">Telefon</th>
                  <th className="adm-hide-sm">Echipa</th>
                  <th>Status</th>
                </tr>
              </thead>
              {groups.map(([rows, label]) => (
                <tbody key={label || 'urmeaza'}>
                  {label && (
                    <tr className="adm-evtable__group">
                      <th colSpan={8} scope="rowgroup">
                        {label}
                      </th>
                    </tr>
                  )}
                  {rows.map(row)}
                </tbody>
              ))}
            </table>
          </div>
        )}
        {past.length > 0 && !(status === 'terminat' || q) && (
          <p className="adm-row">
            <Link href={href({ trecute: showPast ? '' : '1' })} className="adm-link">
              {showPast ? 'Ascunde cele trecute' : `Arată cele trecute (${past.length})`}
            </Link>
          </p>
        )}
      </main>
    </>
  );
}
