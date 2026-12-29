'use client';

import { useEffect } from 'react';

// Ceva n-a mers la citirea paginii (de obicei o întrerupere de o clipă).
export default function ErrorPage({ error, reset }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="lost">
      <h1 className="section-heading">N-a mers</h1>
      <p>Pagina nu s-a încărcat. De obicei e o întrerupere de o clipă.</p>
      <button type="button" className="btn" onClick={reset}>
        Încearcă din nou
      </button>
    </main>
  );
}
