import { parseRecipients } from './recipients.js';

const fileInput = document.getElementById('csvFile');
const error = document.getElementById('errorMsg');
const send = document.getElementById('sendAllBtn');
const progress = document.getElementById('progressContainer');
const previous = document.getElementById('prevBtn');
const next = document.getElementById('nextBtn');
const pageSize = 6;
let recipients = [];
let current = 0;

function showStep(step) {
  for (const section of document.querySelectorAll('.step-section')) {
    section.hidden = section.id !== 'step' + step;
    section.classList.toggle('active', !section.hidden);
    if (!section.hidden) section.querySelector('h2').focus();
  }
}

function showPage(page) {
  const body = document.querySelector('#previewTable tbody');
  body.replaceChildren();
  const start = (page - 1) * pageSize;
  for (const cells of recipients.slice(start, start + pageSize)) {
    const row = body.insertRow();
    for (const cell of cells) row.insertCell().textContent = cell;
  }

  const nav = document.getElementById('pagination');
  nav.replaceChildren();
  const count = Math.ceil(recipients.length / pageSize);
  if (count < 2) return;
  let last = 0;
  for (let n = 1; n <= count; n++) {
    if (count > 10 && n !== 1 && n !== count && Math.abs(page - n) > 2) continue;
    if (n > last + 1) nav.append('…');
    const button = document.createElement('button');
    button.textContent = n;
    button.disabled = n === page;
    if (button.disabled) {
      button.className = 'active';
      button.setAttribute('aria-current', 'page');
    }
    button.addEventListener('click', () => showPage(n));
    nav.append(button);
    last = n;
  }
}

function template() {
  return document.querySelector('#templateSelector input:checked + img');
}

function showCard(index) {
  if (!recipients[index]) return;
  current = index;
  const card = document.createElement('div');
  card.className = 'card';
  card.id = 'card';
  card.style.backgroundImage = 'url("' + template().src + '")';
  const heading = document.createElement('h2');
  heading.textContent = recipients[index][2];
  card.append(heading);
  document.getElementById('singleCardContainer').replaceChildren(card);
  document.getElementById('cardIndexInfo').textContent = index + 1 + ' / ' + recipients.length;
  previous.disabled = index === 0;
  next.disabled = index === recipients.length - 1;
  return card;
}

document.getElementById('backToStep1Btn').addEventListener('click', () => showStep(1));
document.getElementById('backToStep2Btn').addEventListener('click', () => showStep(2));
document.getElementById('toStep3Btn').addEventListener('click', () => showStep(3));
document.getElementById('templateSelector').addEventListener('change', () => showCard(current));
previous.addEventListener('click', () => showCard(current - 1));
next.addEventListener('click', () => showCard(current + 1));

fileInput.addEventListener('change', async () => {
  const [file] = fileInput.files;
  if (!file) return;
  fileInput.disabled = true;
  send.disabled = true;
  progress.hidden = true;
  error.hidden = true;
  recipients = [];
  try {
    if (!/\.csv$/i.test(file.name)) throw new Error('Моля, изберете CSV файл.');
    recipients = parseRecipients(await file.text(), window.Papa);
    showPage(1);
    showCard(0);
    send.disabled = false;
    showStep(2);
  } catch (reason) {
    error.textContent = reason.message;
    error.hidden = false;
  } finally {
    fileInput.value = '';
    fileInput.disabled = false;
  }
});

send.addEventListener('click', async () => {
  if (
    !recipients.length ||
    send.disabled ||
    !confirm('Изпращане на ' + recipients.length + ' картички?')
  )
    return;
  const controls = document.querySelectorAll('#step3 button, #step3 input');
  const bar = document.getElementById('progressBar');
  const status = document.getElementById('progressText');
  progress.hidden = false;
  bar.value = 0;
  bar.max = recipients.length;
  status.textContent = 'Подготовка…';
  // Keep the template and position stable while the image is being captured.
  document.getElementById('cardViewer').inert = true;
  controls.forEach((control) => (control.disabled = true));
  try {
    await template().decode();
    for (const [i, [name, email]] of recipients.entries()) {
      const canvas = await window.html2canvas(showCard(i), { logging: false, scale: 2 });
      const response = await fetch('send_card_email.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, image: canvas.toDataURL('image/png') }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'Неуспешно изпращане.');
      bar.value = i + 1;
      status.textContent = 'Изпратени ' + bar.value + ' / ' + recipients.length;
    }
  } catch (reason) {
    status.textContent =
      'Изпратени ' + bar.value + ' / ' + recipients.length + '. ' + reason.message;
  } finally {
    document.getElementById('cardViewer').inert = false;
    controls.forEach((control) => (control.disabled = false));
    showCard(current);
    // Never replay a partially confirmed batch with a second click.
    send.disabled = bar.value > 0;
  }
});
