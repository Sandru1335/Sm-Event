import { getPublicSite } from '@/lib/store';
import Nav from '@/components/Nav';
import Hero from '@/components/Hero';
import Statement from '@/components/Statement';
import Team from '@/components/Team';
import Showreel from '@/components/Showreel';
import Faq from '@/components/Faq';
import Contact from '@/components/Contact';
import Footer from '@/components/Footer';
import { eventTypes } from '@/lib/content';
import { getCompany } from '@/lib/portal';
import { siteUrl } from '@/lib/mail';

// Conținutul se citește la fiecare cerere, ca modificările din /echipa și /boss să apară imediat.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const [{ media, members }, company] = await Promise.all([getPublicSite(), getCompany()]);

  return (
    <>
      <Nav />
      <main>
        <Hero media={media} />
        <Statement />
        <Team members={members} />
        <Showreel media={media} />
        <Faq />
        <Contact />
      </main>
      <Footer company={company} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(businessLd(members, company)).replace(/</g, '\\u003c') }} />
    </>
  );
}

// Date structurate pentru Google: firma, zona, contactul și echipa.
function businessLd(members, company) {
  const url = siteUrl();
  const sameAs = company.socials.map((s) => s.href);
  return {
    '@context': 'https://schema.org',
    '@type': 'EntertainmentBusiness',
    name: company.name,
    ...(url ? { url, image: `${url}/posters/intro.jpg` } : {}),
    description: 'DJ, sunet și lumini pentru baluri, nunți, petreceri și evenimente corporate în Timișoara.',
    email: company.email,
    ...(company.phone ? { telephone: company.phone } : {}),
    address: { '@type': 'PostalAddress', ...(company.address ? { streetAddress: company.address } : {}), addressLocality: 'Timișoara', addressCountry: 'RO' },
    areaServed: 'Timișoara',
    knowsAbout: eventTypes,
    ...(sameAs.length ? { sameAs } : {}),
    employee: members.map((m) => ({ '@type': 'Person', name: m.name, jobTitle: m.role === 'dj' ? 'DJ' : 'Lumini' })),
  };
}
