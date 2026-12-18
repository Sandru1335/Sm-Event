import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getClients, STAGES } from '@/lib/clients';
import { todayInRomania, fmtDayShort, daysUntil, relativeDay } from '@/lib/dates';
import { fmtEur } from '@/lib/money';
import PanelBar from '@/components/panel/PanelBar';
import NewLeadForm from '@/components/panel/NewLeadForm';

export const dynamic = 'force-dynamic';

// Câte zile au trecut de la un moment (ISO), pentru „de 3 zile”.
const ago = (iso) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 864e5));

// O linie pe carte, după etapă: ce trebuie să știi dintr-o privire.
function cardNote(c, today) {
  const l = c.lead;
  switch (c.stage) {
    case 'nou': {
      const d = ago(l.createdAt);
      return [d ? `de ${d} ${d === 1 ? 'zi' : 'zile'}` : 'azi', l.contactWhen].filter(Boolean).join(' · ');
    }
    case 'intalnire':
      return `întâlnire ${l.meetingAt.slice(0, 10) === today ? 'azi' : fmtDayShort(l.meetingAt.slice(0, 10))}, ${l.meetingAt.slice(11, 16)}`;
    case 'oferta': {
      const o = c.offers.filter((x) => x.status === 'trimisa').at(-1);
      if (!o) return '';
      const d = ago(o.sentAt);
      return `${fmtEur(o.total)} · trimisă ${d === 0 ? 'azi' : d === 1 ? 'ieri' : `de ${d} zile`}`;
    }
    case 'avans':
      return `avans ${fmtEur(c.contract.advance)}`;
    case 'confirmat':
      return c.date ? relativeDay(daysUntil(c.date, today)) : 'fără dată';
    default:
      return '';
  }
}

// Clienții pe un panou cu etape: o coloană pe etapă, o carte pe client.
export default async function ClientsPage({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 60) : '';
  const show = ['terminati', 'pierduti'].includes(sp.arata) ? sp.arata : '';
  const [clients, members] = await Promise.all([getClients(today, { q }), getMembers({ withRemoved: true })]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));

  // Pe panou stau clienții la care mai e ceva de făcut. Terminații și pierduții sunt dedesubt, la cerere.
  const board = STAGES.filter((s) => s.key !== 'terminat');
  const byStage = Object.fromEntries(STAGES.map((s) => [s.key, []]));
  const lostList = [];
  for (const c of clients) (c.stage === 'pierdut' ? lostList : byStage[c.stage]).push(c);
  byStage.terminat.sort((a, b) => ((a.date || '') < (b.date || '') ? 1 : -1));
  for (const k of ['avans', 'confirmat']) byStage[k].sort((a, b) => (a.date || '9999') < (b.date || '9999') ? -1 : 1);

  const card = (c) => {
    const l = c.lead;
    const crew = c.event?.crew?.length ? c.event.crew.map((s) => names[s] || s).join(', ') : l.dj ? names[l.dj] || l.dj : '';
    return (
      <li key={l.id}>
        <Link href={`/boss/clienti/${l.id}`} className="adm-ccard">
          <strong className="adm-ccard__name">{l.name}</strong>
          <span className="adm-ccard__when">
            {c.date ? fmtDayShort(c.date) : 'fără dată'}
            {l.type && ` · ${l.type}`}
          </span>
          {cardNote(c, today) && <span className="adm-ccard__note">{cardNote(c, today)}</span>}
          {crew && <span className="adm-ccard__crew">{crew}</span>}
        </Link>
      </li>
    );
  };

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main adm-main--full">
        <div className="adm-head">
          <div>
            <h1 className="adm-title">Clienți</h1>
            <p className="adm-muted adm-lead">Fiecare client e o carte. Coloana arată unde a ajuns. Apeși pe carte și ai tot: oferta, contractul, evenimentul, banii.</p>
          </div>
          <form className="adm-search" role="search" action="/boss/clienti">
            <label className="field">
              <span className="sr-only">Caută</span>
              <input name="q" type="search" defaultValue={q} placeholder="Caută după nume sau telefon" />
            </label>
          </form>
        </div>

        <div className="adm-row adm-row--wrap">
          <NewLeadForm />
        </div>

        {q && (
          <p className="adm-muted">
            {clients.length} {clients.length === 1 ? 'rezultat' : 'rezultate'} pentru „{q}”. <Link href="/boss/clienti">Arată tot</Link>
          </p>
        )}

        <div className="adm-board">
          {board.map((s) => (
            <section key={s.key} className={`adm-col adm-col--${s.key}${byStage[s.key].length ? '' : ' adm-col--empty'}`} aria-label={s.label}>
              <header className="adm-col__head">
                <h2>{s.label}</h2>
                <span className="adm-col__count">{byStage[s.key].length}</span>
              </header>
              <p className="adm-col__hint">{s.hint}</p>
              <ul className="adm-col__cards">{byStage[s.key].map(card)}</ul>
            </section>
          ))}
        </div>

        <section className="adm-section">
          <div className="adm-tabs">
            <Link href={show === 'terminati' ? '/boss/clienti' : '/boss/clienti?arata=terminati'} className="chip" aria-pressed={show === 'terminati'}>
              Terminați ({byStage.terminat.length})
            </Link>
            <Link href={show === 'pierduti' ? '/boss/clienti' : '/boss/clienti?arata=pierduti'} className="chip" aria-pressed={show === 'pierduti'}>
              Pierduți ({lostList.length})
            </Link>
          </div>
          {show &&
            ((show === 'terminati' ? byStage.terminat : lostList).length ? (
              <ul className="adm-lost">{(show === 'terminati' ? byStage.terminat : lostList).map(card)}</ul>
            ) : (
              <p className="adm-muted">Niciunul.</p>
            ))}
        </section>
      </main>
    </>
  );
}
