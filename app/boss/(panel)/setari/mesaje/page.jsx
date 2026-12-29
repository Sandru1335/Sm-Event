import { requireBoss } from '@/lib/session';
import { getAutoSettings, AUTO_MESSAGES, EDITABLE_TEXTS, DEFAULT_TEXTS } from '@/lib/automessages';
import { mailConfig, getNotifySettings, outboxStatus } from '@/lib/mail';
import SettingsShell from '@/components/views/SettingsShell';
import MessageSettings from '@/components/panel/MessageSettings';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireBoss();
  const [auto, notify, outbox] = await Promise.all([getAutoSettings(), getNotifySettings(), outboxStatus()]);
  const { configured, from } = mailConfig();
  return (
    <SettingsShell zone="boss" current="/setari/mesaje">
      <MessageSettings notify={notify} auto={auto} messages={AUTO_MESSAGES} editable={EDITABLE_TEXTS} defaults={DEFAULT_TEXTS} mail={{ configured, from }} outbox={outbox} />
    </SettingsShell>
  );
}
