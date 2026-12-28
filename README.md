# Sound Masters: site și aplicația firmei (Next.js)

## Pornire

```bash
cd web
npm install
npm run dev
```

- Site: http://localhost:3000
- Echipa: http://localhost:3000/echipa
- Boss: http://localhost:3000/boss

Ai nevoie de Node 22.13 sau mai nou.

## Cele patru adrese

| Adresă | Cine | Ce face |
|---|---|---|
| `/` | clienții | O singură pagină: ce facem, echipa cu tot ce ține de fiecare DJ (mixuri incluse), întrebări și formularul „Hai să ne cunoaștem”. |
| `/echipa` | DJ-ii și Răzvan, cu parola echipei | După parolă, fiecare alege cine e. Își schimbă textul, poza, video-ul, emailul și mixurile, vede evenimentele și depozitul. Nu vede bani și nici cereri. |
| `/boss` | doar boss-ul, cu parola boss | Cinci meniuri: Acasă, Evenimente, Calendar, Bani, Setări (cu Pachete și Site). Cu parola boss nu intri în `/echipa`, iar cu cea a echipei nu intri în `/boss`. |
| `/confidentialitate` | oricine | Politica de confidențialitate (GDPR). |
| `/client/…` | clientul, din linkul primit | Pagina lui: oferta (fără onorariul DJ-ului), contractul după ce confirmăm noi oferta, plățile cu IBAN-ul, planificarea serii și echipa care vine. Linkurile vechi `/oferta/…` și `/chestionar/…` duc aici. |

## Evenimente: de la „Hai să ne cunoaștem” la seara evenimentului

Fiecare eveniment are o fișă (`/boss/clienti/…`, „Fișa evenimentului”) cu filele **Detalii eveniment** (titlul, data, orele, locul, numărul de invitați, contactul cu telefon obligatoriu, cine merge, ce se încarcă), Ofertă și contract, Planificare, Bani și Notițe (ale tale). Lângă: statusul, întâlnirea cu clientul și ștergerea. În meniul **Evenimente** (`/boss/clienti`) stau toate într-o listă: data, titlul, contactul, echipa și **statusul**, pe care îl schimbi direct din rând. Întâi cele care urmează, apoi cele fără dată; cele trecute, la cerere. Filtrezi pe status și cauți după nume sau telefon. **„+ Eveniment nou”** cere titlul și telefonul (data poate veni după) și te duce în Detalii eveniment; cu data pusă apare și în calendar, unde se poate face și direct.

| Status | Când |
| --- | --- |
| Neconfirmat | Implicit: cererea de pe site, sau evenimentul pus în calendar fără să alegi altceva |
| Confirmat | Îl alegi tu (la creare sau după), sau se pune singur când confirmi oferta și se face contractul |
| Terminat | Singur, a doua zi după un eveniment confirmat (sau îl alegi tu). Atunci se scade definitiv amortizarea |
| Anulat | Îl alegi tu, sau se pune singur când anulezi contractul |

În calendar, culoarea spune statusul: verde confirmat, galben neconfirmat, gri terminat, roșu anulat. Oamenii n-au culori proprii. Datele evenimentului (titlu, dată, ore, loc, contact, echipă) se schimbă într-un singur loc, la „Eveniment” pe fișă; se copiază singure pe contract și pe partea clientului. Titlul spune și ce eveniment e („Nuntă Ana și Mihai”); de acolo se alege șablonul planului serii.

1. **Formularul de pe site** cere numele, telefonul, emailul (opțional) și când îi putem suna.
2. **Oferta**: de pe fișă apeși „Fă oferta”. Alegi pachetele, prețul pentru clientul respectiv, reducerea, DJ-ul și onorariul lui (intern). Avansul e mereu 30% din total și nu se schimbă din ofertă. „Trimite pe WhatsApp” trimite linkul paginii clientului.
3. **Contractul**: oferta o confirmăm doar noi, nu clientul. După ce vorbești cu el, apeși „Confirmă oferta” în editorul ofertei: se face contractul, cu numărul următor (`SM-CTR-2026/001`) și avansul de 30%, iar evenimentul trece la „Confirmat”. Clientul vede pe pagina lui oferta, apoi contractul și plățile; nu are de apăsat nimic. Pe fișă, la „Ofertă și contract”, bifezi avansul și restul când vezi banii. „Rezumatul de printat” e foaia pentru PDF.
4. **Evenimentul** există de la cerere (neconfirmat); contractul îl confirmă. Pe fișă, la „Detalii eveniment”, pui orele, adresa și cine merge. Clientul completează planificarea pe pagina lui. La „Bani” vezi venitul, onorariile și cheltuielile.
**Pagina clientului** are un singur link, trimis din cardul „Pagina clientului” de pe fișă. Clientul vede doar filele la care a ajuns: Oferta, Contract, Plăți (avansul și restul, cu termenele și IBAN-ul), Planificare și Echipa ta (DJ-ul, cu poza și textul din profil). Se deschide singură la pasul următor. Datele de plată, termenele și textul contractului se pun în Setări, la „Pagina clientului”. Textul contractului trebuie verificat cu un avocat.

5. **Evenimente noi** (un club, un festival, un client care a sunat): din Calendar, apăsând pe o zi sau pe o oră liberă (sau „+ Eveniment”, sau tasta N). Le pune oricine, boss sau echipă. Primesc și ele fișă. Le poate șterge oricine, din fereastra evenimentului; cele cu contract nu se șterg, se pun pe „Anulat”.

**Acasă** (`/boss`) arată ce ai de făcut azi: pe cine suni (cererile de pe site), întâlnirile de azi, ofertele trimise de mai mult de 3 zile, avansurile de verificat, planificările necompletate cu o lună înainte, plata finală cu o săptămână înainte de eveniment. Dedesubt, evenimentele confirmate ale săptămânii și cifrele anului. Jurnalul schimbărilor nu mai e pe Acasă.

**Calendar** (`/boss/calendar` pentru boss, `/echipa/evenimente` pentru echipă). E programatorul din aplicația clinicii, luat aproape la fel (react-big-calendar):

- Bara de sus: „Astăzi”, săgețile, titlul pe care apeși ca să sari la orice zi. Acolo, apăsând pe lună, alegi luna și anul. Vederile sunt **Zi**, **Săptămână**, **Lună** și **Listă**, plus opțiunile de afișare (densitate, anulatele) și ecranul mare. Legenda culorilor stă lângă filtrul pe oameni.
- **Zi** are câte o coloană pe om, cu orele pe verticală. Evenimentele de noapte trec de miezul nopții. Boss-ul mai are coloana Întâlniri.
- **Eveniment nou:** apeși pe o zi (în Lună) sau pe o oră liberă (în Zi și Săptămână) și se deschide direct formularul, lângă ziua aleasă, iar blocul se vede în grilă cât scrii. Fără oră aleasă, pornește la 17:00. Orele se aleg dintr-o listă, din 30 în 30 de minute; sfârșitul se mută cu începutul. Statusul pornește pe Neconfirmat; alegi Confirmat dacă e sigur. Telefonul se verifică pe loc și se scrie la fel peste tot (0722 123 456).
- Boss-ul mută un eveniment trăgându-l (altă oră, altă zi, alt om) și îl lungește de margine. Dacă se suprapune cu altceva, întreabă înainte.
- Filtrul pe oameni: „Toți”, „Doar eu” (la echipă) și „Fără echipă” (boss).
- Apeși pe un eveniment: statusul, ora, locul, contactul, echipa, drumul spre fișă și „Șterge”.
- „Cine e liber” colorează seara liberă a fiecărui om; „Următoarea sâmbătă liberă” sare la prima sâmbătă cu oamenii aleși liberi.
- **Zilele în care nu poți** le pune fiecare om din calendar: trage peste mai multe zile, sau „Nu pot” (în bară sau în fereastra evenimentului nou, „Nu pot în ziua asta”). Apeși pe „nu poate” al tău ca să-l scoți. Le văd toți, în gri.
- Tastele: T azi, ← → înapoi/înainte, D zi, W săptămână, M lună, L listă, N nou, Esc închide.
- Pe telefon, ziua arată un om odată (glisezi între ei). Vederea, densitatea, oamenii aleși și anulatele se țin minte în browser.

## Echipa la evenimente

- Echipa vede evenimentul în `/echipa/evenimente`: datele, ce vrea clientul și ce se încarcă. Fără sume și fără contract.
- Fișa A4 pentru DJ adună tot pe o foaie: orele, locul, contactele, echipa, răspunsurile clientului și încărcarea.
- **Programul și muzica:** clientul le completează pe pagina lui, la Planificare. Pornește de la momentele tipului de eveniment (la nuntă: sosirea invitaților, intrarea mirilor, primul dans, dansul cu părinții, tortul, buchetul, ring). Le mută cu săgețile, pune ora dacă o știe, ce vrea și piesele, câte una pe rând (nume sau link Spotify/YouTube), cel mult câte permite momentul. Mai sunt „Nu cântați” și „Ce se ascultă la voi”. Cu 7 zile înainte planul se blochează pentru client; echipa îl schimbă oricând, din pagina evenimentului, unde are și notițele DJ-ului (clientul nu le vede). Tot planul apare pe fișa A4.
- **Pregătire:** o listă fixă (prelungitoare, bandă, lanterne...) cu bife pe pagina fiecărui eveniment și pe fișa A4.
- **Setări → Seara:** momentele de pornire pe tip de eveniment, cu limita de piese, cu câte zile înainte se blochează planul și lista de pregătire.
- **Tipul evenimentului** se scrie liber: nuntă, botez, lansare de carte. Planul serii pornește de la șablonul găsit după cuvinte („Nunta Ana și Mihai” ia momentele de la Nunți, „Bal de absolvire” pe cele de la Baluri). Ce nu se potrivește ia șablonul Altele.
- **Locația** primește sugestii din Google Maps pe măsură ce scrii (pe fișa clientului, la eveniment și la evenimentul nou). Alegi o sugestie și se completează și adresa. Fără cheia `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` rămâne un câmp de text obișnuit. Cheia vine din Google Cloud, cu **Places API (New)** pornit; restrânge-o la domeniul site-ului. Pagina clientului (chestionarul) are adresa fără Google, ca să nu pună cookie-uri fără acord.
- **Echipa la eveniment** e doar lista de oameni. Pe pagina clientului, la „Echipa ta”, apare ce scrie în profilul fiecăruia (DJ sau Lumini).
- **Zile în care nu poți:** fiecare își pune zilele din calendar, cu un motiv dacă vrea. Când boss-ul alege echipa, lângă cine nu poate sau e deja la alt eveniment în aceeași zi apare un punct portocaliu și motivul. La ofertă, la fel pentru DJ.
- Contract anulat înseamnă eveniment anulat. Dacă reactivezi contractul, evenimentul revine la „confirmat”.
- **Google Calendar** primește doar evenimentele confirmate; cele neconfirmate și anulate nu trimit invitații.

## Depozit

- **Depozit** (`/echipa/depozit`): fiecare echipament cu câte bucăți aveți și unde stă. Îl adaugă oricine din echipă. Prețul de achiziție îl pune boss-ul din Setări.
- **Încărcare**: pe pagina evenimentului alegi ce pleacă din depozit. Lista arată câte bucăți sunt libere în ziua aceea. Bifezi „în dubă” la încărcare și „înapoi” după eveniment.

## Bani (doar boss-ul)

- **Pe eveniment** (secțiunea „Bani” de pe pagina evenimentului, pe care echipa nu o vede): venit, onorarii, cheltuieli, amortizare și profit.
  - Venitul vine din contract. La evenimentele fără contract îl scrii de mână.
  - Onorariul DJ-ului se pune singur din ofertă. Adaugi și pe ceilalți (luminist, ajutoare) și bifezi când i-ai plătit.
- **Cheltuieli**: cele legate de un eveniment le pui pe fișa evenimentului, la Bani. Cele generale (chirie, marketing) le pui în `/boss/cheltuieli` și se scad din anul respectiv.
- **Amortizare**: fiecare bucată dusă la eveniment costă prețul de achiziție împărțit la ani × evenimente pe an (implicit 5 ani, 50 de evenimente, se schimbă din Setări). Se scade definitiv a doua zi după un eveniment confirmat (sarcina de dimineață). Până atunci e estimare. Dacă evenimentul trece înapoi la neconfirmat sau anulat, se scoate. Nu trece niciodată de prețul de achiziție.
- **Raportul pe an** (`/boss/bani`): totaluri, lunile, fiecare eveniment, onorariile încă neplătite și registrul contractelor. Facturile și TVA-ul rămân la contabil.

## Email, Google și backup

Toate se setează din `/boss/setari`. Fără ele aplicația merge, doar că nu trimite emailuri și nu scrie în Google.

**Emailuri.** Boss-ul primește un email la client nou de pe site și la planificare completată. Clientul primește confirmarea că îl sunăm pentru întâlnire, dacă a lăsat email. Fiecare se poate opri din Setări. Emailurile care nu pleacă se reîncearcă de 5 ori.

**Mesaje automate.** Pleacă singure, o dată pe oră între 9 și 20, fiecare o singură dată. Le pornești și le oprești din Setări, unde schimbi și textele pentru clienți:

| Când | Cui |
| --- | --- |
| Client nou de pe site, nesunat după 24 de ore | ție |
| Ofertă fără răspuns după 3 zile | ție |
| Avans neplătit la 5 zile după confirmare | clientului (cu linkul spre Plăți), ție o copie |
| Planificarea necompletată, cu 30 și apoi cu 10 zile înainte | clientului |
| Ziua dinainte de eveniment | fiecărui om trecut la eveniment, cu emailul din profil |
| La 2 zile după eveniment | clientului: mulțumim și linkul de recenzie Google |

Clienții le primesc doar dacă au email, iar linkurile cer `SITE_URL`. Cele legate de o întârziere se uită doar la ce e recent, ca la prima pornire să nu plece mesaje pentru clienți vechi.

**Google Calendar.** Conectezi contul Google al firmei. Fiecare eveniment intră în calendarul lui principal, unde se vede tot. Oamenii din echipă care merg la eveniment primesc invitație pe emailul din profilul lor, și una nouă când se schimbă ceva sau se anulează. Cine nu are email în profil nu primește invitație.

**Backup.** Din Setări descarci oricând un fișier `.json.gz` cu toată baza de date. Cu Google conectat, se face singur o dată pe zi în folderul „Sound Masters backup” din Drive și se păstrează ultimele 30. Pozele și video-urile din `data/uploads` nu intră: pe server fă-le copie separat.

### Gmail ca server de email

1. Pe contul Gmail al firmei pornește verificarea în doi pași.
2. Fă o „parolă de aplicație” (Cont Google, Securitate, Parole pentru aplicații).
3. Pe server: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=adresa@gmail.com`, `SMTP_PASS=parola-de-aplicatie`, `MAIL_FROM="Sound Masters <adresa@gmail.com>"`.

Gmail trimite câteva sute de emailuri pe zi, suficient aici. Merge la fel cu serverul de email de la hosting.

### Contul Google (Calendar și Drive)

1. Intră pe console.cloud.google.com și fă un proiect nou.
2. Pornește „Google Calendar API” și „Google Drive API”. Permisiunile cerute sunt `calendar.events` și `drive.file`.
3. La „OAuth consent screen”: tip External, numele aplicației, emailul tău. Apoi apasă „Publish app”. Cât stă în „Testing”, Google retrage accesul după 7 zile.
4. La „Credentials”, „Create credentials”, „OAuth client ID”, tip „Web application”. La „Authorized redirect URIs” pune `https://adresa-site-ului/api/boss/google/callback` (și `http://localhost:3000/api/boss/google/callback` pentru încercări pe Mac).
5. Pe server: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` și `SITE_URL=https://adresa-site-ului`.
6. În `/boss/setari` apasă „Conectează contul Google”. Google o să arate un avertisment că aplicația nu e verificată: e aplicația voastră, apasă „Continuă”.

Tokenul Google se ține criptat cu `SESSION_SECRET`. Dacă schimbi secretul, conectezi Google din nou.

Nu există conturi individuale. Numele ales în `/echipa` apare în jurnal, ca să se vadă cine a schimbat ce.

## Parole

Se setează din **/boss, Setări**, sau pe server:

```bash
npm run set-password -- echipa
npm run set-password -- boss
```

- Cât timp o parolă nu e setată, în `npm run dev` intri fără ea. Pe site-ul publicat (`npm start`) zona rămâne închisă.
- Dacă schimbi parola echipei, toți ies din cont și intră cu parola nouă.
- După 5 parole greșite de pe același IP, accesul se blochează 15 minute.
- Sesiunea echipei ține 30 de zile. Cea a boss-ului ține 12 ore.

## Baza de date

- **Local**, fără nicio setare: SQLite din Node, în `data/sm.db`. Nu instalezi nimic.
- **Pe server**: PostgreSQL (pe Vercel: Neon, din Marketplace). Setezi `DATABASE_URL` cu adresa care are `-pooler` în nume.

Același cod merge pe ambele. Tabelele se creează la prima pornire (`lib/migrations.js`). Tot atunci se preiau datele din versiunea veche (`data/site.json`, `data/requests.jsonl`). Fișierele vechi rămân neatinse.

Fișierele urcate (poze, video) stau în `data/uploads/` local și în Vercel Blob pe Vercel (vezi Publicare).

## Unde stau lucrurile în cod

- `lib/content.js`: textele fixe ale site-ului
- `lib/db.js`, `lib/migrations.js`: baza de date și schema
- `lib/store.js`: tot ce se citește și se scrie
- `lib/auth.js`, `lib/password.js`: parolele și sesiunile
- `app/echipa/`, `app/boss/`: paginile zonelor
- `app/api/team/`, `app/api/boss/`: rutele lor

## Publicare (Vercel)

Codul stă pe GitHub, Vercel îl publică la fiecare push pe `main`.

1. **Bază de date:** în proiectul Vercel, Storage → Neon (Postgres). Vercel pune singur `DATABASE_URL`. Tabelele se fac la prima cerere.
2. **Fișiere:** Storage → Blob. Vercel pune singur `BLOB_READ_WRITE_TOKEN`. Pozele și video-urile merg direct din browser în Blob; pozele se micșorează în browser la 1600 px. Video-urile nu se comprimă pe Vercel (nu există ffmpeg), deci clipuri MP4 sub 40 MB.
3. **Variabile** (Settings → Environment Variables): `SESSION_SECRET` (obligatoriu, un text lung și aleator), `SITE_URL`, `CRON_SECRET` (alt text aleator), `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, apoi SMTP și Google dacă le folosești. Lista e în `.env.example`.
4. **Sarcinile automate** (mesajele automate, emailurile rămase, backup-ul, ștergerea cererilor vechi) le pornește Vercel Cron prin `/api/cron`, după `vercel.json`. Pe planul gratuit Vercel le rulează o dată pe zi (la 6 UTC, adică 8 sau 9 dimineața în România). Pe planul Pro poți pune `0 * * * *` pentru o dată pe oră.
5. **Parolele de pornire**: `TEAM_PASSWORD_HASH` și `BOSS_PASSWORD_HASH` în Vercel, ca amprentă scrypt (comanda e în `.env.example`). După prima intrare, boss-ul le schimbă din /boss → Setări și de atunci contează cele din bază.

Pe un server propriu (VPS) merge și fără Vercel: `npm run build && npm start`, cu `DATABASE_URL` și discul permanent pentru `data/uploads`.

## Etape

- [x] 1. Bază de date, parola echipei și a boss-ului, cereri în bază, panou boss
- [x] 2. Cerere, ofertă din pachete, contract cu număr (`SM-CTR-2026/001`)
- [x] 3. Evenimente: calendar, pagina evenimentului, chestionar pentru client, fișa A4
- [x] 4. Depozit și încărcare
- [x] 5. Bani: cheltuieli, profit pe eveniment, onorarii, amortizare
- [x] 6. Email, backup în Google Drive, Google Calendar cu invitații pentru echipă
- [x] 7. Clienți: panou pe etape, fișa clientului, Acasă cu „De făcut azi”, meniul nou
- [x] 8. Pagina clientului: ofertă, contract acceptat online, plăți, planificare, echipa
- [x] 9. Mesaje automate, zile în care nu poți, roluri la eveniment
- [x] 10. Programul și muzica pe momente, notițele DJ-ului, lista de pregătire
- [x] 11. Calendar nou; tipul evenimentului scris liber; locație cu Google Maps; fără roluri la eveniment; pregătit pentru Vercel (Neon, Blob, Cron)
- [x] 12. Calendarul clinicii luat aproape la fel: vederea Zi pe oameni, mutat prin tragere, alegerea anului, zilele în care nu poți puse direct din calendar
- [x] 13. Statusuri: neconfirmat, confirmat, anulat (culorile din calendar); Evenimente în loc de Clienți, ca listă; fișa evenimentului; clic pe zi deschide formularul (17:00, ore din 30 în 30, telefon verificat); echipa adaugă și șterge evenimente; fără jurnal pe Acasă
- [x] 14. Detalii eveniment într-o singură filă; „+ Eveniment nou” în Evenimente; telefon obligatoriu; fără „Când îl suni”, „Ce ne-a spus”, istoric, instrucțiuni și notițele echipei; avans fix 30%; oferta confirmată doar de noi; statusul „Terminat” înapoi

## Confidențialitate și Google

- Cererile fără contract se șterg singure după 2 ani. Evenimentele confirmate rămân. Datele unui client se șterg oricând odată cu evenimentul lui („Șterge evenimentul” pe fișă sau „Șterge” în calendar), dacă nu are contract.
- Playerele de mixuri se încarcă doar după click, ca să nu pună cookie-uri fără acord.
- `/sitemap.xml` și `/robots.txt` se fac singure. Zonele interne și linkurile clienților nu apar în Google.
- Completează în `lib/content.js` denumirea legală, CUI-ul și adresa (`company`). Textul din `/confidentialitate` e scris după ce face aplicația. Dă-l și unui avocat să-l citească.

Rămân de completat telefonul (apare și pe oferte, cu buton de WhatsApp), link-urile social și logo-ul. Le găsești în `lib/content.js` și `app/manifest.js`.
