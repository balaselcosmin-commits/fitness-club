# Endpoint-urile API

Prefix: `/api`. Răspuns reușit: `{ "success": true, "data": ... }`. Eroare: `{ "success": false, "message": "...", "details": [{ "field", "message" }] }`, unde `details` apare doar la validare.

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

Înregistrarea creează mereu un membru. Antrenorii își fac un cont obișnuit, iar administratorul le schimbă rolul.
