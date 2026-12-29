// Boss-ul și echipa au aceleași ecrane, fiecare sub adresa zonei lui. Doar Bani și patru file din Setări (Firma, Mesaje, Amortizare, Parole și Google) sunt numai ale boss-ului.
export const baseOf = (zone) => (zone === 'boss' ? '/boss' : '/echipa');
