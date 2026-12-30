import { requirePanel } from '@/lib/session';
import { ConfirmProvider } from './Confirm';
import UnsavedGuard from './UnsavedGuard';
import PanelBar from './PanelBar';
import { DrawnAt } from './useRefresh';

// Rama panoului: meniul rămâne pe loc când treci de la o pagină la alta; se schimbă doar conținutul.
// Fiecare pagină își verifică și singură sesiunea, fiindcă rama nu se reface la fiecare navigare.
export default async function PanelShell({ zone, children }) {
  const session = await requirePanel(zone);
  return (
    <ConfirmProvider>
      <UnsavedGuard />
      <DrawnAt at={Date.now()} />
      <PanelBar session={session} zone={zone} />
      {children}
    </ConfirmProvider>
  );
}
