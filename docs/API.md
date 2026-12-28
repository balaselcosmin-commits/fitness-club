# Endpoint-urile API

Prefix: `/api`. Răspuns reușit: `{ "success": true, "data": ... }`. Eroare: `{ "success": false, "message": "...", "details": [{ "field", "message" }] }`, unde `details` apare doar la validare. Unele erori au și un `code` fix, pentru frontend: `CLASS_FULL`, `NO_ENTRIES`, `NO_MEMBERSHIP`, `HAS_FREE_SPOTS`, `PAYMENTS_DISABLED`.

Rutele protejate cer antetul `Authorization: Bearer <token>`. Token-ul este valabil 24 de ore.

Coduri comune: 400 date invalide, 401 neautentificat, 403 rol nepermis, 404 inexistent, 409 conflict, 429 prea multe cereri, 500 eroare neprevăzută.

| Metodă și cale | Acces | Corp / parametri | Răspunsuri |
| --- | --- | --- | --- |
| `GET /health` | oricine | - | 200 |
| `POST /auth/register` | oricine | `name`, `email`, `password` (8-72), `phone?` | 201 `{ user, token }`; 400; 409 e-mail existent |
| `POST /auth/login` | oricine | `email`, `password` | 200 `{ user, token }`; 400; 401; 403 cont dezactivat; 429 după 10 eșecuri în 15 minute |
| `GET /auth/me` | autentificat | - | 200 utilizatorul curent; 401 |
| `GET /auth/qr` | membru | - | 200 `{ token }`, codul de acces în club, valabil 5 minute; 401; 403 |
| `GET /progress` | membru | - | 200 înregistrările proprii, în ordinea datei |
| `POST /progress` | membru | `date` (`AAAA-LL-ZZ`, nu în viitor), `weightKg?` (25-350), `workoutMinutes?` (1-600), `note?`; cel puțin greutatea sau antrenamentul | 201; 400 |
| `DELETE /progress/:id` | membru | - | 204; 404 și pentru înregistrarea altui membru |
| `GET /admin/users` | administrator | query: `role?`, `search?`, `page?`, `limit?` | 200 `{ items, total, page, pages }`; 400; 401; 403 |
| `PATCH /admin/users/:id` | administrator | `role?`, `active?` (cel puțin unul) | 200; 400; 401; 403; 404; 409 propriul cont sau antrenor cu clase viitoare |
| `GET /classes` | oricine | query: `from?`, `to?` (ISO cu fus orar, maximum 42 de zile), `type?`, `trainer?`; implicit săptămâna curentă | 200; 400 |
| `GET /classes/:id` | oricine | - | 200; 400; 404 |
| `POST /classes/:id/bookings` | membru | - | 201 rezervarea; 403 fără abonament valabil la data clasei; 404; 409 clasă plină, fără intrări, suprapunere, dublură, clasă începută sau anulată |
| `DELETE /classes/:id/bookings` | membru | - | 200 rezervarea anulată, cu `lateCancellation`; 404; 409 clasă începută sau prezență deja înregistrată |
| `POST /classes/:id/waitlist` | membru | - | 201 înscrierea, cu `position`; 403; 404; 409 deja înscris, suprapunere, fără intrări sau clasa are locuri libere |
| `DELETE /classes/:id/waitlist` | membru | - | 204; 404 |
| `GET /bookings/me` | membru | - | 200 `{ upcoming, history, waitlist }` |
| `GET /memberships` | oricine | - | 200 tipurile de abonament |
| `GET /memberships/me` | membru | - | 200 `{ current, items }` |
| `POST /memberships/checkout` | membru | `plan` (`monthly`, `entries12`) | 201 `{ url }`, pagina de plată Stripe; 400; 403 abonament de student; 404; 502 Stripe nu răspunde; 503 plata online este oprită |
| `POST /memberships/confirm` | membru | `sessionId` | 200 abonamentul; 400; 403 plata altui cont; 404; 409 plată nefinalizată; 502; 503 |
| `POST /memberships/webhook` | Stripe, cu semnătură | evenimentul Stripe, nemodificat | 200; 400 semnătură greșită; 404; 503 |
| `GET /admin/users/:id/memberships` | administrator | - | 200 `{ current, items }` |
| `POST /admin/memberships` | administrator | `user`, `plan` (`monthly`, `entries12`, `student`) | 201; 400; 404 |

## Statistici
`GET /admin/stats?days=30` (administrator; `days` între 1 și 365) întoarce 200, 400, 401 sau 403:

| Câmp | Ce conține |
| --- | --- |
| `classes`, `bookings` | clasele ținute în ultimele `days` zile și rezervările lor; clasele anulate și cele viitoare nu se numără |
| `occupancyRate` | rezervări / locuri, între 0 și 1; `null` dacă nu a fost nicio clasă |
| `attendanceRate` | prezenți / (prezenți + absenți); `null` dacă nu s-a notat nicio prezență |
| `byClass`, `byHour` | `{ key, classes, booked, capacity, rate }` pe titlul clasei și pe ora de început (ora României) |
| `topMembers` | primii 5 membri după numărul de prezențe: `{ _id, name, visits }` |

## Gestionarea claselor
Aceleași rute există la `/trainer` (antrenorul, doar clasele proprii) și la `/admin` (administratorul, toate clasele).

| Metodă și cale | Corp / parametri | Răspunsuri |
| --- | --- | --- |
| `GET .../classes` | query ca la `/classes` | 200 |
| `POST .../classes` | `title`, `type`, `room`, `capacity`, `startsAt`, `durationMinutes`, `description?`, `trainer` (doar administratorul) | 201; 400; 409 sală sau antrenor ocupat |
| `PATCH .../classes/:id` | oricare dintre câmpurile de mai sus | 200; 400; 403; 404; 409 inclusiv schimbarea orei când există rezervări |
| `DELETE .../classes/:id` | - | 200 `{ cancelledBookings }`; 403; 404; 409. Clasa rămâne în bază ca anulată, iar intrările se returnează |
| `GET .../classes/:id/participants` | - | 200 `{ gymClass, participants, waitlist }`; 403; 404 |
| `POST .../checkin` | `token`, din codul QR | 200 `{ member, gymClass }`; 400 cod greșit sau expirat; 403 cont inactiv sau fără abonament valabil |
| `PATCH .../bookings/:id/attendance` | `attendance`: `present`, `absent`, `unmarked` | 200; 400; 403; 404; 409 cu mai mult de 30 de minute înainte de clasă |

## Check-in cu cod QR
Membrul deschide codul din „Contul meu”, iar antrenorul sau administratorul îl scanează cu camera ori lipește textul lui. Dacă membrul are o clasă în desfășurare sau care începe în cel mult 30 de minute, prezența se notează automat. Altfel, intră doar cu un abonament valabil. Codul nu poate fi folosit pentru autentificare. Camera funcționează doar pe HTTPS sau pe `localhost`.

## Mementouri prin e-mail
Serverul verifică în fiecare minut rezervările claselor care încep în cel mult o oră și trimite câte un singur e-mail pentru fiecare. Dacă trimiterea eșuează, încearcă din nou. Fără `RESEND_API_KEY` și pentru adresele demo `@example.com`, mesajul apare doar în consolă. Dacă găzduirea oprește serverul când nu are vizitatori, mementourile nu pleacă în acel timp.

## Clase recurente
Un șablon este un rând din orarul săptămânal („Yoga, în fiecare luni la 18:00”). Rutele sunt doar pentru administrator.

| Metodă și cale | Corp / parametri | Răspunsuri |
| --- | --- | --- |
| `GET /admin/templates` | - | 200 șabloanele, în ordinea zilei și a orei |
| `POST /admin/templates` | `title`, `type`, `room`, `capacity`, `trainer`, `weekday` (1 = luni ... 7 = duminică), `startTime` (`HH:mm`, ora României), `durationMinutes`, `description?` | 201; 400 |
| `PATCH /admin/templates/:id` | oricare dintre câmpurile de mai sus sau `active` | 200; 400; 404 |
| `DELETE /admin/templates/:id` | - | 204; 404 |
| `POST /admin/templates/generate` | - | 200 `{ created, existing, skipped: [{ template, title, startsAt, reason }] }` |

Generarea creează clasele care lipsesc din următoarele 4 săptămâni (28 de zile) și poate fi rulată oricând fără să dubleze orarul:
- un șablon dă cel mult o clasă pe săptămână, deci una anulată sau mutată la altă oră în aceeași săptămână nu este creată din nou;
- clasele care s-ar suprapune cu altele (sala sau antrenorul) și cele ale antrenorilor inactivi apar în `skipped`, cu motivul;
- modificarea, oprirea (`active: false`) sau ștergerea unui șablon nu schimbă clasele deja generate, pentru că pot avea rezervări.

## Promovarea de pe lista de așteptare
Se face automat, în aceeași tranzacție care eliberează locul: anularea unei rezervări, dezactivarea unui cont sau mărirea capacității. Membrii sunt verificați din nou în ordinea înscrierii; cei neeligibili sunt săriți și rămân pe listă. Promovarea consumă o intrare, iar rezervarea are `fromWaitlist: true`.

## Plata online
1. Serverul creează pagina Stripe Checkout cu prețul din baza de date. Datele cardului ajung doar la Stripe.
2. După plată, Stripe trimite notificarea semnată la `/memberships/webhook`. Serverul verifică semnătura și activează abonamentul.
3. Când membrul revine în site, `/memberships/confirm` întreabă direct Stripe dacă plata s-a încheiat, deci abonamentul apare și dacă notificarea întârzie.

Ambele căi folosesc identificatorul plății, unic în bază, deci o plată activează un singur abonament. Abonamentul de student nu se vinde online, pentru că cere verificarea carnetului.

## Conturi
Înregistrarea creează mereu un membru. Antrenorii își fac un cont obișnuit, iar administratorul le schimbă rolul.
