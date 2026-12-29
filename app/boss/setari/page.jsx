import { requireBoss } from '@/lib/session';
import { zonePassword } from '@/lib/auth';
import SettingsShell from '@/components/views/SettingsShell';
import PasswordSettings from '@/components/panel/PasswordSettings';
import NumberingSettings from '@/components/panel/NumberingSettings';
import PortalSettings from '@/components/panel/PortalSettings';
import { getPortalSettings } from '@/lib/portal';
import AutoMessagesSettings from '@/components/panel/AutoMessagesSettings';
import { getAutoSettings, AUTO_MESSAGES, EDITABLE_TEXTS, DEFAULT_TEXTS } from '@/lib/automessages';
import DepreciationSettings from '@/components/panel/DepreciationSettings';
import EmailSettings from '@/components/panel/EmailSettings';
import GoogleSettings from '@/components/panel/GoogleSettings';
import { getSeries, nextContractNumber } from '@/lib/sales';
import { getDepreciationSettings, depreciationByEquipment } from '@/lib/finance';
import { getEquipment } from '@/lib/warehouse';
import EquipmentPrices from '@/components/panel/EquipmentPrices';
import { mailConfig, getNotifySettings, outboxStatus, siteUrl } from '@/lib/mail';
import { googleStatus } from '@/lib/google';
import { todayInRomania } from '@/lib/dates';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const year = Number(todayInRomania().slice(0, 4));
  const series = await getSeries();
  const [team, boss, next, portal, auto, dep, notify, outbox, google, stock, depBy] = await Promise.all([
    zonePassword('team'),
    zonePassword('boss'),
    nextContractNumber(series, year),
    getPortalSettings(),
    getAutoSettings(),
    getDepreciationSettings(),
    getNotifySettings(),
    outboxStatus(),
    googleStatus(),
    getEquipment({ money: true }),
    depreciationByEquipment(),
  ]);
  const mail = mailConfig();
  const flash =
    sp.google === 'ok'
      ? { ok: 'Contul Google e conectat. Evenimentele intră acum în calendar.' }
      : sp.google === 'eroare'
        ? { error: `Google nu s-a conectat. ${String(sp.motiv || '').slice(0, 200)}` }
        : null;

  return (
    <SettingsShell session={session} zone="boss" current="/setari">
      <div className="adm-cards">
        <PasswordSettings teamSet={Boolean(team)} bossSet={Boolean(boss)} />
        <NumberingSettings series={series} year={year} next={next} />
        <PortalSettings initial={portal} />
        <DepreciationSettings years={dep.years} eventsPerYear={dep.eventsPerYear} />
        <EquipmentPrices items={stock.map((i) => ({ id: i.id, name: i.name, qty: i.qty, purchasePrice: i.purchasePrice, depreciated: depBy[i.id] || 0 }))} />
        <EmailSettings configured={mail.configured} from={mail.from} notify={notify} outbox={outbox} />
        <AutoMessagesSettings initial={auto} messages={AUTO_MESSAGES} editable={EDITABLE_TEXTS} defaults={DEFAULT_TEXTS} ready={mail.configured && Boolean(siteUrl())} />
        <GoogleSettings status={{ ...google, clientId: undefined }} flash={flash} />
      </div>
    </SettingsShell>
  );
}
