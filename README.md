# Fitness Club

Aplicație web pentru o sală de fitness: rezervări la clase și abonamente (Proiectul 21, Dezvoltarea sistemelor Web).

- `backend/` - API REST (Node.js, Express 5, MongoDB)
- `frontend/` - client React (Vite)
- `e2e/` - teste Playwright, în browser
- `docs/` - documentația proiectului

## Pornire rapidă cu date demo
Din folderul principal: `npm start`. Comanda instalează ce lipsește, pornește API-ul cu o bază temporară și interfața, apoi deschide http://localhost:5173. Nu are nevoie de `.env` sau de Atlas; datele revin la forma inițială la fiecare pornire. Pe pagina de autentificare sunt butoane pentru conturile demo.

## Pornire cu MongoDB Atlas
Din `frontend/`: `npm install`, apoi `npm run dev`. API-ul se pornește separat, ca mai jos.

### Backend
Din `backend/`: `npm install`, copiați `.env.example` ca `.env` și completați-l, apoi `npm run seed` (date demo) și `npm run dev`.
Testele: `npm test`, în `backend/`, `frontend/` și `e2e/` (aici, prima dată și `npx playwright install chromium`). Prima rulare descarcă un MongoDB temporar, deci durează mai mult.

Dacă toate testele eșuează pe Windows cu „Cannot read properties of undefined (reading 'config')”, terminalul este deschis în `c:\...` cu literă mică. Rulați `cd C:\...` cu literă mare.

Modelul de date și conturile demo: [docs/MODEL-DATE.md](docs/MODEL-DATE.md).
Endpoint-urile: [docs/API.md](docs/API.md).
