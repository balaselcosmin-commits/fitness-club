# Publicarea aplicației

API-ul stă pe Render, interfața pe Vercel, iar datele în MongoDB Atlas. Toate au plan gratuit. Cheile și parolele se scriu doar în panourile acestor servicii și în `backend/.env`, niciodată în Git sau în chat.

## 1. Baza de date (MongoDB Atlas)
1. Pe https://cloud.mongodb.com creați un cluster gratuit (Free).
2. La Database Access, adăugați un utilizator cu o parolă doar din litere și cifre.
3. La Network Access, adăugați `0.0.0.0/0`. Serverul gratuit Render nu are o adresă IP fixă, deci baza rămâne protejată de utilizator și parolă.
4. La Connect > Drivers, copiați adresa. Puneți parola și scrieți `fitness-club` înainte de `?`: `...mongodb.net/fitness-club?...`

## 2. Datele demo
1. În `backend/.env` completați `MONGODB_URI` cu adresa de mai sus și `SEED_PASSWORD` cu o parolă nouă, pentru conturile demo.
2. În `backend/` rulați `npm install`, apoi `npm run seed`. Comanda refuză să scrie peste date existente.

Orarul demo acoperă săptămâna curentă și următoarele 3. Dacă a trecut mai mult timp, administratorul apasă „Generează orarul”.

## 3. API-ul (Render)
La https://dashboard.render.com alegeți New > Web Service și dați adresa publică a depozitului GitHub.

| Câmp | Valoare |
| --- | --- |
| Branch | `main` |
| Region | Frankfurt |
| Root Directory | `backend` |
| Build Command | `npm ci --omit=dev` |
| Start Command | `npm start` |
| Instance Type | Free |
| Health Check Path | `/api/health` |

| Variabilă | Valoare |
| --- | --- |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `24` |
| `TRUST_PROXY` | `3` |
| `MONGODB_URI` | adresa de la pasul 1 |
| `JWT_SECRET` | o valoare nouă, de la butonul Generate |
| `CLIENT_URLS` | adresa Vercel, fără `/` la final (o aflați la pasul 4) |
| `STRIPE_SECRET_KEY` | cheia de test `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | de la pasul 5 |
| `RESEND_API_KEY` | opțional, pentru mementouri |

Verificare: `https://NUMELE-SERVICIULUI.onrender.com/api/health` arată `"database":"connected"`.

## 4. Interfața (Vercel)
Planul gratuit Vercel importă din GitHub doar depozitele al căror proprietar sunteți. Altfel, publicați de pe calculator, din `frontend/`:
1. `npx vercel login`
2. `npx vercel --prod --build-env VITE_API_URL=https://NUMELE-SERVICIULUI.onrender.com/api`

Puneți apoi adresa primită la `CLIENT_URLS`, în Render. `vercel.json` face ca adresele precum `/orar` să meargă și la reîncărcarea paginii.

## 5. Notificarea Stripe
În Stripe, în modul de test, adăugați un webhook către `https://NUMELE-SERVICIULUI.onrender.com/api/memberships/webhook`, cu evenimentele `checkout.session.completed` și `checkout.session.async_payment_succeeded`. Copiați codul `whsec_...` în `STRIPE_WEBHOOK_SECRET`.

## De știut
- Render oprește serverul gratuit după 15 minute fără vizitatori. Prima cerere de după poate dura aproape un minut, iar mementourile nu pleacă în acel timp. Deschideți aplicația cu câteva minute înainte de susținere.
- Interfața publicată nu are butoanele de conturi demo; intrați cu adresa și `SEED_PASSWORD`.
