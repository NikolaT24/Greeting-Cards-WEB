import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const read = file => readFileSync(file, 'utf8');
let paths = 0;
for (const file of readdirSync('.').filter(path => /\.(html|php|css)$/.test(path))) {
  if (file.endsWith('.php')) execFileSync('php', ['-l', file]);
  const source = read(file).replace(/<!--[\s\S]*?-->/g, '');
  for (const match of source.matchAll(/(?:src=|href=|action=|value=(?="img\/)|url\()["']([^"']+)["']/g)) {
    const path = match[1];
    if (/^https?:/.test(path)) continue;
    assert.ok(existsSync(path), file + ' references a missing file ' + path);
    paths++;
  }
}
console.log('PHP syntax and %d local references passed', paths);

for (const file of readdirSync('js').filter(name => name.endsWith('.js'))) {
  execFileSync(process.execPath, ['--check', 'js/' + file]);
}
for (const [file, page] of [['card_builder','create-card'], ['bulk_send','bulk_send']]) {
  const script = read('js/' + file + '.js');
  const html = read(page + '.html');
  for (const match of script.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    assert.ok(html.includes('id="' + match[1] + '"'), 'Missing element ' + match[1]);
  }
  for (const match of script.matchAll(/fetch\(['"]([^'"]+)/g)) {
    assert.ok(existsSync(match[1]), 'Missing endpoint ' + match[1]);
  }
}
console.log('JavaScript syntax, element IDs and endpoints passed');

const context = vm.createContext({
  document: {
    getElementById: () => ({addEventListener() {}}),
    querySelectorAll: () => [],
    addEventListener() {}
  },
  Papa: {parse: data => ({data, errors: []})}
});
vm.runInContext(read('js/bulk_send.js'), context);
const header = ['име',' имейл',' пожелание'];
const valid = ['Ada','ada@example.org','Hello, world!'];
assert.equal(context.parseRecipients([header, valid])[0][2], valid[2]);
for (const rows of [[header], [header,['Ada']], [header,valid,['Bob','invalid','Welcome']], [header,[...valid,'extra']]]) {
  assert.throws(() => context.parseRecipients(rows));
}
console.log('Recipient row validation passed');

// Deliberately disable SMTP before invoking any endpoint.
for (const file of ['send_card.php','send_card_email.php']) {
  for (const [method, code] of [['GET',405],['POST',503]]) {
    const script = "register_shutdown_function(function(){ echo http_response_code(); }); require '" + file + "';";
    const output = execFileSync('php', ['-r', script], {
      env: { ...process.env, REQUEST_METHOD: method, CARD_MAIL_ENABLED:'0' }, encoding:'utf8'
    });
    assert.equal(output.slice(-3), String(code));
    assert.ok(JSON.parse(output.slice(0,-3)).error);
  }
}
console.log('Mail remains disabled without explicit configuration');
