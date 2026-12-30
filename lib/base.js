// Boss-ul și echipa au aceleași ecrane, fiecare sub adresa zonei lui. Doar Contractele, Contabilitatea și câteva file din Setări (template-urile, Firma, Mesaje, Amortizare, Parole și Google) sunt numai ale boss-ului.
export const baseOf = (zone) => (zone === 'boss' ? '/boss' : '/echipa');
