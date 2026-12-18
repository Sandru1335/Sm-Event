import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/session';
import { getMember, publicMember } from '@/lib/store';
import PanelBar from '@/components/panel/PanelBar';
import MemberEditor from '@/components/panel/MemberEditor';

export const dynamic = 'force-dynamic';

export default async function MemberPage({ params }) {
  const { slug } = await params;
  const session = await requireTeam();
  const member = await getMember(slug);
  if (!member) notFound();

  return (
    <>
      <PanelBar session={session} zone="team" />
      <main className="adm-main">
        <Link href="/echipa" className="adm-back">
          ← Toată echipa
        </Link>
        <h1 className="adm-title">{member.name}</h1>
        <p className="adm-muted adm-lead">Ce schimbi aici apare pe site imediat după salvare.</p>
        <MemberEditor member={{ ...publicMember(member), email: member.email }} />
      </main>
    </>
  );
}
