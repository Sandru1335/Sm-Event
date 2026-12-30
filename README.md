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
| `/echipa` | DJ-ii și Răzvan, cu parola echipei | După parolă, fiecare alege cine e. Aceeași aplicație ca la boss: Acasă, Evenimente, Depozit, Setări (Pachete, Seara, Site). Fără contracte, contabilitate și onorarii: face oferte, dar nu confirmă. Pe telefon, Setările, „Schimbă omul” și „Ieși” sunt sub inițiala din colț. |
| `/boss` | doar boss-ul, cu parola boss | Tot ce are echipa, plus Contracte, Contabilitate și încă șase file în Setări: Template ofertă, Template contract, Firma, Mesaje, Amortizare, Parole și Google. Cu parola boss nu intri în `/echipa`, iar cu cea a echipei nu intri în `/boss`. |
| `/confidentialitate` | oricine | Politica de confidențialitate (GDPR). |
| `/client/…` | clientul, din linkul primit | Pagina lui: oferta (fără onorariul DJ-ului), contractul după ce confirmăm noi oferta, plățile cu IBAN-ul, planificarea serii și echipa care vine. Linkurile vechi `/oferta/…` și `/chestionar/…` duc aici. |

## Evenimente: de la „Hai să ne cunoaștem” la seara evenimentului

Fiecare eveniment are o fișă (`/boss/evenimente/…` sau `/echipa/evenimente/…`) cu filele **Detalii eveniment** (titlul, data, ora de început, locul, numărul de invitați, contactul cu telefon obligatoriu, întâlnirea, notițele, cine merge), **Ofertă** (la boss și contractul), **Planificare**, **Pregătire** (ce se încarcă și lista de bifat) și **Bani** (doar boss). Statusul e sus, în dreapta. Când se termină evenimentul nu se mai trece nicăieri. Meniul **Evenimente** le are pe toate, în patru vederi: Zi, Săptămână, Lună și Listă (vezi mai jos).

| Status | Când |
| --- | --- |
| Draft | „Salvează ca draft”, când n-ai toate datele. Ajunge titlul; ca să iasă din draft are nevoie de telefon |
| Neconfirmat | Implicit: cererea de pe site, sau evenimentul pus în calendar fără să alegi altceva |
| Confirmat | Îl alege doar boss-ul. Dacă are o ofertă salvată, se face și contractul, după o întrebare |
| Informație incompletă | Nu se alege: apare singur la un eveniment confirmat din care lipsește data, ora, locația, DJ-ul sau telefonul |
| Terminat | Singur, a doua zi după un eveniment confirmat (sau îl alegi tu). Atunci se scade definitiv amortizarea |
| Anulat | Îl alegi tu. Se anulează și contractul; dacă reiei evenimentul, revine |

În calendar, culoarea spune statusul: gri neconfirmat, verde confirmat, portocaliu când lipsește ceva (draftul are linie întreruptă), verde stins terminat, roșu anulat. Oamenii n-au culori proprii. Datele evenimentului (titlu, dată, ore, loc, contact, echipă) se schimbă într-un singur loc, la „Detalii eveniment”; se copiază singure pe contract și pe partea clientului. Titlul spune și ce eveniment e („Nuntă Ana și Mihai”); de acolo se alege șablonul planului serii.

1. **Formularul de pe site** cere numele, telefonul, emailul (opțional) și când îi putem suna.
2. **Oferta** se face chiar în fișă, la „Ofertă”. Pornește din template-ul boss-ului (pachete, valabilitate, mesaj, condiții): alegi pachetele, prețul pentru clientul respectiv, reducerea, DJ-ul și onorariul lui (îl vede doar boss-ul). Avansul e mereu 30% din total. Salvezi, apoi „Trimite pe WhatsApp” trimite linkul paginii clientului. Când clientul spune da, apeși „Clientul a acceptat oferta” și boss-ul primește o alertă. După aceea scrie lângă titlu dacă și când a deschis-o clientul.
3. **Contractul**: oferta o confirmăm doar noi. Boss-ul apasă „Generează contractul din ofertă” (sau pune evenimentul pe „Confirmat”, e același lucru): se face contractul, cu numărul următor (`SM-CTR-2026/001`) și avansul de 30%. În aceeași filă bifezi „Semnat”, „Avans încasat” și „Rest încasat”. „De printat” e foaia pentru PDF, cu datele firmei și termenele. Cât timp contractul nu e semnat sau plătit, oferta se mai poate schimba, iar contractul ia totalul nou. Contractul păstrează clauzele pe care le avea template-ul în ziua confirmării. Câmpurile lui (dată, oră, sume) urmează oferta și evenimentul până îl bifezi „Semnat”; de atunci textul rămâne neschimbat. Echipa vede doar oferta acceptată; la contract, rutele îi răspund cu 403.
4. **Planificarea** o completează clientul pe pagina lui; linkul i-l trimiți din fila Planificare. La „Bani” boss-ul vede venitul, onorariile și cheltuielile.

**Pagina clientului** are un singur link; butoanele de WhatsApp din file i-l trimit deschis la pasul potrivit. Clientul vede doar filele la care a ajuns: Oferta, Contract, Plăți (avansul și restul, cu termenele și IBAN-ul), Planificare și Echipa (DJ-ul, cu poza și textul din profil). Se deschide singură la pasul următor, iar dacă pleacă de la planificare fără să salveze, întreabă întâi. Datele firmei, IBAN-ul și termenele se pun în Setări, la **Firma**. Clauzele se scriu la **Template contract**, cu câmpuri care se completează singure (`{client}`, `{data}`, `{total}`), și trebuie verificate cu un avocat. Mesajul de WhatsApp al ofertei e la **Template ofertă**. Mesajele pleacă de pe telefonul celui care apasă; la Firma poți pune un număr de birou, care apare în ele și pe contract.

5. **Evenimente noi** (un club, un festival, un client care a sunat): din Evenimente, apăsând pe o zi sau pe o oră liberă (sau „+ Eveniment”, sau tasta N). Le pune oricine, boss sau echipă. Primesc și ele fișă. Le poate șterge oricine, din Detalii eveniment, jos în stânga; cele cu contract nu se șterg, se pun pe „Anulat”.

**Acasă** pornește cu **Săptămâna curentă**: evenimentele de luni până duminică, în ordine, cu ora, locația (deschide Google Maps), DJ-ul, „Formular completat” (deschide planificarea clientului) și, cu portocaliu, ce lipsește. Lângă ea, **Alerte**: draft-uri de terminat, pe cine suni, ofertele de făcut, de trimis sau fără răspuns de 3 zile, contractele de generat, planificările necompletate cu o lună înainte, avansul și restul din ziua termenului (contractele și banii doar la boss). Termenele sunt cele din Setări → Firma, aceleași pe care le vede clientul. Urmează întâlnirile și cine nu poate, iar jos, la boss, cifrele anului. Banii stau doar în Contabilitate.

**Evenimente** (`/boss/evenimente`, `/echipa/evenimente`), la fel pentru toți, pe tot ecranul. Calendarul e cel din aplicația clinicii, luat aproape la fel (react-big-calendar). Vederea aleasă se ține minte într-un cookie, ca pagina să se deseneze direct cu ea:

- Bara de sus: „Astăzi”, săgețile, titlul pe care apeși ca să sari la orice zi. Acolo, apăsând pe lună, alegi luna și anul. Vederile sunt **Zi**, **Săptămână**, **Lună** și **Listă**. Legenda culorilor stă lângă filtrul pe oameni; „Anulat” din legendă arată sau ascunde anulatele.
- **Înălțimea orelor** se schimbă din rotița mouse-ului ținut peste coloana orelor, cu Ctrl (⌘ pe Mac) + rotița oriunde, sau cu două degete pe trackpad și pe telefon. Se ține minte.
- **Listă** are evenimentele anului în ordine, pe luni; cele trecute stau strânse sus. Statusul îl schimbi din rând, filtrezi după status, iar căutarea se uită în toți anii, după titlu, nume sau telefon.
- **Zi** are câte o coloană pe om, cu orele pe verticală. Blocurile au mereu aceeași lungime și arată doar ora de început. Când sunt întâlniri cu clienții, apare și coloana lor.
- **Eveniment nou:** apeși pe o zi (în Lună) sau pe o oră liberă (în Zi și Săptămână) și se deschide direct formularul, lângă ziua aleasă, iar blocul se vede în grilă cât scrii. Fără oră aleasă, pornește la 17:00. Orele se aleg dintr-o listă, din 30 în 30 de minute. Statusul pornește pe Neconfirmat; boss-ul poate alege Confirmat. „Salvează ca draft” cere doar titlul. Telefonul se verifică pe loc și se scrie la fel peste tot (0722 123 456).
- Muți un eveniment trăgându-l (altă oră, altă zi, alt om). Dacă se suprapune cu altceva, întreabă înainte.
- Filtrul pe oameni: „Toți”, „Doar eu” (la echipă) și „Fără echipă”.
- Apeși pe un eveniment: statusul, ora, locul, contactul, echipa și drumul spre fișă.
- **Zilele în care nu poți** le pune fiecare om din calendar: trage peste mai multe zile, sau „Nu pot” (în bară sau în fereastra evenimentului nou, „Nu pot în ziua asta”). Apeși pe „nu poate” al tău ca să-l scoți. Le văd toți, ca o bandă hașurată peste zilele respective.
- Tastele: T azi, ← → înapoi/înainte, D zi, W săptămână, M lună, N nou, Esc închide.
- Pe telefon, luna arată puncte și apeși pe zi ca să vezi ce e în ea; glisezi stânga-dreapta ca să schimbi luna, săptămâna sau ziua. Vederea, oamenii aleși și anulatele se țin minte în browser.

## Echipa la evenimente

- Echipa are aceeași fișă ca boss-ul, cu oferta. Contractul, fila Bani și onorariul DJ-ului le vede doar boss-ul.
- Fișa A4 pentru DJ adună tot pe o foaie: orele, locul, contactele, echipa, răspunsurile clientului și încărcarea.
- **Programul și muzica:** clientul le completează pe pagina lui, la Planificare. Pornește de la momentele tipului de eveniment (la nuntă: sosirea invitaților, intrarea mirilor, primul dans, dansul cu părinții, tortul, buchetul, ring). Le mută cu săgețile, pune ora dacă o știe, ce vrea și piesele, câte una pe rând (nume sau link Spotify/YouTube), cel mult câte permite momentul. Mai sunt „Nu cântați” și „Ce se ascultă la voi”. Cu 7 zile înainte planul se blochează pentru client; noi îl schimbăm oricând, din fila Planificare, unde are și notițele DJ-ului (clientul nu le vede). Tot planul apare pe fișa A4.
- **Pregătire:** o listă fixă (prelungitoare, bandă, lanterne...) cu bife în fila Pregătire și pe fișa A4.
- **Setări → Seara:** momentele de pornire pe tip de eveniment, cu limita de piese, cu câte zile înainte se blochează planul și lista de pregătire.
- **Tipul evenimentului** se scrie liber: nuntă, botez, lansare de carte. Planul serii pornește de la șablonul găsit după cuvinte („Nunta Ana și Mihai” ia momentele de la Nunți, „Bal de absolvire” pe cele de la Baluri). Ce nu se potrivește ia șablonul Altele.
- **Locația** primește sugestii din Google Maps pe măsură ce scrii (în Detalii eveniment și la evenimentul nou). Alegi o sugestie și se completează și adresa. Fără cheia `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` rămâne un câmp de text obișnuit. Cheia vine din Google Cloud, cu **Places API (New)** pornit; restrânge-o la domeniul site-ului. Pagina clientului (chestionarul) are adresa fără Google, ca să nu pună cookie-uri fără acord.
- **Echipa la eveniment** e doar lista de oameni. Pe pagina clientului, la „Echipa”, apare ce scrie în profilul fiecăruia (DJ sau Lumini).
- **Zile în care nu poți:** fiecare își pune zilele din calendar, cu un motiv dacă vrea. Când alegi cine merge, lângă cine nu poate sau e deja la alt eveniment în aceeași zi apare un punct portocaliu și motivul. La ofertă, la fel pentru DJ.
- **Google Calendar** primește doar evenimentele confirmate; cele neconfirmate și anulate nu trimit invitații.

## Depozit

- **Depozit**: fiecare echipament cu câte bucăți aveți și unde stă. Îl adaugă oricine. Prețul de achiziție îl pune boss-ul din Setări → Amortizare.
- **Încărcare**: în fila Pregătire a evenimentului alegi ce pleacă din depozit. Lista arată câte bucăți sunt libere în ziua aceea. Bifezi „în dubă” la încărcare și „înapoi” după eveniment.

## Contracte și contabilitate (doar boss-ul)

- **Contracte** (`/boss/contracte`): registrul pe un an, cu numerele date singure. Două file: Neînregistrate (fără factură) și Înregistrate (cu factură emisă, cu numărul ei). Filtrezi după evenimentele programate sau încheiate; la cele încheiate bifezi „Achitat integral”.

- **Pe eveniment** (fila „Bani”, pe care echipa nu o vede): venit, onorarii, cheltuieli, amortizare și profit.
  - Venitul vine din contract. La evenimentele fără contract îl scrii de mână.
  - Onorariul DJ-ului se pune singur din ofertă. Adaugi și pe ceilalți (luminist, ajutoare) și bifezi când i-ai plătit.
- **Cheltuieli**: cele legate de un eveniment le pui pe fișa evenimentului, la Bani. Cele generale (chirie, marketing) le pui în `/boss/cheltuieli` și se scad din anul respectiv.
- **Amortizare**: fiecare bucată dusă la eveniment costă prețul de achiziție împărțit la ani × evenimente pe an (implicit 5 ani, 50 de evenimente, se schimbă din Setări → Amortizare). Se scade definitiv a doua zi după un eveniment confirmat (sarcina de dimineață). Până atunci e estimare. Dacă evenimentul trece înapoi la neconfirmat sau anulat, se scoate. Nu trece niciodată de prețul de achiziție.
- **Contabilitate** (`/boss/contabilitate`): trei carduri pe anul ales. Venitul e suma contractelor semnate în an (plus venitul scris de mână la evenimentele fără contract), cheltuielile sunt onorariile, cheltuielile și amortizarea, profitul e diferența. Sub ele: ce mai e de încasat și de plătit, graficul „Venit și cheltuieli” (tot istoricul, anul ăsta, ultimele 12 luni), cheltuielile pe categorii cu ponderea lor, venitul pe fiecare DJ de la 1 ianuarie și fiecare eveniment. Facturile propriu-zise și TVA-ul rămân la contabil.

## Email, Google și backup

Emailurile se pornesc din Setări → **Mesaje**, iar Google și backup-ul din Setări → **Parole și Google**. Fără ele aplicația merge, doar că nu trimite emailuri și nu scrie în Google.

**Emailuri.** Boss-ul primește un email la cerere nouă de pe site și la planificare completată. Clientul primește confirmarea că îl sunăm pentru întâlnire, dacă a lăsat email. Fiecare se poate opri din Setări → Mesaje. Emailurile care nu pleacă se reîncearcă de 5 ori.

**Mesaje automate.** Pleacă singure, o dată pe oră între 9 și 20, fiecare o singură dată. Le pornești și le oprești din Setări → Mesaje, unde schimbi și textele pentru clienți:

| Când | Cui |
| --- | --- |
| Cerere de pe site, nesunată după 24 de ore | ție |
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
6. În Setări → Parole și Google apasă „Conectează contul Google”. Google o să arate un avertisment că aplicația nu e verificată: e aplicația voastră, apasă „Continuă”.

Tokenul Google se ține criptat cu `SESSION_SECRET`. Dacă schimbi secretul, conectezi Google din nou.

Nu există conturi individuale. Numele ales în `/echipa` spune ale cui sunt zilele „nu pot” și se scrie în jurnalul din bază.

## Parole

Se setează din **/boss, Setări → Parole și Google**, sau pe server:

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
- `components/views/`: paginile comune, scrise o singură dată; primesc zona (`boss` sau `team`)
- `components/panel/`: bucățile panoului. `PanelShell` e rama (meniul, întrebarea „Sigur?” și paza pentru ce n-ai salvat), `useSave` și `FormFoot` sunt aceleași în toate formularele
- `app/echipa/`, `app/boss/`: adresele, care doar deschid paginile comune. `(panel)` sunt paginile cu meniu, `(foaie)` e fișa A4. Doar Contracte, Contabilitate, Cheltuieli și șase file din Setări sunt numai la boss
- `lib/status.js`: statusurile și ce lipsește dintr-un eveniment; `lib/templates.js`: câmpurile template-urilor; `lib/templateStore.js`: template-urile din bază
- `app/globals.css`: culorile și fontul din manualul de brand; `.light` e tema aplicației și a paginii clientului, site-ul public rămâne întunecat
- `lib/payments.js`: termenele de plată; `lib/wording.js`: cum îi vorbim clientului în mesaje; `lib/portal.js`: datele firmei și pagina clientului
- `public/fonts/`: fonturile site-ului (Open Sans, licență liberă; titlurile site-ului sunt același font, strâns). Nu se încarcă nimic de la Google
- `app/api/`: rutele. `requireZone(request, 'any')` = oricine are una din parole, `'boss'` = doar boss-ul

## Publicare (Vercel)

Codul stă pe GitHub, Vercel îl publică la fiecare push pe `main`.

1. **Bază de date:** în proiectul Vercel, Storage → Neon (Postgres). Vercel pune singur `DATABASE_URL`. Tabelele se fac la prima cerere.
2. **Fișiere:** Storage → Blob. Vercel pune singur `BLOB_READ_WRITE_TOKEN`. Pozele și video-urile merg direct din browser în Blob; pozele se micșorează în browser la 1600 px. Video-urile nu se comprimă pe Vercel (nu există ffmpeg), deci clipuri MP4 sub 40 MB.
3. **Variabile** (Settings → Environment Variables): `SESSION_SECRET` (obligatoriu, un text lung și aleator), `SITE_URL`, `CRON_SECRET` (alt text aleator), `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, apoi SMTP și Google dacă le folosești. Lista e în `.env.example`.
4. **Sarcinile automate** (mesajele automate, emailurile rămase, backup-ul, ștergerea cererilor vechi) le pornește Vercel Cron prin `/api/cron`, după `vercel.json`. Pe planul gratuit Vercel le rulează o dată pe zi (la 6 UTC, adică 8 sau 9 dimineața în România). Pe planul Pro poți pune `0 * * * *` pentru o dată pe oră.
5. **Parolele de pornire**: `TEAM_PASSWORD_HASH` și `BOSS_PASSWORD_HASH` în Vercel, ca amprentă scrypt (comanda e în `.env.example`). După prima intrare, boss-ul le schimbă din Setări → Parole și Google și de atunci contează cele din bază.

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
- [x] 15. Aceeași aplicație pentru echipă și boss (Bani doar la boss); oferta făcută și trimisă din fișă, cu două butoane; „Confirmat” face contractul; fără ora de sfârșit; calendar pe tot ecranul, cu înălțimea orelor din rotiță; fără „Cine e liber”; pagini pe toată lățimea, înapoi în stânga și salvare în dreapta
- [x] 16. Totul verificat, pagină cu pagină: Setări pe file (Firma, Mesaje, Amortizare); oferta se mai schimbă până la semnătură sau plată, iar contractul își păstrează textul; se vede când a deschis clientul oferta; o singură salvare pe pagină și întrebare la ce n-ai salvat; termenele la fel peste tot; pagina clientului refăcută; meniul de pe telefon cu cinci butoane; fonturile pe serverul nostru; pagini de eroare și 404 în română; iconiță pe ecranul telefonului
- [x] 17. Lista lui Raul: tema deschisă, Open Sans și culorile din logo; Draft și „Informație incompletă”; Evenimente și Calendar într-un singur loc, fără clipit la vedere; Acasă cu săptămâna curentă și alerte; Contracte și Contabilitate cu grafice; template-uri pentru ofertă și contract; confirmarea și contractul doar la boss

## Confidențialitate și Google

- Cererile fără contract se șterg singure după 2 ani. Evenimentele confirmate rămân. Datele unui client se șterg oricând odată cu evenimentul lui („Șterge evenimentul” pe fișă), dacă nu are contract.
- Playerele de mixuri se încarcă doar după click, ca să nu pună cookie-uri fără acord.
- `/sitemap.xml` și `/robots.txt` se fac singure. Zonele interne și linkurile clienților nu apar în Google.
- Denumirea legală, CUI-ul, adresa, telefonul și linkurile social se completează în Setări → Firma și apar singure pe site, pe contract și în politica de confidențialitate. Textul din `/confidentialitate` e scris după ce face aplicația. Dă-l și unui avocat să-l citească.
- Site-ul trimite antete de securitate (`next.config.mjs`) și nu poate fi pus în rama altei pagini.

## Pe ecranul telefonului

Deschizi `/echipa` (sau `/boss`) în Safari sau Chrome și alegi „Adaugă pe ecranul principal”. Se deschide ca o aplicație, direct în panou. Iconițele (`app/icon.png`, `app/apple-icon.png`, `public/icons/`) sunt un „SM” provizoriu, până avem logo-ul.
