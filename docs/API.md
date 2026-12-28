# Endpoint-urile API

Prefix: `/api`. Răspuns reușit: `{ "success": true, "data": ... }`. Eroare: `{ "success": false, "message": "...", "details": [{ "field", "message" }] }`, unde `details` apare doar la validare. Unele erori au și un `code` fix, pentru frontend: `CLASS_FULL`, `NO_ENTRIES`, `NO_MEMBERSHIP`.

Rutele protejate cer antetul `Authorization: Bearer <token>`. Token-ul este valabil 24 de ore.

Coduri comune: 400 date invalide, 401 neautentificat, 403 rol nepermis, 404 inexistent, 409 conflict, 429 prea multe cereri, 500 eroare neprevăzută.

| Metodă și cale | Acces | Corp / parametri | Răspunsuri |
| --- | --- | --- | --- |
| `GET /health` | oricine | - | 200 |
| `POST /auth/register` | oricine | `name`, `email`, `password` (8-72), `phone?` | 201 `{ user, token }`; 400; 409 e-mail existent |
| `POST /auth/login` | oricine | `email`, `password` | 200 `{ user, token }`; 400; 401; 403 cont dezactivat; 429 după 10 eșecuri în 15 minute |
| `GET /auth/me` | autentificat | - | 200 utilizatorul curent; 401 |
| `GET /admin/users` | administrator | query: `role?`, `search?`, `page?`, `limit?` | 200 `{ items, total, page, pages }`; 400; 401; 403 |
| `PATCH /admin/users/:id` | administrator | `role?`, `active?` (cel puțin unul) | 200; 400; 401; 403; 404; 409 propriul cont sau antrenor cu clase viitoare |
| `GET /classes` | oricine | query: `from?`, `to?` (ISO cu fus orar, maximum 42 de zile), `type?`, `trainer?`; implicit săptămâna curentă | 200; 400 |
| `GET /classes/:id` | oricine | - | 200; 400; 404 |
| `POST /classes/:id/bookings` | membru | - | 201 rezervarea; 403 fără abonament valabil la data clasei; 404; 409 clasă plină, fără intrări, suprapunere, dublură, clasă începută sau anulată |
| `DELETE /classes/:id/bookings` | membru | - | 200 rezervarea anulată, cu `lateCancellation`; 404; 409 clasă începută sau prezență deja înregistrată |
| `GET /bookings/me` | membru | - | 200 `{ upcoming, history }` |
| `GET /memberships` | oricine | - | 200 tipurile de abonament |
| `GET /memberships/me` | membru | - | 200 `{ current, items }` |
| `GET /admin/users/:id/memberships` | administrator | - | 200 `{ current, items }` |
| `POST /admin/memberships` | administrator | `user`, `plan` (`monthly`, `entries12`, `student`) | 201; 400; 404 |

## Gestionarea claselor
Aceleași rute există la `/trainer` (antrenorul, doar clasele proprii) și la `/admin` (administratorul, toate clasele).

| Metodă și cale | Corp / parametri | Răspunsuri |
| --- | --- | --- |
| `GET .../classes` | query ca la `/classes` | 200 |
| `POST .../classes` | `title`, `type`, `room`, `capacity`, `startsAt`, `durationMinutes`, `description?`, `trainer` (doar administratorul) | 201; 400; 409 sală sau antrenor ocupat |
| `PATCH .../classes/:id` | oricare dintre câmpurile de mai sus | 200; 400; 403; 404; 409 inclusiv schimbarea orei când există rezervări |
| `DELETE .../classes/:id` | - | 200 `{ cancelledBookings }`; 403; 404; 409. Clasa rămâne în bază ca anulată, iar intrările se returnează |
| `GET .../classes/:id/participants` | - | 200 `{ gymClass, participants }`; 403; 404 |
| `PATCH .../bookings/:id/attendance` | `attendance`: `present`, `absent`, `unmarked` | 200; 400; 403; 404; 409 cu mai mult de 30 de minute înainte de clasă |

## Conturi
Înregistrarea creează mereu un membru. Antrenorii își fac un cont obișnuit, iar administratorul le schimbă rolul.
