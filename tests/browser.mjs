import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const csv = (text) => ({ name: 'input.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return readFile(await file.path());
}

async function visit(page, path) {
  const response = await page.goto(path);
  assert.equal(response.status(), 200, path);
  const links = await page.locator('a[href]').evaluateAll((anchors) => anchors.map((a) => a.href));
  for (const link of new Set(links)) {
    assert.equal(new URL(link).origin, baseURL);
    const target = await page.request.head(link, { maxRedirects: 0 });
    assert.ok(target.ok(), link + ' returned HTTP ' + target.status());
  }
  // Also decode gallery items below the fold and each unselected decoration.
  const assets = await page
    .locator('img[src], #imgSelect option[value^="img/"]')
    .evaluateAll((items) => items.map((item) => item.src || item.value));
  for (const src of new Set(assets)) {
    const valid = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      return image.decode().then(
        () => image.naturalWidth > 0,
        () => false,
      );
    }, src);
    assert.ok(valid, 'Cannot decode ' + src);
  }
}

async function checkWidth(page) {
  const excess = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(excess <= 0, page.url() + ' overflows by ' + excess + 'px');
}

async function navigation(page) {
  await page.setViewportSize({ width: 320, height: 760 });
  await visit(page, '/');
  await checkWidth(page);
  const slide = page.locator('.slide:visible');
  assert.match(await slide.getAttribute('src'), /card1\.png$/);
  await page.click('.prev');
  assert.match(await slide.getAttribute('src'), /card4\.png$/);
  await page.click('.next');
  assert.match(await slide.getAttribute('src'), /card1\.png$/);
  for (const route of ['/login.php', '/register.php']) {
    await visit(page, route);
    await page.locator('form').waitFor();
    await checkWidth(page);
  }
  console.log('Mobile homepage, carousel wraparound and account forms passed');
}

async function editor(page) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit(page, '/create-card.html');
  await page.setInputFiles('#csvInput', 'examples/preset.csv');
  await page.locator('.sticker-el').nth(2).waitFor();
  assert.equal(await page.inputValue('#cardW'), '560');
  assert.equal(await page.inputValue('#cardH'), '422');
  assert.equal(await page.locator('.sticker-el').count(), 3);

  await page.reload();
  const message = 'Здравей, "Ада"!\nHappy Birthday!';
  await page.fill('#msgInput', message);
  await page.fill('#cardW', '400');
  await page.fill('#cardH', '360');
  await page.selectOption('#imgSelect', 'img/decorations/deco-birthday.png');
  await page.click('#stickerGallery img[src$="stk-heart.png"]');
  const sticker = page.locator('.sticker-el');
  await sticker.scrollIntoViewIfNeeded();
  await sticker.evaluate((image) => image.decode());
  const rect = await sticker.boundingBox();
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 30, { steps: 4 });
  await page.mouse.up();
  const position = () => sticker.evaluate((el) => [el.offsetLeft, el.offsetTop, el.offsetWidth]);
  const dragged = await position();
  assert.ok(Math.abs((await sticker.boundingBox()).x - rect.x - 40) <= 1);

  const png = await download(page, '#saveBtn');
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const decoded = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height);
    return {
      width: image.width,
      height: image.height,
      colors: new Set(new Uint32Array(pixels.data.buffer)).size,
    };
  }, png.toString('base64'));
  assert.deepEqual([decoded.width, decoded.height], [400, 360]);
  assert.ok(decoded.colors > 1, 'Exported PNG is a blank rectangle');

  // Check a real local request. The isolated PHP process has no mail credentials.
  await page.fill('#recipientEmail', 'ada@example.org');
  const [delivery] = await Promise.all([
    page.waitForResponse('/send_card.php'),
    handleDialog(page, () => page.click('#sendBtn'), 'alert'),
  ]);
  assert.equal(delivery.status(), 503);
  assert.equal(await page.textContent('#bulkStatus'), (await delivery.json()).error);
  assert.ok(await page.isEnabled('#sendBtn'));

  const preset = (await download(page, '#saveCsvBtn')).toString('utf8');
  assert.match(preset, /img\/deco-birthday\.png/);
  assert.match(preset, /stk-heart\.png@/);
  await page.reload();
  await page.setInputFiles('#csvInput', csv(preset));
  await sticker.waitFor();
  assert.equal(await page.inputValue('#msgInput'), message);
  assert.equal(await page.inputValue('#imgSelect'), 'img/decorations/deco-birthday.png');
  assert.deepEqual(await position(), dragged);

  await sticker.press('Shift+ArrowLeft');
  assert.equal((await position())[0], dragged[0] - 10);
  await sticker.press('Delete');
  assert.equal(await sticker.count(), 0);

  // A canceled batch must leave the previous design intact.
  const batch = csv('email,message\nada@example.org,Hello\nsam@example.org,Welcome');
  await handleDialog(page, () => page.setInputFiles('#csvInput', batch), 'confirm');
  assert.equal(await page.inputValue('#msgInput'), message);
  // A bad later row must be rejected before the first delivery or confirmation.
  const invalid = csv(
    'email,message,image\nada@example.org,Hello,\nsam@example.org,Welcome,not-an-image',
  );
  await handleDialog(page, () => page.setInputFiles('#csvInput', invalid), 'alert');
  for (const row of ['sam@example.3d,Hi', 'sam@example.org,Bad\0subject']) {
    const badBatch = csv('email,subject,message\nada@example.org,Hi,Hello\n' + row + ',Welcome');
    await handleDialog(page, () => page.setInputFiles('#csvInput', badBatch), 'alert');
  }
  assert.equal(await page.inputValue('#msgInput'), message);

  await page.setViewportSize({ width: 320, height: 760 });
  await checkWidth(page);
  console.log(
    'Legacy preset, sticker drag, decoded PNG, disabled mail, CSV round trip and batch cancellation passed',
  );
}

async function handleDialog(page, action, type, accept = false) {
  const result = page.waitForEvent('dialog').then(async (dialog) => {
    if (accept && dialog.type() === 'confirm') await dialog.accept();
    else await dialog.dismiss();
    assert.equal(dialog.type(), type, dialog.message());
  });
  await Promise.all([result, action()]);
}

async function bulk(page, submissions) {
  await visit(page, '/bulk_send.html');
  const upload = page.locator('#csvFile');
  await upload.setInputFiles('tests/fixtures/invalid-recipients.csv');
  await page.locator('#errorMsg').waitFor();
  assert.equal(await page.isVisible('#step2'), false);
  await upload.setInputFiles('examples/recipients.csv');
  await page.locator('#step2').waitFor();
  assert.equal(await page.isVisible('#step3'), false);
  await page.click('#backToStep1Btn');

  const greeting = 'Честит празник!\nОт Ана';
  await upload.setInputFiles(csv('име,имейл,пожелание\nAda,ada@example.org,"' + greeting + '"'));
  await page.locator('#step2').waitFor();
  assert.equal(await page.innerText('#previewTable tbody td:last-child'), greeting);
  await page.click('#toStep3Btn');
  assert.equal(await page.innerText('#card h2'), greeting);
  await page.click('#backToStep2Btn');
  await page.click('#backToStep1Btn');

  const rows = Array.from(
    { length: 7 },
    (_, i) => 'Ada' + i + ',ada' + i + '@example.org,"Hello, ""Ada"" ' + i + '!"',
  );
  await upload.setInputFiles(csv('\ufeffиме,имейл,пожелание\r\n' + rows.join('\r\n')));
  await page.locator('#step2').waitFor();
  const table = page.locator('#previewTable tbody tr');
  assert.equal(await table.count(), 6);
  assert.equal(await table.first().locator('td').last().textContent(), 'Hello, "Ada" 0!');
  await page.locator('#pagination button').getByText('2', { exact: true }).click();
  assert.equal(await table.count(), 1);
  assert.match(await table.first().textContent(), /ada6@example\.org/);
  await checkWidth(page);

  await page.click('#toStep3Btn');
  await page.click('#templateSelector label:nth-of-type(2) img');
  assert.match(
    await page.locator('#card').evaluate((el) => getComputedStyle(el).backgroundImage),
    /template2\.jpg/,
  );
  await page.click('#nextBtn');
  assert.equal(await page.textContent('#card h2'), 'Hello, "Ada" 1!');
  await page.click('#prevBtn');
  assert.match(await page.textContent('#cardIndexInfo'), /1\s*\/\s*7/);
  await page.click('#backToStep2Btn');
  await page.click('#toStep3Btn');
  await checkWidth(page);

  const send = () => page.click('#sendAllBtn');
  await handleDialog(page, send, 'confirm');
  assert.equal(submissions.length, 0);
  await handleDialog(page, send, 'confirm', true);
  await page.locator('#progressText').filter({ hasText: 'Mock failure' }).waitFor();
  assert.equal(await page.locator('#progressBar').evaluate((bar) => bar.value), 1);
  assert.ok(await page.isDisabled('#sendAllBtn'));
  assert.ok(await page.isEnabled('#backToStep2Btn'));
  assert.deepEqual(
    submissions.map((row) => row.email),
    ['ada0@example.org', 'ada1@example.org'],
  );
  for (const row of submissions) assert.match(row.image, /^data:image\/png;base64,iVBORw0KGgo/);
  console.log(
    'Mobile CSV validation, pagination, template preview and partial delivery recovery passed',
  );
}

const { url: baseURL, stop } = await startServer();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await browser.newPage({ baseURL, reducedMotion: 'reduce' });
  page.setDefaultTimeout(15000);
  const errors = [];
  const submissions = [];
  const attempts = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('response', (res) => {
    if (res.status() === 503 && res.url() === baseURL + '/send_card.php') return;
    if (res.status() === 502 && res.url() === baseURL + '/send_card_email.php') return;
    if (res.status() >= 400) {
      errors.push(res.status() + ' ' + res.url());
    }
  });
  // Keep the browser offline and exercise one successful submission followed by failure.
  await page.route('**/*', (route) => {
    const request = route.request();
    if (request.url() === baseURL + '/send_card_email.php' && request.method() === 'POST') {
      submissions.push(request.postDataJSON());
      return submissions.length === 1
        ? route.fulfill({ json: { ok: true } })
        : route.fulfill({ status: 502, json: { error: 'Mock failure' } });
    }
    if (request.url() === baseURL + '/send_card.php' && request.method() === 'POST') {
      attempts.push(request.postDataJSON().to);
      return route.continue();
    }
    if (new URL(request.url()).origin !== baseURL || request.method() !== 'GET') {
      errors.push('Unexpected request: ' + request.url());
      return route.abort();
    }
    return route.continue();
  });
  await navigation(page);
  await editor(page);
  assert.deepEqual(attempts, ['ada@example.org'], 'A canceled or invalid preset was submitted');
  assert.deepEqual(errors, []);
  await bulk(page, submissions);
  assert.deepEqual(errors, []);
} finally {
  await stop();
  await browser?.close();
}
