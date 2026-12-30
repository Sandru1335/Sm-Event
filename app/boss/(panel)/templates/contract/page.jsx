import { requireBoss } from '@/lib/session';
import { getTemplates } from '@/lib/templateStore';
import SettingsShell from '@/components/views/SettingsShell';
import ContractTemplate from '@/components/panel/ContractTemplate';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireBoss();
  const { contract } = await getTemplates();
  return (
    <SettingsShell zone="boss" current="/templates/contract" lead="Clauzele fiecărui contract nou. Datele clientului, serviciile și sumele vin din ofertă. Dă-l la citit unui avocat înainte să-l folosești.">
      <ContractTemplate clauses={contract.clauses} />
    </SettingsShell>
  );
}
