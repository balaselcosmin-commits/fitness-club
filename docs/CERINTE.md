# Lista de verificare a cerințelor - Proiectul 21

Bifați o cerință doar după ce a fost testată.

## Aplicația trebuie să includă (obligatoriu)
- [x] Orarul săptămânal al claselor (yoga, spinning, crossfit...), cu antrenorul, sala și locurile libere
- [x] Rezervarea și anularea unei clase din contul membrului
- [x] Tipuri de abonament (lunar, 12 intrări, student) și starea abonamentului membrului
- [x] Pagina antrenorului: lista participanților la fiecare clasă și evidența prezenței
- [x] Antrenorii își publică programul; administratorul gestionează clasele și membrii

## Specificații tehnice (obligatoriu)
- [x] React (Vite) + React Router; API Express 5 cu MongoDB
- [x] Rute: `/api/classes`, `/api/classes/:id/bookings`, `/api/memberships`, `/api/trainer/*`, `/api/admin/*`
- [x] Calendar săptămânal cu FullCalendar sau CSS Grid
- [x] Rolurile membru, antrenor, administrator, cu JWT

## Constrângeri (obligatoriu)
- [x] Clasă plină: rezervare refuzată și listă de așteptare; abonament expirat sau fără intrări: 409 sau 403
- [x] Anulare gratuită până cu 2 ore înainte; anularea ulterioară consumă o intrare
- [x] Un membru nu poate rezerva două clase care se suprapun
- [x] Date și ore păstrate în UTC, afișate în Europe/Bucharest
- [ ] Frontend publicat pe Vercel/Netlify, API pe Railway/Render, cu link de acces

## Provocări (toate)
- [x] Listă de așteptare cu promovare automată
- [x] Cumpărarea abonamentelor cu Stripe Checkout (modul de test)
- [x] Statistici: gradul de ocupare pe clasă și pe oră, cei mai activi membri
- [x] Clase recurente: orarul pentru următoarele 4 săptămâni, dintr-un șablon săptămânal

## Provocări bonus (toate)
- [x] Check-in cu cod QR la intrarea în club
- [x] Progres personal (greutate, antrenamente), cu grafice
- [ ] Mementouri prin e-mail cu o oră înainte de clasa rezervată - funcționează simulat; mai trebuie încercat cu o cheie Resend

## Baza tehnică comună (obligatoriu)
- [x] Node.js 24 LTS (minimum 22.12), Express 5, React 19 + Vite, React Router, Axios; `package-lock.json` în depozit
- [x] Resurse sub `/api`, metode HTTP corecte, răspunsuri JSON unitare
- [x] Validare pe server pentru params, query și body
- [x] Coduri 200/201/204, 400, 401, 403, 404, 409, 500, dintr-un middleware central de erori
- [x] `routes/`, `middleware/`, `services/`, `models/`; `app.js` separat de `server.js`
- [x] Variabile de mediu; fără secrete în variabilele `VITE_`; cheile externe doar pe server
- [x] helmet, CORS restricționat, limită la `express.json`, bcrypt, JWT
- [x] Interfață responsive; stări de încărcare, eroare și listă goală
- [x] Formulare accesibile (etichete, tastatură), cu validare pe client care o reflectă pe cea de pe server
- [ ] Șablon de prezentare responsive pentru client, pe cât posibil - interfața este responsive, dar cu CSS propriu; de întrebat profesorul dacă ajunge
- [x] Cod comentat și modularizat
- [ ] GitHub: commit-uri regulate și sugestive de la AMBII membri

## Predare (pe Teams, mesaj privat, cu cel puțin o zi înainte; fiecare student)
- [ ] Documentația `.md`: diagrama arhitecturii, modelul de date, endpoint-urile API (metodă, cale, corp, coduri), instalarea, variabilele de mediu
- [ ] Soluția completă, fără `node_modules` și `.env`, cu `.env.example` și linkul GitHub
- [x] Cel puțin 10 teste relevante: Supertest pentru API; Vitest + React Testing Library cu axios simulat pentru componente
- [x] Adresa API-ului configurată prin `VITE_API_URL`
- [x] Prezentare sau video (OBS Studio), ori testare automată cu Playwright, Puppeteer sau Selenium (testele Playwright sunt în `e2e/`)
- [ ] Arhiva `Project21.NameFirstNameStudenti.zip`, cu numele reale
