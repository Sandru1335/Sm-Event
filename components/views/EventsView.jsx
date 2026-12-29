import Link from 'next/link';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMembers } from '@/lib/store';
import { getSchedule } from '@/lib/availability';
import { getClients, offerFor } from '@/lib/clients';
import { EVENT_STATUSES } from '@/lib/events';
import { todayInRomania, fmtDayShort, daysUntil, relativeDay } from '@/lib/dates';
import EventStatusPicker from '@/components/panel/EventStatusPicker';
import NewEventButton from '@/components/panel/NewEventButton';
import SearchBox from '@/components/panel/SearchBox';

const FILTERS = [
  ['', 'Urmează'],
  ['neconfirmat', 'Neconfirmate'],
  ['confirmat', 'Confirmate'],
  ['terminat', 'Terminate'],
  ['anulat', 'Anulate'],
];

// Evenimentele într-un tabel, fiecare cu statusul lui (îl schimbi direct din rând). Pornește cu ce urmează:
// cele cu dată, apoi cele fără dată. Ce a trecut și ce s-a anulat stă la statusul lui. Căutarea se uită în toate.
// „+ Eveniment nou” → detaliile evenimentului; cu data pusă apare și în calendar.
export default async function EventsView({ zone, searchParams }) {
  await requirePanel(zone);
  const base = baseOf(zone);
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 60) : '';
  const status = EVENT_STATUSES.includes(sp.status) ? sp.status : '';
  const [all, members, schedule] = await Promise.all([getClients(today, { q }), getMembers({ withRemoved: true }), getSchedule(today)]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));

  const rows = all.filter((c) => c.event);
  // Implicit: ce mai are de avut loc. Un neconfirmat rămas în urmă se vede la „Neconfirmate” (și în De făcut).
  const ahead = (c) => c.status !== 'anulat' && c.status !== 'terminat' && (!c.date || c.date >= today);
  const list = rows.filter((c) => (status ? c.status === status : q || ahead(c)));
  const upcoming = list.filter((c) => c.date && c.date >= today).sort((a, b) => (a.date + (a.event.startTime || '')).localeCompare(b.date + (b.event.startTime || '')));
  const undated = list.filter((c) => !c.date);
  const past = list.filter((c) => c.date && c.date < today).sort((a, b) => b.date.localeCompare(a.date));
  const counts = { '': q ? rows.length : rows.filter(ahead).length, ...Object.fromEntries(EVENT_STATUSES.map((s) => [s, rows.filter((c) => c.status === s).length])) };
  const groups = [
    [upcoming, ''],
    [undated, 'Fără dată'],
    [past, status === 'terminat' ? '' : 'Au trecut'],
  ].filter(([g]) => g.length);

  const href = (over) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(status && { status }), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `${base}/evenimente${s ? `?${s}` : ''}`;
  };

  const row = (c) => {
    const e = c.event;
    const isPast = c.date && c.date < today;
    // Anul se scrie doar când nu e clar din „peste 40 de zile”.
    const day = c.date && `${fmtDayShort(c.date)}${Math.abs(daysUntil(c.date, today)) > 300 ? ` ${c.date.slice(0, 4)}` : ''}`;
    return (
      <tr key={e.id} className={isPast ? 'is-past' : undefined}>
        <td className="adm-evtable__when adm-nowrap">
          {c.date ? day : <span className="adm-muted">fără dată</span>}
          {c.date && !isPast && <span className="adm-muted adm-small adm-block">{relativeDay(daysUntil(c.date, today))}</span>}
        </td>
        <td className="adm-hide-md">{e.startTime}</td>
        <td className="adm-evtable__title">
          <Link href={`${base}/evenimente/${e.id}`}>{e.title}</Link>
        </td>
        <td className="adm-hide-md">{e.location}</td>
        <td className="adm-hide-sm">{e.clientName || c.lead.name}</td>
        <td className="adm-hide-sm adm-nowrap">
          <a href={`tel:${(e.clientPhone || c.lead.phone).replace(/\s/g, '')}`}>{e.clientPhone || c.lead.phone}</a>
        </td>
        <td className="adm-evtable__crew">{e.crew.map((s) => names[s] || s).join(', ') || <span className="adm-muted adm-nowrap">fără echipă</span>}</td>
        <td className="adm-evtable__status">
          <EventStatusPicker eventId={e.id} title={e.title} status={c.status} offer={offerFor(c)} contract={c.contract && c.contract.status !== 'anulat' ? c.contract.code : ''} compact />
        </td>
      </tr>
    );
  };

  return (
    <main className="adm-main">
      <NewEventButton title="Evenimente" members={members.filter((m) => !m.removed).map(({ slug, name }) => ({ slug, name }))} schedule={schedule} />

      <div className="adm-filters">
        <div className="adm-tabs" role="group" aria-label="Status">
          {FILTERS.map(([k, l]) => (
            <Link key={k || 'toate'} href={href({ status: k })} className="chip" aria-current={status === k ? 'true' : undefined}>
              {q && !k ? 'Toate' : l}
              <span className="chip__n">{counts[k]}</span>
            </Link>
          ))}
        </div>
        <SearchBox value={q} label="Caută după titlu, nume sau telefon" />
      </div>

      {groups.length === 0 ? (
        <p className="adm-card adm-muted">
          {q ? `Nimic pentru „${q}”.` : status ? 'Niciun eveniment cu statusul ăsta.' : 'Nimic programat. Apasă „+ Eveniment nou”. Cererile de pe site apar aici singure.'}{' '}
          {(q || status) && <Link href={`${base}/evenimente`}>Vezi ce urmează</Link>}
        </p>
      ) : (
        <div className="adm-tablewrap adm-card adm-card--flush">
          <table className="adm-evtable adm-evtable--events">
            <thead>
              <tr>
                <th>Data</th>
                <th className="adm-hide-md">Ora</th>
                <th>Eveniment</th>
                <th className="adm-hide-md">Locație</th>
                <th className="adm-hide-sm">Contact</th>
                <th className="adm-hide-sm">Telefon</th>
                <th>Echipa</th>
                <th>Status</th>
              </tr>
            </thead>
            {groups.map(([group, label]) => (
              <tbody key={label || 'urmeaza'}>
                {label && (
                  <tr className="adm-evtable__group">
                    <th colSpan={8} scope="rowgroup">
                      {label}
                    </th>
                  </tr>
                )}
                {group.map(row)}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </main>
  );
}
