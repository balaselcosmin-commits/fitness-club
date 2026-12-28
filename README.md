# Fitness Club

Aplicație web pentru o sală de fitness: rezervări la clase și abonamente (Proiectul 21, Dezvoltarea sistemelor Web).

- `backend/` - API REST (Node.js, Express 5, MongoDB)
- `frontend/` - client React (Vite)
- `docs/` - documentația proiectului

## Pornire rapidă (backend)
Din `backend/`: `npm install`, copiați `.env.example` ca `.env` și completați-l, apoi `npm run seed` (date demo) și `npm run dev`.
Testele: `npm test`. Prima rulare descarcă un MongoDB temporar, deci durează mai mult.

Dacă toate testele eșuează pe Windows cu „Cannot read properties of undefined (reading 'config')”, terminalul este deschis în `c:\...` cu literă mică. Rulați `cd C:\...` cu literă mare.

Modelul de date și conturile demo: [docs/MODEL-DATE.md](docs/MODEL-DATE.md).
Endpoint-urile: [docs/API.md](docs/API.md).
