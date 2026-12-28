import Link from 'next/link';
import { requireTeam } from '@/lib/session';
import { getMembers } from '@/lib/store';
import PanelBar from '@/components/panel/PanelBar';

export const dynamic = 'force-dynamic';

export default async function TeamHome() {
  const session = await requireTeam();
  const members = await getMembers();
  const me = members.find((m) => m.slug === session.actor);

  return (
    <>
      <PanelBar session={session} zone="team" />
      <main className="adm-main">
        <h1 className="adm-title">{me ? `Salut, ${me.name}` : 'Echipa'}</h1>
        <p className="adm-muted adm-lead">
          Profilul tău de pe site și restul echipei. Zilele în care nu poți le pui din calendar.
        </p>

        {me && (
          <Link href={`/echipa/membri/${me.slug}`} className="btn adm-mine">
            Profilul meu →
          </Link>
        )}

        {me && (
          <p className="adm-small adm-muted adm-section">
            Nu poți într-o zi?{' '}
            <Link href="/echipa/evenimente?vedere=luna" className="adm-link">
              Pune-o în calendar
            </Link>
            : apeși pe zi sau tragi peste mai multe.
          </p>
        )}

        <h2 className="adm-h2 adm-section">Toată echipa</h2>
        <ul className="adm-members">
          {members.map((m) => (
            <li key={m.slug}>
              <Link href={`/echipa/membri/${m.slug}`} className="adm-member">
                <span className="adm-member__thumb">{m.photo || m.poster ? <img src={m.photo || m.poster} alt="" /> : <span>{m.name.charAt(0)}</span>}</span>
                <span className="adm-member__body">
                  <strong>{m.name}</strong>
                  <span className="adm-muted">{m.role === 'dj' ? 'DJ' : 'Lumini'}</span>
                  <span className="adm-tags">
                    <Tag ok={Boolean(m.photo)}>poză</Tag>
                    <Tag ok={Boolean(m.video)}>video</Tag>
                    {m.role === 'dj' && <Tag ok={m.mixes.length > 0}>mixuri</Tag>}
                    <Tag ok={Boolean(m.email)}>email</Tag>
                    {!m.visible && <span className="adm-tag adm-tag--off">ascuns pe site</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

function Tag({ ok, children }) {
  return <span className={`adm-tag${ok ? ' adm-tag--ok' : ''}`}>{ok ? `✓ ${children}` : `fără ${children}`}</span>;
}
