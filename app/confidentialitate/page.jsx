// Politica de confidențialitate (GDPR). Descrie exact ce face aplicația; dacă se schimbă ceva în cod, se schimbă și aici.
import { getCompany } from '@/lib/portal';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Confidențialitate | Sound Masters Events',
  description: 'Ce date strângem prin site, de ce, cât timp le păstrăm și cum ne ceri să le ștergem.',
  alternates: { canonical: '/confidentialitate' },
};

export default async function Privacy() {
  const company = await getCompany();
  const who = [company.legalName || company.name, company.cui && `CUI ${company.cui}`, company.address || company.city].filter(Boolean).join(', ');
  const mail = <a href={`mailto:${company.email}`}>{company.email}</a>;
  return (
    <>
      <Nav base="/" />
      <main className="legal">
        <h1 className="section-heading">Confidențialitate</h1>
        <p className="legal__lead">Luăm doar ce ne trebuie ca să-ți răspundem și să organizăm evenimentul. Nu vindem date și nu folosim programe de urmărire pe site.</p>

        <h2>Cine suntem</h2>
        <p>
          {who}. Ne scrii la {mail}
          {company.phone && ` sau ne suni la ${company.phone}`}.
        </p>

        <h2>Ce date strângem</h2>
        <ul>
          <li>
            <strong>Formularul „Hai să ne cunoaștem”:</strong> numele, telefonul, emailul (dacă îl scrii) și când preferi să te sunăm.
          </li>
          <li>
            <strong>Oferta și contractul:</strong> datele evenimentului, serviciile alese, prețul și plățile.
          </li>
          <li>
            <strong>Planificarea dinainte de eveniment:</strong> programul serii, piesele dorite și cele de evitat, detaliile despre sală și persoanele de contact pe care ni le dai.
          </li>
          <li>
            <strong>Pagina ta de client:</strong> când ai deschis-o ultima dată, ca să știm că oferta a ajuns la tine.
          </li>
          <li>
            <strong>Date tehnice:</strong> adresa IP, ținută cel mult o oră în memoria serverului, ca să oprim trimiterile automate. Nu o salvăm lângă cererea ta. Dacă cineva greșește parola la intrarea echipei, păstrăm adresa 30 de zile.
          </li>
        </ul>

        <h2>De ce</h2>
        <p>
          Ca să-ți răspundem, să-ți facem oferta, să încheiem contractul și să pregătim evenimentul. Temeiul legal: pașii făcuți la cererea ta înainte de contract, apoi executarea contractului. Contractele le păstrăm și
          pentru că așa cere legea contabilității.
        </p>

        <h2>Cine le vede</h2>
        <p>Echipa Sound Masters: cei care vorbesc cu tine și cei care vin la eveniment. Nu le dăm altcuiva, în afară de firmele care ne țin aplicația:</p>
        <ul>
          <li>Vercel (site-ul) și Neon (baza de date), pe servere din Frankfurt, în Uniunea Europeană;</li>
          <li>furnizorul nostru de email, pentru mesajele pe care ți le trimitem;</li>
          <li>Google: în calendarul firmei intră data, locul, echipa și numele tău, în Google Drive stă copia de siguranță a bazei de date, iar adresa sălii o căutăm cu Google Maps;</li>
          <li>WhatsApp, când îți trimitem de acolo oferta sau contractul.</li>
        </ul>

        <h2>Cât timp le păstrăm</h2>
        <ul>
          <li>Cererile care nu devin contract se șterg automat după 2 ani de la ultima schimbare.</li>
          <li>Contractele și datele evenimentului se păstrează cât cere legea contabilității.</li>
          <li>Copiile de siguranță se rotesc: rămân ultimele 30.</li>
        </ul>

        <h2>Drepturile tale</h2>
        <p>
          Poți cere să vezi ce date avem despre tine, să le corectăm, să le ștergem, să le folosim mai puțin sau să ți le dăm într-un fișier. Scrie-ne la {mail} și răspundem în cel mult o lună. Dacă nu ești mulțumit, poți face
          plângere la ANSPDCP (<a href="https://www.dataprotection.ro">dataprotection.ro</a>).
        </p>

        <h2>Cookie-uri și servicii externe</h2>
        <ul>
          <li>Site-ul nu pune cookie-uri vizitatorilor. Singurul cookie e cel de autentificare din zona echipei.</li>
          <li>Mixurile DJ-ilor vin de la SoundCloud, Mixcloud sau YouTube. Playerul se încarcă doar după ce apeși play, iar abia atunci serviciul respectiv poate pune cookie-uri.</li>
        </ul>

        <p className="legal__date">Ultima actualizare: 29 decembrie 2026.</p>
      </main>
      <Footer company={company} />
    </>
  );
}
