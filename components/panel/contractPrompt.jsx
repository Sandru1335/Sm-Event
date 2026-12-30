import { fmtEur, ADVANCE_PERCENT } from '@/lib/money';

// Întrebarea de dinaintea contractului, aceeași din status și din ofertă. `gaps`: câmpurile din template care ar rămâne goale.
export const contractPrompt = ({ total, advance, gaps = [] }) => ({
  title: 'Generezi contractul din ofertă?',
  body: (
    <>
      <p>
        Oferta de {fmtEur(total)} devine contract, cu avans de {ADVANCE_PERCENT}% ({fmtEur(advance)}), iar evenimentul trece pe Confirmat. Oferta o mai poți schimba până când contractul e semnat sau avansul e încasat.
      </p>
      {gaps.length > 0 && <p className="adm-warn">Rămân de completat în contract: {gaps.join(', ')}.</p>}
    </>
  ),
  confirmLabel: 'Generează contractul',
  cancelLabel: 'Renunță',
});
