import { expect, test } from '@playwright/test';
import jsQR from 'jsqr';

const PASSWORD = 'Parola123!';

async function signIn(page, name) {
  await page.goto('/autentificare');
  await page.getByLabel('E-mail').fill(`${name}@example.com`);
  await page.getByLabel('Parolă').fill(PASSWORD);
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  await expect(page.getByRole('button', { name: 'Ieși din cont' })).toBeVisible();
}
const signOut = (page) => page.getByRole('button', { name: 'Ieși din cont' }).click();
const nextWeek = async (page) => {
  await page.getByRole('button', { name: 'Săptămâna următoare' }).click();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
};
const openSchedule = async (page) => {
  await page.getByRole('link', { name: 'Orar', exact: true }).click();
  // Peste două săptămâni: datele demo au rezervări doar în primele 8 zile.
  await nextWeek(page);
  await nextWeek(page);
};

test('un membru nou cumpără 12 intrări, rezervă, este oprit la suprapunere și anulează', async ({ page }) => {
  await page.goto('/inregistrare');
  await page.getByLabel('Nume').fill('Teodora Test');
  await page.getByLabel('E-mail').fill('teodora@example.com');
  await page.getByLabel('Parolă').fill(PASSWORD);
  await page.getByRole('button', { name: 'Creează cont' }).click();

  // Fără abonament, rezervarea este refuzată.
  await openSchedule(page);
  const crossfit = page.getByRole('button', { name: /18:00–19:00 Crossfit/ }).last(); // joi
  await crossfit.click();
  await page.getByRole('button', { name: 'Rezervă locul' }).click();
  await expect(page.getByRole('alert')).toContainText('abonament');
  await page.getByRole('link', { name: 'Vezi abonamentele' }).click();

  // Plata este simulată în modul demo, dar trece prin aceleași rute ca plata Stripe.
  await page.getByRole('button', { name: 'Cumpără abonamentul 12 intrări' }).click();
  await expect(page.getByText('Plata a fost simulată')).toBeVisible();
  await expect(page.getByText('12 intrări rămase')).toBeVisible();
  await expect(page).toHaveURL(/\/cont$/);

  // Rezervarea consumă o intrare, iar Zumba de la 18:30 se suprapune cu ea.
  await openSchedule(page);
  await crossfit.click();
  await page.getByRole('button', { name: 'Rezervă locul' }).click();
  await expect(crossfit).toContainText('Rezervată');
  await page.getByRole('button', { name: /18:30–19:30 Zumba/ }).click();
  await page.getByRole('button', { name: 'Rezervă locul' }).click();
  await expect(page.getByRole('alert')).toContainText('se suprapune');
  await page.getByRole('button', { name: 'Închide' }).click();

  // Anularea din timp întoarce intrarea.
  await page.getByRole('link', { name: 'Contul meu' }).click();
  await expect(page.getByText('11 intrări rămase')).toBeVisible();
  await page.getByRole('button', { name: /^Detalii Crossfit/ }).click();
  await page.getByRole('button', { name: 'Anulează rezervarea' }).click();
  await expect(page.getByText('12 intrări rămase')).toBeVisible();
});

test('locul eliberat ajunge automat la primul membru din așteptare', async ({ page }) => {
  // Antrenorul publică o clasă cu un singur loc, duminică peste două săptămâni.
  await signIn(page, 'radu');
  await nextWeek(page);
  await nextWeek(page);
  await page.getByRole('button', { name: 'Publică o clasă' }).click();
  const dialog = page.getByRole('dialog');
  const date = await page.evaluate(() => {
    const today = new Date(
      `${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(new Date())}T12:00:00Z`,
    );
    today.setUTCDate(today.getUTCDate() + (7 - (today.getUTCDay() || 7)) + 14);
    return today.toISOString().slice(0, 10);
  });
  await dialog.getByLabel('Titlu').fill('Mobilitate');
  await dialog.getByLabel('Sala').selectOption('Sala Mare');
  await dialog.getByLabel('Data').fill(date);
  await dialog.getByLabel('Ora (București)').fill('17:00');
  await dialog.getByLabel('Locuri').fill('1');
  await dialog.getByRole('button', { name: 'Publică clasa' }).click();
  const mobility = page.getByRole('button', { name: /17:00–18:00 Mobilitate/ });
  await expect(mobility).toBeVisible();
  await signOut(page);

  // Mihai (12 intrări, valabile 90 de zile) ocupă locul; Teodora intră pe lista de așteptare.
  await signIn(page, 'mihai');
  await openSchedule(page);
  await mobility.click();
  await page.getByRole('button', { name: 'Rezervă locul' }).click();
  await expect(mobility).toContainText('Rezervată');
  await signOut(page);
  await signIn(page, 'teodora');
  await openSchedule(page);
  await mobility.click();
  await page.getByRole('button', { name: 'Intră pe lista de așteptare' }).click();
  await expect(page.getByText(/pe locul 1 în lista de așteptare/)).toBeVisible();
  await signOut(page);

  await signIn(page, 'mihai');
  await page.getByRole('link', { name: 'Contul meu' }).click();
  await page.getByRole('button', { name: /^Detalii Mobilitate/ }).click();
  await page.getByRole('button', { name: 'Anulează rezervarea' }).click();
  await expect(page.getByText('Rezervarea a fost anulată.')).toBeVisible();
  await signOut(page);

  await signIn(page, 'radu');
  await nextWeek(page);
  await nextWeek(page);
  await mobility.click();
  await expect(page.getByRole('dialog').getByText('teodora@example.com')).toBeVisible();
});

test('administratorul activează un abonament plătit la recepție', async ({ page }) => {
  await signIn(page, 'admin');
  await page.getByRole('link', { name: 'Membri' }).click();
  await page.getByLabel('Caută după nume sau e-mail').fill('nora');
  await page.getByRole('button', { name: 'Caută' }).click();
  await page.getByRole('button', { name: 'Abonamentele pentru Nora Nou' }).click();
  await page.getByLabel('Abonament nou').selectOption('student');
  await page.getByRole('button', { name: 'Activează', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Nelimitat')).toBeVisible();
});

test('administratorul adaugă un șablon și generează orarul fără duplicate', async ({ page }) => {
  await signIn(page, 'admin');
  await page.getByRole('link', { name: 'Clase recurente' }).click();
  await page.getByRole('button', { name: 'Generează orarul' }).click();
  await expect(page.getByText(/clas(ă|e) (nouă|noi)/)).toBeVisible();
  await page.getByRole('button', { name: 'Adaugă șablon' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Titlu').fill('Pilates matinal');
  await dialog.getByLabel('Tip').selectOption('pilates');
  await dialog.getByLabel('Antrenor').selectOption({ label: 'Elena Dumitrescu' });
  await dialog.getByLabel('Ziua').selectOption({ label: 'Vineri' });
  await dialog.getByLabel('Ora (București)').fill('07:00');
  await dialog.getByRole('button', { name: 'Adaugă șablonul' }).click();
  await expect(page.getByRole('row', { name: /Pilates matinal/ })).toBeVisible();
  await page.getByRole('button', { name: 'Generează orarul' }).click();
  await expect(page.getByText(/^4 clase noi/)).toBeVisible();
  await page.getByRole('button', { name: 'Generează orarul' }).click();
  await expect(page.getByText(/^0 clase noi/)).toBeVisible();
});

test('administratorul vede statisticile de prezență', async ({ page }) => {
  await signIn(page, 'admin');
  await page.getByRole('link', { name: 'Statistici' }).click();
  await expect(page.getByRole('row', { name: /^Spinning \d+%/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^18:00–18:59 \d+%/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /\d+ (de )?prezențe/ })).toHaveCount(5);
});

test('codul QR al membrului este acceptat la intrare', async ({ browser }) => {
  const member = await (await browser.newContext()).newPage();
  await signIn(member, 'ana');
  await member.goto('/cont');
  await member.getByRole('button', { name: 'Codul QR de acces' }).click();
  // Citim imaginea cu aceeași bibliotecă folosită la scanarea cu camera.
  const src = await member.getByAltText('Cod QR pentru intrarea în club').getAttribute('src');
  const { data, info } = await member.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return { data: [...ctx.getImageData(0, 0, image.width, image.height).data], info: [image.width, image.height] };
  }, src);
  const code = jsQR(new Uint8ClampedArray(data), ...info).data;

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, 'admin');
  await admin.getByRole('button', { name: 'Check-in cu QR' }).click();
  await admin.getByLabel('Sau lipește codul').fill(code);
  await admin.getByRole('button', { name: 'Verifică' }).click();
  await expect(admin.getByText(/^Ana Popescu: /)).toBeVisible();
});

test('membrul își urmărește progresul în grafice', async ({ page }) => {
  await signIn(page, 'ana');
  await page.getByRole('link', { name: 'Progres' }).click();
  await expect(page.getByRole('img', { name: 'Greutate, de la 68.4 la 66.3 kg' })).toBeVisible();
  await page.getByLabel('Greutate (kg)').fill('65.9');
  await page.getByRole('button', { name: 'Adaugă' }).click();
  await expect(page.getByRole('img', { name: 'Greutate, de la 68.4 la 65.9 kg' })).toBeVisible();
});

test('pe telefon orarul afișează o singură zi, fără derulare orizontală', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/orar');
  await nextWeek(page);
  await page.getByRole('button', { name: /^Marți/ }).click();
  await expect(page.getByRole('button', { name: /–.* Zumba/ })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /–.* Crossfit/ })).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
