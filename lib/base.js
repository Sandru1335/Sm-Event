// Boss-ul și echipa au aceleași ecrane, fiecare sub adresa zonei lui. Doar Bani și Setări → General sunt numai ale boss-ului.
export const baseOf = (zone) => (zone === 'boss' ? '/boss' : '/echipa');
