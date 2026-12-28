# Testele

| Suită | Unde | Teste | Ce folosește | Comandă |
| --- | --- | --- | --- | --- |
| API | `backend/tests/` | 231 | Vitest, Supertest, MongoDB temporar | `npm test` în `backend/` |
| Interfață | `frontend/src/__tests__/` | 36 | Vitest, React Testing Library, axios simulat | `npm test` în `frontend/` |
| Cap-coadă | `e2e/` | 8 | Playwright, aplicația pornită cu date demo | `npm test` în `e2e/` |

Testele nu ating niciodată baza din Atlas, Stripe sau serviciul de e-mail. Pentru Playwright, prima dată rulați și `npx playwright install chromium`. Portul 5000 și portul 5173 trebuie să fie libere.

## Ce test dovedește fiecare cerință

| Cerință | Fișier |
| --- | --- |
| Orarul, publicarea și anularea claselor, prezența | `backend/tests/classes.test.js`, `frontend/src/__tests__/manage.test.jsx` |
| Rezervare, clasă plină, abonament lipsă sau fără intrări, regula celor 2 ore, suprapuneri | `backend/tests/bookings.test.js` |
| Ultimul loc cerut simultan de mai mulți membri | `backend/tests/bookings.test.js`, „Cereri simultane” |
| Lista de așteptare și promovarea automată | `backend/tests/waitlist.test.js` |
| Autentificare JWT, roluri, protecția la ghicirea parolei | `backend/tests/auth.test.js` |
| UTC și Europe/Bucharest, inclusiv la schimbarea orei | `backend/tests/rules.test.js`, `templates.test.js`, `stats.test.js` |
| Clase recurente pe 4 săptămâni | `backend/tests/templates.test.js` |
| Plata Stripe și webhook-ul semnat | `backend/tests/payments.test.js` |
| Statistici | `backend/tests/stats.test.js` |
| Check-in QR, progres personal, mementouri | `backend/tests/bonus.test.js` |
| Coduri de eroare, limită de corp, CORS, helmet, configurare | `backend/tests/app.test.js`, `config.test.js` |
| Formulare: validare, erori de la server, etichete accesibile | `frontend/src/__tests__/pages.test.jsx`, `manage.test.jsx` |
| Fluxurile complete în browser, inclusiv pe ecran de telefon | `e2e/club.spec.js` |

## Verificat manual
- Plata pe pagina Stripe adevărată, cu cardul de test: reușită pe 28 decembrie 2026.
- Încă neîncercate: un e-mail real prin Resend și scanarea codului QR cu o cameră adevărată.
