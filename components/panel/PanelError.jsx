'use client';

import { useEffect } from 'react';

// O pagină din panou n-a putut fi citită (baza sau internetul). Meniul rămâne, iar butonul o cere din nou.
export default function PanelError({ error, reset }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="adm-main">
      <div className="adm-card adm-empty">
        <h1 className="adm-title">Pagina nu s-a încărcat</h1>
        <p className="adm-muted">De obicei e o întrerupere de o clipă. Ce ai salvat e la locul lui.</p>
        <button type="button" className="btn btn--small" onClick={reset}>
          Încearcă din nou
        </button>
      </div>
    </main>
  );
}
