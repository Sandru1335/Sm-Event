import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMember, publicMember } from '@/lib/store';
import PanelBar from '@/components/panel/PanelBar';
import PageHead from '@/components/panel/PageHead';
import MemberEditor from '@/components/panel/MemberEditor';

export default async function MemberView({ zone, params }) {
  const { slug } = await params;
  const session = await requirePanel(zone);
  const member = await getMember(slug);
  if (!member) notFound();
  return (
    <>
      <PanelBar session={session} zone={zone} />
      <main className="adm-main">
        <PageHead back={{ href: `${baseOf(zone)}/site`, label: 'Site' }} title={member.name} meta="Ce schimbi aici apare pe site imediat după salvare." />
        <MemberEditor member={{ ...publicMember(member), email: member.email }} />
      </main>
    </>
  );
}
