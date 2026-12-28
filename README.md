# Fitness Club

Aplicație web pentru o sală de fitness: rezervări la clase și abonamente (Proiectul 21, Dezvoltarea sistemelor Web).

- `backend/` - API REST (Node.js, Express 5, MongoDB)
- `frontend/` - client React (Vite)
- `e2e/` - teste Playwright, în browser
- `docs/` - documentația proiectului

## Pornire rapidă cu date demo
Din folderul principal: `npm start`. Comanda instalează ce lipsește, pornește API-ul cu o bază temporară și interfața, apoi deschide http://localhost:5173. Nu are nevoie de `.env` sau de Atlas; datele revin la forma inițială la fiecare pornire. Pe pagina de autentificare sunt butoane pentru conturile demo.

## Plata online (Stripe, modul de test)
Fără cheie, `npm start` simulează plata. Pentru pagina Stripe adevărată, fără bani reali:
1. Creați un cont pe https://dashboard.stripe.com/register. Activarea contului pentru plăți reale nu este necesară.
2. Copiați „Secret key” de la https://dashboard.stripe.com/test/apikeys. Cheia începe cu `sk_test_`.
3. În `backend/.env` adăugați `STRIPE_SECRET_KEY=` urmat de cheie. Nu o trimiteți nimănui și nu o puneți în Git.
4. Reporniți aplicația și plătiți cu cardul de test `4242 4242 4242 4242`, orice dată viitoare și orice CVC.

Pe calculator, abonamentul se activează la întoarcerea în site. Pentru notificarea semnată (webhook) este nevoie și de [Stripe CLI](https://docs.stripe.com/stripe-cli): după `stripe login`, rulați `stripe listen --forward-to localhost:5000/api/memberships/webhook` și puneți codul `whsec_...` afișat la `STRIPE_WEBHOOK_SECRET` în `backend/.env`.

## Mementouri prin e-mail (Resend)
Fără cheie, mesajele apar în terminal, ca `[e-mail simulat]`. Pentru e-mailuri adevărate, creați o cheie la https://resend.com/api-keys și puneți-o la `RESEND_API_KEY` în `backend/.env`. Fără un domeniu verificat, Resend trimite doar la adresa cu care v-ați făcut contul, deci înregistrați în aplicație un membru cu acea adresă.

## Pornire cu MongoDB Atlas
Din `frontend/`: `npm install`, apoi `npm run dev`. API-ul se pornește separat, ca mai jos.

### Backend
Din `backend/`: `npm install`, copiați `.env.example` ca `.env` și completați-l, apoi `npm run seed` (date demo) și `npm run dev`.
Testele: `npm test`, în `backend/`, `frontend/` și `e2e/` (aici, prima dată și `npx playwright install chromium`). Prima rulare descarcă un MongoDB temporar, deci durează mai mult.

Dacă toate testele eșuează pe Windows cu „Cannot read properties of undefined (reading 'config')”, terminalul este deschis în `c:\...` cu literă mică. Rulați `cd C:\...` cu literă mare.

Modelul de date și conturile demo: [docs/MODEL-DATE.md](docs/MODEL-DATE.md).
Publicarea: [docs/PUBLICARE.md](docs/PUBLICARE.md).
Endpoint-urile: [docs/API.md](docs/API.md).
Testele și cerințele pe care le dovedesc: [docs/TESTE.md](docs/TESTE.md).
