import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname, relative, resolve } from 'node:path';
import Papa from 'papaparse';
import postcss from 'postcss';
import { parseRecipients } from '../public/js/recipients.js';
import { startServer } from './server.mjs';

const read = (file) => readFileSync(file, 'utf8');
const files = ['public', 'src', 'tests', 'scripts'].flatMap((dir) =>
  readdirSync(dir, { recursive: true }).map((name) => join(dir, name)),
);
const root = resolve('public');
let references = 0;

function checkLink(file, url) {
  const target = resolve(dirname(file), url);
  assert.ok(
    !relative(root, target).startsWith('..') && existsSync(target),
    file + ' references a missing or non-public file: ' + url,
  );
  references++;
}

for (const file of files) {
  if (file.endsWith('.php')) execFileSync('php', ['-l', file]);
  if (/\.m?js$/.test(file)) execFileSync(process.execPath, ['--check', file]);
  if (file.endsWith('.css')) {
    const css = postcss.parse(read(file), { from: file });
    css.walkDecls((declaration) => {
      for (const match of declaration.value.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
        checkLink(file, match[1]);
      }
    });
  }
  if (/\.(html|php)$/.test(file) && file.startsWith('public')) {
    const html = read(file);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, 'Duplicate ID in ' + file);
    for (const match of html.matchAll(
      /\b(?:(?:src|href|action)=|value=(?="img\/))["']([^"']+)["']/g,
    )) {
      checkLink(file, match[1]);
    }
  }
}

for (const [file, page] of [
  ['card_builder', 'create-card'],
  ['bulk_send', 'bulk_send'],
  ['homepage', 'homepage'],
]) {
  const js = read('public/js/' + file + '.js');
  const html = read('public/' + page + '.html');
  for (const match of js.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    assert.ok(html.includes('id="' + match[1] + '"'), 'Missing control ' + match[1]);
  }
  for (const match of js.matchAll(/fetch\(['"]([^'"]+)['"]/g))
    checkLink('public/' + page + '.html', match[1]);
}
console.log('PHP, JavaScript, CSS, control IDs and %d local references passed.', references);

const parse = (text) => parseRecipients(text, Papa);
const header = 'име, имейл, пожелание\n';
const line = 'Ada,ada@example.org,';
const valid = line + '"Hello, ""Ada""!"';
assert.equal(parse(read('examples/recipients.csv')).length, 7);
assert.equal(parse(header + 'Ada,ada@123.example.org,Hello')[0][1], 'ada@123.example.org');
assert.equal(parse('\uFEFF' + header + valid)[0][2], 'Hello, "Ada"!');
assert.equal(parse(header + line + '🌼'.repeat(200))[0][2], '🌼'.repeat(200));
for (const bad of [
  '',
  header,
  read('tests/fixtures/invalid-recipients.csv'),
  '"име,имейл,пожелание"\n' + valid,
  header + 'Ada',
  header + 'Ada,a..b@example.org,Hello',
  header + 'Ada,ada@example..org,Hello',
  header + valid + '\nBob,bob@example.123,Welcome',
  header + valid + '\nBob,bob@example.3d,Welcome',
  header + valid + ',extra',
  header + line + '"unfinished',
  header + valid + '\nBob,invalid,Welcome',
  header + '"two\nlines",ada@example.org,Hello',
  header + line + '🌼'.repeat(201),
])
  assert.throws(() => parse(bad));
console.log('Recipient CSV fixtures, quoting, Unicode length and invalid rows passed.');

const { url, stop } = await startServer();
try {
  const request = (path, init = {}) => fetch(url + '/' + path, { redirect: 'manual', ...init });
  for (const path of [
    '',
    'homepage.html',
    'create-card.html',
    'bulk_send.html',
    'login.php',
    'register.php',
  ]) {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /<html lang="bg">/);
  }
  for (const path of [
    'src/config.php',
    'database/schema.sql',
    'composer.json',
    'examples/recipients.csv',
    'tests/mail.php',
  ]) {
    assert.equal((await request(path)).status, 404, path);
  }
  for (const endpoint of ['send_card.php', 'send_card_email.php']) {
    for (const [method, expected] of [
      ['GET', 405],
      ['POST', 503],
    ]) {
      const result = await request(endpoint, { method });
      assert.equal(result.status, expected, endpoint);
      assert.ok((await result.json()).error);
    }
  }
  const credentials = new URLSearchParams({
    username: 'Sample',
    email: 'sample@example.org',
    password: 'Example123',
    confirm_password: 'Example123',
  });
  for (const endpoint of ['process_login.php', 'process_register.php']) {
    assert.equal((await request(endpoint)).status, 405);
    assert.equal((await request(endpoint, { method: 'POST', body: credentials })).status, 503);
  }
  console.log('HTTP pages, public root isolation and unconfigured database and mail passed.');
} finally {
  await stop();
}
