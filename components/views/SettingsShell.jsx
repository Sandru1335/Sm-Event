import PageHead from '@/components/panel/PageHead';
import SettingsNav from '@/components/panel/SettingsNav';

// Rama paginilor de Setări: titlul și filele.
export default function SettingsShell({ zone, current, lead, children }) {
  return (
    <main className="adm-main">
      <PageHead title="Setări" />
      <SettingsNav zone={zone} current={current} />
      {lead && <p className="adm-muted adm-lead">{lead}</p>}
      {children}
    </main>
  );
}
