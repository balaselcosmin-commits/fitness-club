# Modelul de date

```mermaid
erDiagram
  User ||--o{ Membership : "cumpără"
  MembershipPlan ||--o{ Membership : "tipul"
  User ||--o{ ClassTemplate : "antrenor"
  User ||--o{ GymClass : "antrenor"
  ClassTemplate |o--o{ GymClass : "generează"
  User ||--o{ Booking : "rezervă"
  GymClass ||--o{ Booking : "participanți"
  Membership ||--o{ Booking : "plătește intrarea"
  User ||--o{ ProgressEntry : "își notează"
  User ||--o{ WaitlistEntry : "așteaptă"
  GymClass ||--o{ WaitlistEntry : "listă de așteptare"
```

| Model | Ce păstrează | Detalii importante |
| --- | --- | --- |
| `User` | membri, antrenori, administratori | e-mail unic; hash-ul parolei nu apare în răspunsuri |
| `MembershipPlan` | tipurile de abonament în vânzare | prețul este număr întreg, în bani |
| `Membership` | abonamentul unui membru | copiază numele și prețul planului; `entriesLeft: null` = nelimitat; starea se calculează, nu se salvează |
| `ClassTemplate` | un rând din orarul săptămânal | ziua 1-7 și ora României, ca text |
| `GymClass` (colecția `classes`) | o clasă cu dată concretă | date în UTC; `bookedCount` permite ocuparea atomică a locului |
| `Booking` | rezervarea, anularea și prezența | o singură rezervare activă pe membru și clasă |
| `WaitlistEntry` | lista de așteptare | ordinea după `createdAt`; numărul celor care așteaptă este și în `GymClass.waitlistCount` |
| `ProgressEntry` | jurnalul personal: greutate, antrenament, notă | `date` este zi calendaristică, ca text; îl vede doar membrul |
| `Lock` | un singur document tehnic | face ca modificările de orar să se execute pe rând |

`Membership.stripeSessionId` apare doar la abonamentele plătite online. `Booking.reminderSentAt` arată când a plecat mementoul prin e-mail.

## Indecși unici
- `User.email`, `MembershipPlan.code`
- `Booking (user, gymClass)`, doar pentru `status: booked`: după anulare se poate rezerva din nou
- `WaitlistEntry (user, gymClass)`, doar pentru `status: waiting`
- `Membership.stripeSessionId`, doar când există: o plată activează un singur abonament
- `GymClass (template, startsAt)`: generarea repetată nu dublează orarul

## Date demo
Din `backend/`, după completarea `SEED_PASSWORD` în `.env`:
- `npm run seed` încarcă datele doar dacă baza este goală;
- `npm run seed:reset` **șterge** colecțiile aplicației și reîncarcă datele, raportate la ziua curentă.

Toate conturile au parola `SEED_PASSWORD`.

| Cont | Scenariu |
| --- | --- |
| `admin@example.com` | administrator |
| `elena@`, `radu@`, `sorina@example.com` | antrenori |
| `ana@example.com` | abonament lunar activ; are și jurnal de progres |
| `ioana@example.com` | abonament student activ |
| `mihai@example.com` | 12 intrări, 5 rămase; o anulare la timp și una târzie |
| `expirat@example.com` | abonament expirat |
| `faraintrari@example.com` | 12 intrări, toate consumate |
| `nou@example.com` | fără abonament |

Una dintre clasele „Antrenament funcțional” este plină și are 2 membri în așteptare. Joi, Crossfit și Zumba se suprapun intenționat.
