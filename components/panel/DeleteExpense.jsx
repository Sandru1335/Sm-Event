'use client';

import useRefresh from './useRefresh';
import Icon from '@/components/Icon';
import useSave from './useSave';
import { useConfirm } from './Confirm';

// Șterge o cheltuială trecută greșit. `what`: „Combustibil, 120 €”.
export default function DeleteExpense({ id, what }) {
  const refresh = useRefresh();
  const confirm = useConfirm();
  const { state, save } = useSave();

  async function go() {
    const yes = await confirm({ title: `Ștergi cheltuiala?`, body: <p>{what}. Nu se poate reface.</p>, confirmLabel: 'Șterge cheltuiala', cancelLabel: 'O păstrez', danger: true });
    if (yes && (await save(`/api/boss/expenses/${id}`, 'DELETE', undefined, ''))) refresh();
  }

  return (
    <button type="button" className="adm-x" disabled={state.busy} onClick={go} aria-label={`Șterge ${what}`} title={state.error || 'Șterge'}>
      <Icon name="x" />
    </button>
  );
}
