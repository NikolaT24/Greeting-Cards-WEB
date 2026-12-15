import { validEmail } from './recipients.js';

const preview = document.getElementById('cardPreview');
const text = document.getElementById('cardText');
const image = document.getElementById('cardImg');
const status = document.getElementById('bulkStatus');
const recipient = document.getElementById('recipientEmail');
const subject = document.getElementById('subjectInput');
const message = document.getElementById('msgInput');
const font = document.getElementById('fontSelect');
const fontSize = document.getElementById('fontSize');
const background = document.getElementById('bgColor');
const decoration = document.getElementById('imgSelect');
const imageSize = document.getElementById('imgSize');
const cardW = document.getElementById('cardW');
const cardH = document.getElementById('cardH');
const sizeBlock = document.getElementById('stickerSizeBlock');
const sizeSlider = document.getElementById('stickerSize');
const thumbnails = [...document.querySelectorAll('#stickerGallery img')];
const positions = { top: '10%', center: '50%', bottom: '85%' };
const stickerWidth = 80;
let selected = null;
let busy = false;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function boundedNumber(input) {
  const value = input.valueAsNumber;
  return Number.isFinite(value)
    ? clamp(Math.round(value), input.min, input.max)
    : Number(input.defaultValue);
}

function render() {
  text.textContent = message.value;
  text.style.fontFamily = font.value + ', sans-serif';
  text.style.fontSize = boundedNumber(fontSize) + 'px';
  preview.style.backgroundColor = background.value;
  image.style.width = imageSize.value + '%';
  image.classList.toggle('hidden', !decoration.value);
  if (decoration.value && image.getAttribute('src') !== decoration.value) {
    image.src = decoration.value;
  }
}

function updateSize() {
  for (const input of [cardW, cardH, fontSize]) input.value = boundedNumber(input);
  preview.style.width = cardW.value + 'px';
  preview.style.height = cardH.value + 'px';
  preview.querySelectorAll('.sticker-el').forEach(keepVisible);
  render();
}

for (const input of [message, fontSize, background, imageSize]) {
  input.addEventListener('input', render);
}
for (const select of [font, decoration]) select.addEventListener('change', render);
for (const input of [cardW, cardH, fontSize]) {
  input.addEventListener('change', updateSize);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') input.blur();
  });
}
document.querySelectorAll('.pos-btns button').forEach((button) => {
  button.addEventListener('click', () => {
    text.style.top = positions[button.dataset.pos];
  });
});
updateSize();

function selectSticker(sticker) {
  selected?.classList.remove('selected');
  selected = sticker;
  sizeBlock.hidden = !sticker;
  if (sticker) {
    sticker.classList.add('selected');
    sizeSlider.value = Math.round((sticker.getBoundingClientRect().width / stickerWidth) * 100);
  }
}

// Permit cropped edges but always leave a handle inside the card.
function moveSticker(sticker, x, y) {
  const grip = Math.min(16, sticker.offsetWidth, sticker.offsetHeight);
  sticker.style.transform = 'none';
  sticker.style.left = clamp(x, grip - sticker.offsetWidth, preview.clientWidth - grip) + 'px';
  sticker.style.top = clamp(y, grip - sticker.offsetHeight, preview.clientHeight - grip) + 'px';
}

function keepVisible(sticker) {
  if (sticker.complete && sticker.naturalWidth && sticker.style.transform === 'none') {
    moveSticker(sticker, sticker.offsetLeft, sticker.offsetTop);
  }
}

function addSticker({ thumb, x, y, width = stickerWidth }) {
  const sticker = document.createElement('img');
  sticker.className = 'sticker-el';
  sticker.alt = thumb.alt;
  sticker.draggable = false;
  sticker.tabIndex = 0;
  sticker.style.width = width + 'px';
  if (x == null) {
    sticker.style.left = '50%';
    sticker.style.top = '50%';
    sticker.style.transform = 'translate(-50%, -50%)';
  } else {
    sticker.style.left = x + 'px';
    sticker.style.top = y + 'px';
    sticker.style.transform = 'none';
  }
  sticker.addEventListener('load', () => keepVisible(sticker));
  sticker.src = thumb.getAttribute('src');
  preview.appendChild(sticker);

  let offsetX, offsetY;
  sticker.addEventListener('pointerdown', (event) => {
    if (busy || !event.isPrimary || event.button !== 0) return;
    selectSticker(sticker);
    const box = sticker.getBoundingClientRect();
    offsetX = event.clientX - box.left;
    offsetY = event.clientY - box.top;
    sticker.setPointerCapture(event.pointerId);
  });
  sticker.addEventListener('pointermove', (event) => {
    if (busy || !sticker.hasPointerCapture(event.pointerId)) return;
    const box = preview.getBoundingClientRect();
    moveSticker(sticker, event.clientX - box.left - offsetX, event.clientY - box.top - offsetY);
  });
  sticker.addEventListener('focus', () => selectSticker(sticker));
  sticker.addEventListener('keydown', (event) => {
    if (busy) return;
    if (event.key === 'Delete') {
      sticker.remove();
      selectSticker(null);
      return;
    }
    const directions = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const bounds = preview.getBoundingClientRect();
    const box = sticker.getBoundingClientRect();
    const step = event.shiftKey ? 10 : 1;
    moveSticker(
      sticker,
      box.left - bounds.left + direction[0] * step,
      box.top - bounds.top + direction[1] * step,
    );
  });
  return sticker;
}

thumbnails.forEach((thumb) => {
  thumb.closest('button').addEventListener('click', () => {
    const sticker = addSticker({ thumb });
    selectSticker(sticker);
    sticker.focus({ preventScroll: true });
  });
});
sizeSlider.addEventListener('input', () => {
  if (!selected) return;
  selected.style.width = (sizeSlider.value * stickerWidth) / 100 + 'px';
  keepVisible(selected);
});
preview.addEventListener('click', (event) => {
  if (!busy && !event.target.matches('.sticker-el')) selectSticker(null);
});
document.getElementById('delStickerBtn').addEventListener('click', () => {
  selected?.remove();
  selectSticker(null);
});

async function readyImages() {
  const visible = preview.querySelectorAll('img:not(.hidden)');
  try {
    await Promise.all([...visible].map((element) => element.decode()));
  } catch {
    throw new Error('Изображението не може да бъде заредено.');
  }
}

async function captureCard() {
  if (typeof domtoimage === 'undefined') throw new Error('PNG модулът не е зареден.');
  await readyImages();
  await document.fonts.ready;
  selected?.classList.remove('selected');
  try {
    const blob = await domtoimage.toBlob(preview, {
      filter: (node) => !node.classList?.contains('hidden'),
      width: preview.offsetWidth,
      height: preview.offsetHeight,
      style: { overflow: 'hidden', margin: '0', boxShadow: 'none' },
    });
    if (!blob) throw new Error('Грешка при създаване на PNG.');
    return blob;
  } finally {
    selected?.classList.add('selected');
  }
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function sendCard(to, title) {
  const blob = await captureCard();
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('Грешка при четене на картичката.'));
    reader.readAsDataURL(blob);
  });
  const response = await fetch('send_card.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, subject: title || 'Персонална картичка', data }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || 'Неуспешно изпращане.');
}

async function runAction(action) {
  if (busy) return;
  busy = true;
  const controls = document.querySelectorAll('.controls-column :enabled');
  controls.forEach((control) => (control.disabled = true));
  status.textContent = '';
  try {
    updateSize();
    await action();
  } catch (error) {
    const reason = error.message || 'Неуспешна операция.';
    status.textContent = (status.textContent + ' ' + reason).trim();
    alert(reason);
  } finally {
    controls.forEach((control) => (control.disabled = false));
    busy = false;
  }
}

document
  .getElementById('saveBtn')
  .addEventListener('click', () =>
    runAction(async () => download(await captureCard(), 'card-' + Date.now() + '.png')),
  );

document.getElementById('sendBtn').addEventListener('click', () =>
  runAction(async () => {
    const to = recipient.value.trim();
    if (!validEmail(to)) throw new Error('Въведете валиден имейл.');
    await sendCard(to, subject.value.trim());
    status.textContent = 'Картичката беше изпратена успешно!';
  }),
);

// Existing CSV files use img/deco-*.png and bare sticker names. Resolve
// both those forms and the current paths against the editor's own assets.
function assetName(path, folder) {
  const name = path.split('/').pop();
  if (![name, 'img/' + name, 'img/' + folder + '/' + name].includes(path)) {
    throw new Error('Невалиден път до изображение.');
  }
  return name;
}

function pixels(raw, extent) {
  if (!/^-?\d+(?:\.\d+)?(?:px|%)?$/.test(raw)) throw new Error('Невалидни координати.');
  const n = parseFloat(raw) * (raw.endsWith('%') ? extent / 100 : 1);
  if (!Number.isFinite(n)) throw new Error('Невалидни координати.');
  return n;
}

function parseSticker(entry, w, h) {
  const [path, coords = '', extra] = entry.split('@');
  const filename = assetName(path.trim(), 'stickers');
  const thumb = thumbnails.find((item) => item.getAttribute('src') === 'img/stickers/' + filename);
  const [x, y, width, more] = coords.split(',').map((part) => part.trim());
  if (!thumb || extra !== undefined || more !== undefined || Boolean(x) !== Boolean(y)) {
    throw new Error('Невалиден стикер.');
  }
  const size = width ? pixels(width, w) : stickerWidth;
  if (size <= 0) throw new Error('Невалиден размер на стикер.');
  return {
    thumb,
    x: x ? pixels(x, w) : null,
    y: y ? pixels(y, h) : null,
    width: clamp(
      size,
      (stickerWidth * sizeSlider.min) / 100,
      (stickerWidth * sizeSlider.max) / 100,
    ),
  };
}

function presetNumber(raw, input) {
  const value = Number(raw?.trim() || input.defaultValue);
  if (!Number.isInteger(value) || value < Number(input.min) || value > Number(input.max)) {
    throw new Error('Невалиден размер.');
  }
  return value;
}

function parsePreset(row, batch) {
  const email = (row.email || '').trim();
  if (batch && !validEmail(email)) throw new Error('Невалиден имейл.');
  if (/[\r\n\0]/.test(row.subject || '')) throw new Error('Невалидна тема.');
  const family = row.font || font.options[0].value;
  const color = row.bgColor || background.defaultValue;
  const pos = row.pos || positions.center;
  const path = (row.image || '').trim();
  const asset = path && 'img/decorations/' + assetName(path, 'decorations');
  if (![...decoration.options].some((option) => option.value === asset))
    throw new Error('Невалидна декорация.');
  if (![...font.options].some((option) => option.value === family))
    throw new Error('Невалиден шрифт.');
  if (!/^#[a-f\d]{6}$/i.test(color)) throw new Error('Невалиден цвят.');
  if (!/^\d+(?:\.\d+)?%$/.test(pos) || parseFloat(pos) > 100) throw new Error('Невалидна позиция.');
  const width = presetNumber(row.cardW, cardW);
  const height = presetNumber(row.cardH, cardH);
  return {
    email,
    subject: row.subject || '',
    message: row.message,
    font: family,
    color,
    pos,
    asset,
    width,
    height,
    fontSize: presetNumber(row.fontSize, fontSize),
    imgSize: presetNumber(row.imgSize, imageSize),
    stickers: (row.stickers || '')
      .split(';')
      .filter((s) => s.trim())
      .map((s) => parseSticker(s, width, height)),
  };
}

function loadPreset(row) {
  recipient.value = row.email;
  subject.value = row.subject;
  message.value = row.message;
  font.value = row.font;
  fontSize.value = row.fontSize;
  background.value = row.color;
  decoration.value = row.asset;
  imageSize.value = row.imgSize;
  cardW.value = row.width;
  cardH.value = row.height;
  text.style.top = row.pos;
  selectSticker(null);
  preview.querySelectorAll('.sticker-el').forEach((sticker) => sticker.remove());
  updateSize();
  row.stickers.forEach(addSticker);
}

document.getElementById('csvInput').addEventListener('change', (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  runAction(async () => {
    if (typeof Papa === 'undefined') throw new Error('CSV модулът не е зареден.');
    const parsed = Papa.parse(await file.text(), {
      delimiter: ',',
      header: true,
      skipEmptyLines: 'greedy',
    });
    if (
      parsed.errors.length ||
      !parsed.data.length ||
      !parsed.meta.fields?.includes('message') ||
      parsed.meta.renamedHeaders
    ) {
      throw new Error('Невалиден CSV дизайн.');
    }
    // A malformed later row must never result in an earlier card being sent.
    const rows = parsed.data.map((row, i) => {
      try {
        return parsePreset(row, parsed.data.length > 1);
      } catch (error) {
        throw new Error('Ред ' + (i + 2) + ': ' + error.message);
      }
    });
    if (rows.length === 1) {
      loadPreset(rows[0]);
      status.textContent = 'Дизайнът е зареден. За изпращане натиснете „Изпрати“.';
      return;
    }
    if (!confirm('Изпращане на ' + rows.length + ' картички до посочените получатели?')) return;
    status.textContent = 'Изпратени 0 / ' + rows.length + '.';
    for (const [index, row] of rows.entries()) {
      loadPreset(row);
      await sendCard(row.email, row.subject.trim());
      status.textContent = 'Изпратени ' + (index + 1) + ' / ' + rows.length + '.';
    }
  });
});

document.getElementById('saveCsvBtn').addEventListener('click', () =>
  runAction(async () => {
    if (typeof Papa === 'undefined') throw new Error('CSV модулът не е зареден.');
    await readyImages();
    const box = preview.getBoundingClientRect();
    const stickers = [...preview.querySelectorAll('.sticker-el')].map((sticker) => {
      const rect = sticker.getBoundingClientRect();
      const name = sticker.src.split('/').pop();
      const x = Math.round(rect.left - box.left);
      const y = Math.round(rect.top - box.top);
      return name + '@' + [x, y, Math.round(rect.width)].join(',');
    });
    const row = {
      email: recipient.value.trim(),
      subject: subject.value.trim(),
      message: message.value,
      font: font.value,
      fontSize: fontSize.value,
      bgColor: background.value,
      cardW: cardW.value,
      cardH: cardH.value,
      image: decoration.value.replace('img/decorations/', 'img/'),
      imgSize: imageSize.value,
      pos: text.style.top || positions.center,
      stickers: stickers.join(';'),
    };
    const csv = Papa.unparse([row]);
    download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'card-preset.csv');
  }),
);
