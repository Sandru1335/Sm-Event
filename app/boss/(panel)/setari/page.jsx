import { requireBoss } from '@/lib/session';
import { zonePassword } from '@/lib/auth';
import { getSetting } from '@/lib/store';
import { ZONES } from '@/lib/password';
import { googleStatus } from '@/lib/google';
import SettingsShell from '@/components/views/SettingsShell';
import PasswordSettings from '@/components/panel/PasswordSettings';
import GoogleSettings from '@/components/panel/GoogleSettings';

export const dynamic = 'force-dynamic';

// Parolele, contul Google și copia de siguranță.
export default async function Page({ searchParams }) {
  await requireBoss();
  const sp = (await searchParams) || {};
  const [team, boss, bossNow, google] = await Promise.all([getSetting(ZONES.team.setting), getSetting(ZONES.boss.setting), zonePassword('boss'), googleStatus()]);
  const flash =
    sp.google === 'ok'
      ? { ok: 'Contul Google e conectat. Evenimentele intră acum în calendar.' }
      : sp.google === 'eroare'
        ? { error: `Google nu s-a conectat. ${String(sp.motiv || '').slice(0, 200)}` }
        : null;

  return (
    <SettingsShell zone="boss" current="/setari">
      <div className="adm-split">
        <PasswordSettings teamFirst={!team} bossFirst={!boss} bossSet={Boolean(bossNow)} />
        <GoogleSettings status={{ ...google, clientId: undefined }} flash={flash} />
      </div>
    </SettingsShell>
  );
}
