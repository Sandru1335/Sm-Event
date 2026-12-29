'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

// „Am sunat”: cererea nouă iese din „De sunat” și trece la pasul următor.
export default function CalledButton({ eventId, name }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn--small btn--ghost"
      disabled={busy}
      aria-label={`Am sunat: ${name}`}
      onClick={async () => {
        setBusy(true);
        const j = await api(`/api/boss/events/${eventId}`, 'PATCH', { called: true });
        if (!j.error) router.refresh();
        setBusy(false);
      }}
    >
      Am sunat
    </button>
  );
}
