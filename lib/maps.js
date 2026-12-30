// Deschide navigația: pe telefon aplicația Google Maps, pe calculator site-ul.
export const mapsLink = (location, address = '') => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([location, address].filter(Boolean).join(', '))}`;
