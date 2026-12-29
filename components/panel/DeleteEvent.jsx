'use client';

import { useRouter } from 'next/navigation';
import useBase from './useBase';
import useSave from './useSave';
import { useConfirm } from './Confirm';

// Șterge evenimentul cu tot ce ține de el. Cele cu contract nu se șterg: se anulează.
export default function DeleteEvent({ eventId, title }) {
  const router = useRouter();
  const base = useBase();
  const confirm = useConfirm();
  const { state, save } = useSave();

  async function remove() {
    const yes = await confirm({
      title: `Ștergi „${title}”?`,
      body: <p>Dispar și oferta, planificarea, echipamentul și pagina clientului. Nu se poate reface. Dacă doar nu mai are loc, pune-l pe „Anulat”.</p>,
      confirmLabel: 'Șterge evenimentul',
      cancelLabel: 'Îl păstrez',
      danger: true,
    });
    if (yes && (await save(`/api/boss/events/${eventId}`, 'DELETE', undefined, ''))) router.push(`${base}/evenimente`);
  }

  return (
    <>
      <button type="button" className="adm-link adm-link--danger" disabled={state.busy} onClick={remove}>
        Șterge evenimentul
      </button>
      {state.error && <span className="adm-error adm-small">{state.error}</span>}
    </>
  );
}
