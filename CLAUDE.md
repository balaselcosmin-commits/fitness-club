# Fitness Club - instrucțiuni pentru Claude Code

Proiect universitar (Proiectul 21, „Dezvoltarea sistemelor Web”), echipă de doi studenți. Susținere: a doua săptămână din ianuarie 2027; arhiva se predă cu cel puțin o zi înainte.
Cerințele complete și stadiul lor sunt în `docs/CERINTE.md`. Citește-l la începutul fiecărei sesiuni.

## Cum lucrăm
- Răspunde în română. Utilizatorul este începător și trebuie să poată explica proiectul la susținere.
- Lucrează la un singur pas din plan, de la început la sfârșit: cod, teste, rulare, reparare. Nu te opri pentru lucruri pe care le poți verifica sau decide singur.
- Un pas este gata doar când testele trec și ai verificat funcționarea reală (server pornit, cereri HTTP, iar la frontend și build).
- La finalul pasului: bifează în `docs/CERINTE.md`, actualizează „Stadiul actual”, fă commit și push, apoi explică pe scurt ce ai construit și de ce. Așteaptă confirmarea înainte de pasul următor.
- Atenționează utilizatorul dacă a omis ceva sau dacă o cerință nu este acoperită.
- Oprește-te și întreabă când este nevoie de un cont, o cheie, o plată, o ștergere de date sau o decizie care schimbă cerințele.

## Mediu
- Windows, VS Code, PowerShell (`npm.cmd` dacă `npm` este blocat). Node.js 24.
- Comenzile npm se rulează din `backend/` sau `frontend/`; comenzile git din rădăcină.
- `npm start` din rădăcină pornește tot, cu o bază temporară și date demo (`npm run demo` în backend), fără `.env`.
- Backend: `npm run dev`, `npm test`. API: http://localhost:5000/api. Frontend: http://localhost:5173.
- Oprește serverele pornite de tine când ai terminat.

## Secrete și date
- Nu afișa conținutul fișierelor `.env` și nu pune secrete în cod, commit-uri, loguri sau răspunsuri.
- Variabilele noi se adaugă în `.env.example` cu explicație. În `.env` poți adăuga linii noi, fără să modifici valorile existente. Cheile externe le completează utilizatorul.
- Înainte de fiecare commit verifică să nu existe `.env` sau `node_modules` în `git status`.
- Testele automate NU folosesc baza din Atlas. Folosește `mongodb-memory-server` (replica set, pentru tranzacții).
- Scriptul de date demo poate șterge date doar din baza `fitness-club` și doar la rulare explicită. Nu rula niciodată cu `NODE_ENV=production`.

## Git
- Ramura `main`, commit-uri mici, mesaje scurte și clare în română.
- Fără `push --force`, `reset --hard` sau rescrierea istoricului.
- Rulează `git pull` înainte de lucru: colegul are propriile commit-uri. Nu crea commit-uri în numele lui.

## Tehnologii și structură
- Backend: Node.js, Express 5, MongoDB Atlas cu Mongoose, ES modules, JWT, bcrypt, Vitest + Supertest.
- Frontend: React 19 (Vite), React Router, Axios, Context API, CSS simplu cu Grid și Flexbox (`src/styles.css`), Vitest + React Testing Library (axios simulat).
- `backend/src/`: `config/`, `models/`, `routes/`, `middleware/`, `services/` (reguli de business), `utils/`. `app.js` este separat de `server.js`.
- `frontend/src/`: `api/` (toate cererile), `pages/`, `components/`, `context/`, `hooks/`, `utils/`. Testele Playwright sunt în `e2e/`.
- Rutele doar validează și apelează servicii. Regulile de business stau în servicii sau în funcții pure testate.
- Răspunsuri: `{ "success": true, "data": ... }` și `{ "success": false, "message": "..." }`. Erorile așteptate: `throw new AppError(status, mesaj)`.
- Toate datele de intrare (params, query, body) se validează pe server. Rolurile se verifică pe server.
- Comentarii scurte în română, acolo unde explică de ce.
- `DNS_SERVERS` din `.env` rezolvă eroarea `querySrv ECONNREFUSED` din rețeaua utilizatorului. Nu o elimina.

## Reguli de business stabilite
Propuse utilizatorului, care nu a cerut modificări:
- Abonament „12 intrări”: intrarea se scade la rezervare și se returnează la anularea cu cel puțin 2 ore înainte. Anularea târzie consumă intrarea.
- Abonamentul „12 intrări” este valabil 90 de zile (confirmat de utilizator, la fel ca prețurile: 180, 240 și 130 de lei).
- Abonamentele lunar și student: intrări nelimitate, 30 de zile. Anularea târzie doar se înregistrează.
- Abonamentul trebuie să fie valabil la data clasei, nu doar în momentul rezervării.
- Clasă plină: se oferă lista de așteptare. La eliberarea unui loc se promovează primul membru eligibil, după reverificarea abonamentului și a suprapunerilor; cei neeligibili sunt săriți.
- Înscrierea pe lista de așteptare nu consumă o intrare; promovarea consumă.
- Rezervarea, anularea și promovarea sunt atomice (tranzacții MongoDB). Doi membri nu pot ocupa simultan ultimul loc.
- Se consumă întâi abonamentul nelimitat, apoi cel care expiră primul. Un abonament cumpărat peste unul nelimitat începe la expirarea acestuia; altfel începe imediat.
- Anularea clasei de către club sau dezactivarea contului returnează intrările, indiferent de oră.
- Ora unei clase cu rezervări nu se poate schimba: clasa se anulează și se creează alta. Prezența se notează de la 30 de minute înainte de clasă.
- Datele sunt păstrate în UTC și afișate în Europe/Bucharest. Clasele recurente se generează după ora locală, deci rămân corecte la schimbarea orei.
- Prețurile sunt numere întregi în bani și sunt stabilite doar pe server.

## Planul
1. Instalări, conturi, depozit GitHub
2. Scheletul backend
3. Modelele de date și datele demo
4. Autentificare și roluri (membru, antrenor, administrator)
5. Clase, abonamente, rezervări, anulări
6. Lista de așteptare cu promovare automată
7. Clase recurente pe 4 săptămâni
8. Frontend: orar, cont membru, pagina antrenorului, administrare
9. Stripe Checkout în modul de test, cu confirmare prin webhook semnat
10. Statistici de prezență
11. Bonus: check-in QR, progres personal cu grafice, mementouri e-mail
12. Finalizarea testelor
13. Publicare: API pe Render/Railway, frontend pe Vercel/Netlify
14. Documentație, video sau Playwright, verificare finală, arhiva zip

## Stadiul actual
Pașii 1-12 sunt gata, cu o verificare rămasă la pasul 11 (un e-mail real prin Resend): modelele, datele demo (`npm run seed`, descrise în `docs/MODEL-DATE.md`), autentificarea JWT cu roluri (endpoint-uri în `docs/API.md`), clasele, abonamentele, rezervările, anulările, prezența, lista de așteptare cu promovare automată, clasele recurente (`/api/admin/templates`, generare pe 4 săptămâni) și interfața React pentru toate cele trei roluri. Trec 231 de teste de API, 36 de interfață și 8 în browser (`docs/TESTE.md`). Validarea folosește Zod (`validators/` + `middleware/validate.js`; rutele citesc `req.valid`). Pașii comuni rezervării și promovării sunt în `services/booking.steps.js`. Regulile de generare a orarului sunt în `services/schedule.rules.js`. Plata online este în `services/payment.service.js`; fără `STRIPE_SECRET_KEY`, modul demo o simulează (`seed/demoStripe.js`). Plata a fost încercată cu o cheie de test Stripe. Abonamentul de student se activează doar de administrator. Statisticile (`/api/admin/stats`) sunt în `services/stats.service.js`. Bonusurile sunt în `services/checkin.service.js` (codul QR are alt scop decât tokenul de autentificare), `services/progress.service.js` și `services/reminder.service.js` (e-mail prin `mail.service.js`). Pasul 13 este pregătit (`docs/PUBLICARE.md`); mai trebuie conturile utilizatorului pe Atlas, Render și Vercel.
