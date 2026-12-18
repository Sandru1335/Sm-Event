// Textele fixe ale site-ului. Profilurile DJ-ilor, pozele și video-urile se schimbă din /echipa și /boss.

export const contact = {
  city: 'Timișoara, România',
  phone: '+40 XXX XXX XXX', // TODO: numărul real
  email: 'contact@soundmasterstm.ro',
  socials: [
    { label: 'Instagram', href: '#' }, // TODO: link-uri reale
    { label: 'Facebook', href: '#' },
    { label: 'TikTok', href: '#' },
  ],
};

// Datele firmei pentru pagina de confidențialitate. TODO: denumirea legală, CUI și adresa reale.
export const company = {
  name: 'Sound Masters Events',
  legalName: '', // ex. SOUND MASTERS EVENTS SRL
  cui: '',
  address: '',
};

export const hero = {
  line: 'DJ, sunet și lumini pentru baluri, nunți și petreceri în Timișoara.',
};

// Ce facem: trei cuvinte mari care intră pe rând la scroll.
export const statement = {
  kicker: 'Ce facem',
  items: [
    {
      word: 'DJ',
      line: 'Un DJ care urmărește sala toată seara și schimbă piesa când ringul o cere.',
      points: ['Baluri, nunți și club', 'Scenă, truss și LED wall', 'Concerte live'],
    },
    {
      word: 'Sunet',
      line: 'Reglat pentru sala ta, ca să se audă la fel la ring și la ultima masă.',
      points: ['Săli și exterior', 'Microfoane pentru discursuri și trupe', 'Inginer de sunet toată seara'],
    },
    {
      word: 'Lumini',
      line: 'Show programat pe momentele serii, de la intrare până la ultimul dans.',
      points: ['Moving heads, LED și laser', 'Fum', 'Lumini de ambient'],
    },
  ],
  outro: 'Montăm, cântăm și strângem tot. Voi doar dansați.',
};

export const crew = {
  heading: 'Meet the team',
  text: 'Oamenii care vin la evenimentul tău. Ascultă-le mixurile și vezi cu cine ți-ar plăcea să lucrezi.',
  roles: { dj: 'DJ', lights: 'Lumini' },
};

export const showreel = {
  heading: 'O seară cu noi, filmată de pe ring',
  text: 'Filmări de la evenimentele noastre.',
  soundPrompt: 'Pornește sunetul pentru experiența completă.',
  soundOn: 'Pornește sunetul',
  soundOff: 'Oprește sunetul',
  later: 'Nu acum',
};

export const eventTypes = ['Baluri', 'Nunți', 'Petreceri private', 'Corporate', 'Festivaluri', 'Lansări', 'Concerte'];

export const faq = {
  heading: 'Întrebări înainte de întâlnire',
  items: [
    {
      q: 'Cum începem?',
      a: 'Ne lași numărul în formularul de jos. Te sunăm și stabilim o întâlnire de 30-40 de minute, la noi sau online. E gratuită. După ea îți trimitem oferta.',
    },
    {
      q: 'Cu cât timp înainte să vă contactez?',
      a: 'Cât mai devreme. Sâmbetele din sezonul de baluri și nunți se ocupă primele.',
    },
    {
      q: 'Aduceți echipamentul vostru?',
      a: 'Da. Sunetul, luminile și mixerul sunt ale noastre. Le montăm înainte să vină invitații. Trebuie doar să ne spui unde avem curent și de la ce oră putem intra în sală.',
    },
    {
      q: 'Putem cere anumite piese?',
      a: 'Da. Trimite-ne piesele pe care le vrei și pe cele pe care nu vrei să le auzi. DJ-ul le folosește ca reper. Restul serii îl construiește după ce vede ringul.',
    },
    {
      q: 'Cât costă?',
      a: 'Depinde de sală, de numărul de invitați și de ce ai nevoie: doar DJ sau și sunet, lumini și scenă. Discutăm la întâlnire și primești o ofertă pentru evenimentul tău.',
    },
  ],
};

// Scopul paginii: formularul „Hai să ne cunoaștem”. Din el programăm întâlnirea de consultanță.
export const meet = {
  cta: 'Hai să ne cunoaștem',
  heading: 'Hai să ne cunoaștem',
  text: 'Lasă-ne un număr. Te sunăm, ne vedem gratuit 30\u201140 de minute și primești oferta.',
  sent: 'Mulțumim! Te sunăm în curând.',
};
