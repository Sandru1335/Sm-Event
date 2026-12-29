import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMember, publicMember } from '@/lib/store';
import PageHead from '@/components/panel/PageHead';
import MemberEditor from '@/components/panel/MemberEditor';

export default async function MemberView({ zone, params }) {
  const { slug } = await params;
  await requirePanel(zone);
  const member = await getMember(slug);
  if (!member) notFound();
  return (
    <main className="adm-main">
      <PageHead back={{ href: `${baseOf(zone)}/site`, label: 'Site' }} title={member.name} />
      <MemberEditor member={{ ...publicMember(member), email: member.email }} />
    </main>
  );
}
