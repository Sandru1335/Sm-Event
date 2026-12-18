import { redirect } from 'next/navigation';
import { currentSession } from '@/lib/session';
import { canAccess, zonePassword } from '@/lib/auth';
import PasswordForm from '@/components/panel/PasswordForm';

export const dynamic = 'force-dynamic';

export default async function TeamLogin() {
  if (canAccess(await currentSession(), 'team')) redirect('/echipa');
  const noPassword = !(await zonePassword('team'));
  const dev = process.env.NODE_ENV !== 'production';

  return (
    <main className="adm-login">
      <div className="adm-login__box">
        <p className="adm-brand">
          Sound Masters <span>echipa</span>
        </p>
        <h1 className="adm-title">Intră</h1>
        <p className="adm-muted">Parola echipei, aceeași pentru toți.</p>
        <PasswordForm zone="team" noPassword={noPassword && dev} />
        {noPassword && dev && (
          <p className="adm-note">Parola echipei nu e setată, așa că intri fără ea. Pe site-ul publicat parola e obligatorie.</p>
        )}
      </div>
    </main>
  );
}
