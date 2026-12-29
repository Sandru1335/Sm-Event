import PanelShell from '@/components/panel/PanelShell';

export default function Layout({ children }) {
  return <PanelShell zone="boss">{children}</PanelShell>;
}
