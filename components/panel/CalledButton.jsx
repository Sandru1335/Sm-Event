'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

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
        const res = await fetch(`/api/boss/events/${eventId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ called: true }) });
        if (res.ok) router.refresh();
        setBusy(false);
      }}
    >
      Am sunat
    </button>
  );
}
