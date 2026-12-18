import { redirect } from 'next/navigation';
import { currentSession } from '@/lib/session';
import { canAccess } from '@/lib/auth';
import { getMembers } from '@/lib/store';
import ActorPicker from '@/components/panel/ActorPicker';

export const dynamic = 'force-dynamic';

export default async function WhoAreYou() {
  const session = await currentSession();
  if (!canAccess(session, 'team')) redirect('/echipa/intra');
  const members = (await getMembers()).map(({ slug, name, role, photo, poster }) => ({ slug, name, role, photo, poster }));

  return (
    <main className="adm-login">
      <div className="adm-login__box adm-login__box--wide">
        <p className="adm-brand">
          Sound Masters <span>echipa</span>
        </p>
        <h1 className="adm-title">Cine ești?</h1>
        <p className="adm-muted adm-lead">Numele apare în jurnal lângă fiecare schimbare. Îl poți schimba oricând din bara de sus.</p>
        <ActorPicker members={members} current={session.actor} />
      </div>
    </main>
  );
}
