import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { startServer } from './server.mjs';

// Never provision a schema in the real account database.
const { CARD_DB_NAME, CARD_DB_HOST = '127.0.0.1', CARD_DB_USER, CARD_DB_PASSWORD } = process.env;
assert.equal(CARD_DB_NAME, 'greeting_cards_test', 'Use a separate greeting_cards_test database');
assert.ok(['127.0.0.1', 'localhost', '::1'].includes(CARD_DB_HOST), 'Use a local database');
assert.ok(CARD_DB_USER && CARD_DB_PASSWORD, 'Supply test database credentials');

const id = randomBytes(10).toString('hex');
const username = 'Алекс 🌻 ' + id;
const email = id + '@example.org';
const password = 'шест 🌷 буквички';
const valid = { username, email, password, confirm_password: password };
function database(command) {
  return execFileSync(
    'php',
    ['-r', "require 'src/config.php'; $db = accountDatabase(); " + command, username, email],
    { encoding: 'utf8' },
  );
}

const { url, stop } = await startServer({
  CARD_DB_HOST,
  CARD_DB_NAME,
  CARD_DB_USER,
  CARD_DB_PASSWORD,
  CARD_DB_PORT: process.env.CARD_DB_PORT || '3306',
});
let cookie = '';
async function request(path, status, fields) {
  const response = await fetch(url + '/' + path, {
    method: fields ? 'POST' : 'GET',
    headers: cookie ? { Cookie: cookie } : {},
    body: fields ? new URLSearchParams(fields) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
  const html = await response.text();
  assert.equal(response.status, status, path + ' returned HTTP ' + response.status);
  assert.doesNotMatch(html, /Warning:|Fatal error|Uncaught|Stack trace|SQLSTATE/i);
  if (status === 303) assert.equal(response.headers.get('location'), 'login.php');
  if (status === 405) assert.equal(response.headers.get('allow'), 'POST');
  const session = response.headers.get('set-cookie');
  if (session) cookie = session.split(';')[0];
  return html;
}

function readToken(form) {
  const token = form.match(/name="csrf" value="([a-f0-9]{64})"/)?.[1];
  assert.ok(token, 'Form must include a session token');
  return token;
}

let created = false;
try {
  const register = 'process_register.php';
  const login = 'process_login.php';
  for (const action of [register, login, 'logout.php']) await request(action, 405);
  const csrf = readToken(await request('register.php', 200));
  const signup = { ...valid, csrf };
  await request(register, 403, valid);

  for (const invalid of [
    { username: '  \u00a0' },
    { username: 'я'.repeat(51) },
    { email: 'bad' },
    { email: 'a'.repeat(60) + '@' + 'x'.repeat(38) + '.org' },
    { confirm_password: 'does not match' },
    ...['12345', 'дом\0abc', '🌷'.repeat(19)].map((value) => ({
      password: value,
      confirm_password: value,
    })),
  ]) {
    await request(register, 400, { ...signup, ...invalid });
  }
  await request(login, 400, { 'username[]': username, password, csrf });

  if (database('echo $db->query("SHOW TABLES LIKE \'users\'")->num_rows;') === '0') {
    await request(register, 503, signup);
    await request(login, 503, signup);
  }
  database("$db->query(file_get_contents('database/schema.sql'));");
  await request(register, 303, { ...signup, username: '  ' + username + '  ' });
  created = true;
  const form = await request('login.php', 200);
  assert.match(form, /Регистрацията е успешна/);
  await request(register, 409, { ...signup, username: username + '2' });
  await request(register, 409, { ...signup, email: 'other-' + email });
  await request(login, 401, { ...signup, password: 'wrong' });
  await request(login, 401, { ...signup, username: username + '3' });

  const previous = cookie;
  await request(login, 303, { username, password, csrf: readToken(form) });
  assert.notEqual(cookie, previous);
  const profile = await request('login.php', 200);
  assert.ok(profile.includes(username));
  await request('logout.php', 403, { csrf });
  const signedIn = cookie;
  await request('logout.php', 303, { csrf: readToken(profile) });
  assert.notEqual(cookie, signedIn);
  assert.match(await request('login.php', 200), /action="process_login.php"/);
  console.log('Registration, validation, duplicate accounts, login and logout passed.');
} finally {
  await stop();
  if (created) {
    database(`
      $stmt = $db->prepare('DELETE FROM users WHERE username = ? AND email = ?');
      $stmt->bind_param('ss', $argv[1], $argv[2]);
      $stmt->execute();
    `);
  }
}
