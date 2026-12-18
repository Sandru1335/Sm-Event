import { redirect } from 'next/navigation';
import { currentSession } from '@/lib/session';
import { canAccess, zonePassword } from '@/lib/auth';
import PasswordForm from '@/components/panel/PasswordForm';

export const dynamic = 'force-dynamic';

export default async function BossLogin() {
  if (canAccess(await currentSession(), 'boss')) redirect('/boss');
  const noPassword = !(await zonePassword('boss'));
  const dev = process.env.NODE_ENV !== 'production';

  return (
    <main className="adm-login">
      <div className="adm-login__box">
        <p className="adm-brand">
          Sound Masters <span>boss</span>
        </p>
        <h1 className="adm-title">Intră</h1>
        <PasswordForm zone="boss" noPassword={noPassword && dev} />
        {noPassword && dev && (
          <p className="adm-note">
            Parola boss-ului nu e setată, așa că intri fără ea. Setează parolele din Setări înainte de publicare.
          </p>
        )}
      </div>
    </main>
  );
}
