// Politica de confidențialitate (GDPR). Descrie exact ce face aplicația; dacă se schimbă ceva în cod, se schimbă și aici.
import { company, contact } from '@/lib/content';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Confidențialitate | Sound Masters Events',
  description: 'Ce date strângem prin site, de ce, cât timp le păstrăm și cum ne ceri să le ștergem.',
  alternates: { canonical: '/confidentialitate' },
};

export default function Privacy() {
  const who = [company.legalName || company.name, company.cui && `CUI ${company.cui}`, company.address].filter(Boolean).join(', ');
  return (
    <>
      <Nav base="/" />
      <main className="legal">
        <h1 className="section-heading">Confidențialitate</h1>
        <p className="legal__lead">Pe scurt: luăm doar ce ne trebuie ca să-ți răspundem și să organizăm evenimentul. Nu vindem date, nu facem reclame pe baza lor și nu folosim programe de urmărire pe site.</p>

        <h2>Cine suntem</h2>
        <p>
          {who}. Ne scrii la <a href={`mailto:${contact.email}`}>{contact.email}</a>
          {!contact.phone.includes('X') && ` sau ne suni la ${contact.phone}`}.
        </p>

        <h2>Ce date strângem</h2>
        <ul>
          <li>
            <strong>Formularul „Hai să ne cunoaștem”:</strong> numele, telefonul, emailul (dacă îl scrii) și când preferi să te sunăm.
          </li>
          <li>
            <strong>Oferta și contractul:</strong> serviciile alese, prețul și avansul.
          </li>
          <li>
            <strong>Planificarea dinainte de eveniment:</strong> programul serii, piesele dorite și pe cele de evitat, detaliile despre sală și persoanele de contact pe care ni le dai.
          </li>
          <li>
            <strong>Date tehnice:</strong> adresa IP, ținută cel mult o oră în memoria serverului, ca să oprim trimiterile automate (spam). Nu o salvăm lângă cererea ta.
          </li>
        </ul>

        <h2>De ce</h2>
        <p>Ca să-ți răspundem, să-ți facem oferta, să încheiem contractul și să pregătim evenimentul. Temeiul legal: pașii făcuți la cererea ta înainte de contract, apoi executarea contractului. Contractele le păstrăm și pentru că așa cere legea contabilității.</p>

        <h2>Cine le vede</h2>
        <p>Boss-ul vede tot. DJ-ii și tehnicienii văd doar ce le trebuie la eveniment: data, locul, programul, muzica dorită și un telefon de contact. Prețurile nu le văd.</p>
        <p>Datele stau pe serverul nostru. Emailurile pleacă prin furnizorul nostru de email. Dacă folosim Google Calendar și Google Drive, în calendar ajung data, locul, echipa și numele tău, iar în Drive ajunge copia de siguranță a bazei de date. Nu dăm datele altcuiva.</p>

        <h2>Cât timp le păstrăm</h2>
        <ul>
          <li>Cererile care nu devin contract se șterg automat după 2 ani de la ultima schimbare.</li>
          <li>Contractele și datele evenimentului se păstrează cât cere legea contabilității.</li>
          <li>Copiile de siguranță se rotesc: rămân ultimele 30.</li>
        </ul>

        <h2>Drepturile tale</h2>
        <p>
          Poți cere să vezi ce date avem despre tine, să le corectăm, să le ștergem, să le folosim mai puțin sau să ți le dăm într-un fișier. Scrie-ne la <a href={`mailto:${contact.email}`}>{contact.email}</a> și răspundem în cel mult o lună. Dacă nu ești mulțumit, poți face plângere la ANSPDCP (
          <a href="https://www.dataprotection.ro" target="_blank" rel="noopener noreferrer">
            dataprotection.ro
          </a>
          ).
        </p>

        <h2>Cookie-uri și servicii externe</h2>
        <ul>
          <li>Site-ul nu pune cookie-uri vizitatorilor. Singurul cookie e cel de autentificare din zona echipei.</li>
          <li>Literele site-ului se încarcă de la Google Fonts, deci Google vede adresa IP a vizitatorului.</li>
          <li>Mixurile DJ-ilor de pe prima pagină vin de la SoundCloud, Mixcloud sau YouTube. Playerul se încarcă doar după ce apeși play. Abia atunci serviciul respectiv poate pune cookie-uri.</li>
        </ul>

        <p className="legal__date">Ultima actualizare: decembrie 2026.</p>
      </main>
      <Footer />
    </>
  );
}
