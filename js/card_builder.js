(function () {
  const preview = document.getElementById('cardPreview');
  const txt = document.getElementById('cardText');
  txt.style.whiteSpace = 'pre-wrap';
  const img = document.getElementById('cardImg');
  const statusDiv = document.getElementById('bulkStatus');

  const msgInput = document.getElementById('msgInput');
  const fontSelect = document.getElementById('fontSelect');
  const fontSize = document.getElementById('fontSize');
  const bgColor = document.getElementById('bgColor');
  const imgSelect = document.getElementById('imgSelect');
  const cardW = document.getElementById('cardW');
  const cardH = document.getElementById('cardH');

  const imgSize = document.getElementById('imgSize');

  msgInput.addEventListener('input', (e) => {
    txt.textContent = e.target.value || ' ';
  });

  fontSelect.addEventListener('change', (e) => {
    txt.style.fontFamily = e.target.value;
  });

  fontSize.addEventListener('input', (e) => {
    txt.style.fontSize = Math.round(e.target.value) + 'px';
  });

  document.querySelectorAll('.pos-btns button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pos = btn.dataset.pos;
      txt.style.top = pos === 'top' ? '10%' : pos === 'center' ? '50%' : '85%';
      txt.style.left = '50%';
      txt.style.transform = 'translate(-50%,-50%)';
    });
  });

  bgColor.addEventListener('input', (e) => {
    preview.style.background = e.target.value;
  });

  imgSelect.addEventListener('change', (e) => {
    if (e.target.value) {
      img.src = e.target.value;
      img.dataset.origsrc = e.target.value;
      img.classList.remove('hidden');
    } else {
      img.classList.add('hidden');
    }
  });

  document.getElementById('imgSize').addEventListener('input', (e) => {
    img.style.width = e.target.value + '%';
    img.style.height = 'auto';
  });

  let skipNextRO = false;
  function updateSize() {
    for (const input of [cardW, cardH]) {
      const px = Math.round(input.valueAsNumber || Number(input.defaultValue));
      input.value = Math.max(input.min, Math.min(input.max, px));
    }
    preview.style.width = cardW.value + 'px';
    preview.style.height = cardH.value + 'px';
    skipNextRO = true;
  }
  updateSize();
  [cardW, cardH].forEach((inp) => {
    inp.addEventListener('change', updateSize);

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        updateSize();
        inp.blur();
      }
    });
  });

  const ro = new ResizeObserver((entries) => {
    if (skipNextRO) {
      skipNextRO = false;
      return;
    }

    const { width, height } = entries[0].contentRect;
    cardW.value = Math.round(width);
    cardH.value = Math.round(height);
  });
  ro.observe(preview);

  function makeDraggable(el) {
    let shiftX, shiftY;
    el.addEventListener('mousedown', startDrag);
    el.addEventListener('touchstart', startDrag, { passive: false });

    function startDrag(e) {
      e.preventDefault();
      const evt = e.touches ? e.touches[0] : e;
      const rect = el.getBoundingClientRect();
      shiftX = evt.clientX - rect.left;
      shiftY = evt.clientY - rect.top;
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', stopDrag);
      document.addEventListener('touchmove', onMove, { passive: false });
      document.addEventListener('touchend', stopDrag);
    }
    function onMove(e) {
      e.preventDefault();
      const evt = e.touches ? e.touches[0] : e;
      const box = preview.getBoundingClientRect();
      const left = evt.clientX - box.left - shiftX;
      const top = evt.clientY - box.top - shiftY;
      el.style.left = left + 'px';
      el.style.top = top + 'px';
      if (el.style.transform) {
        el.style.transform = '';
      }
    }
    function stopDrag() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', stopDrag);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', stopDrag);
    }
  }

  let currentSticker = null;
  const sizeBlock = document.getElementById('stickerSizeBlock');
  const sizeSlider = document.getElementById('stickerSize');

  function selectSticker(el) {
    document
      .querySelectorAll('.sticker-el.selected')
      .forEach((stk) => stk.classList.remove('selected'));

    currentSticker = el;
    currentSticker.classList.add('selected');
    const w = parseInt(currentSticker.style.width) || currentSticker.offsetWidth;
    sizeSlider.value = Math.round((w / 80) * 100);
    sizeBlock.style.display = 'flex';
  }

  document.querySelectorAll('#stickerGallery img').forEach((thumb) => {
    thumb.addEventListener('click', (e) => {
      e.stopPropagation();
      const src = thumb.dataset.src;
      const stk = document.createElement('img');
      stk.src = src;
      stk.className = 'sticker-el';
      stk.style.left = '50%';
      stk.style.top = '50%';
      stk.style.transform = 'translate(-50%,-50%)';
      stk.style.width = '80px';
      preview.appendChild(stk);
      makeDraggable(stk);

      stk.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectSticker(stk);
      });

      selectSticker(stk);
    });
  });

  sizeSlider.addEventListener('input', () => {
    if (!currentSticker) return;
    const pct = sizeSlider.value;
    currentSticker.style.width = pct * 0.8 + 'px';
    currentSticker.style.height = 'auto';
  });

  preview.addEventListener('click', () => {
    if (currentSticker) {
      currentSticker.classList.remove('selected');
      currentSticker = null;
      sizeBlock.style.display = 'none';
    }
  });

  document.getElementById('delStickerBtn').addEventListener('click', () => {
    if (!currentSticker) return;
    currentSticker.remove();
    currentSticker = null;
    sizeBlock.style.display = 'none';
  });

  async function inlineImages(node) {
    const imgs = node.querySelectorAll('img');
    for (const el of imgs) {
      if (el.classList.contains('hidden')) continue;
      if (el.src.startsWith('data:')) continue;

      if (!el.dataset.origsrc) {
        el.dataset.origsrc = el.src;
      }

      await new Promise((res) => {
        if (el.complete) return res();

        el.onload = () => res();
        el.onerror = () => res();
      });

      const response = await fetch(el.src);
      if (!response.ok) throw new Error('Изображението не може да бъде заредено.');
      const blob = await response.blob();
      const reader = new FileReader();
      await new Promise((r) => {
        reader.onloadend = () => {
          el.src = reader.result;
          r();
        };
        reader.readAsDataURL(blob);
      });
    }
  }

  async function captureCard(format = 'png', filename = 'card', download = true) {
    const fam = getComputedStyle(txt).fontFamily;
    await document.fonts.load(`1em ${fam}`);
    if (typeof domtoimage === 'undefined') throw new Error('PNG модулът не е зареден.');
    const selection = preview.querySelector('.selected');
    selection?.classList.remove('selected');
    let blob;
    try {
      await inlineImages(preview);

      const options = {
        quality: 1,
        width: preview.offsetWidth,
        height: preview.offsetHeight,
        style: { overflow: 'hidden', margin: '0' },
        cacheBust: true,
      };

      blob = await domtoimage.toBlob(preview, options);
      if (!blob) throw new Error('Грешка при създаване на PNG.');
    } finally {
      preview.querySelectorAll('img').forEach((el) => {
        if (el.dataset.origsrc) el.src = el.dataset.origsrc;
      });

      selection?.classList.add('selected');
    }

    if (download) {
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${filename}.png`);
    }
    return { blob, mime: 'image/png' };
  }

  function blobToBase64(blob) {
    return new Promise((r) => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result.split(',')[1]);
      fr.readAsDataURL(blob);
    });
  }

  async function sendCard(to, subject, blob) {
    const data = await blobToBase64(blob);
    const fileName = `card-${Date.now()}.png`;

    const res = await fetch('send_card.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, fileName, mime: 'image/png', data }),
    });
    const result = await res.json();
    if (!res.ok || !result.ok) throw new Error(result.error || 'Неуспешно изпращане.');
  }

  function triggerDownload(url, name) {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function runAction(action) {
    const buttons = [...document.querySelectorAll('.action-btns button, #csvInput')];
    if (buttons.some((button) => button.disabled)) return;
    buttons.forEach((button) => (button.disabled = true));
    try {
      await action();
    } catch (error) {
      alert(error.message);
    } finally {
      buttons.forEach((button) => (button.disabled = false));
    }
  }

  document
    .getElementById('saveBtn')
    .addEventListener('click', () =>
      runAction(() => captureCard('png', 'card-' + Date.now())),
    );

  const recipient = document.getElementById('recipientEmail');
  const subject = document.getElementById('subjectInput');
  document.getElementById('sendBtn').addEventListener('click', () =>
    runAction(async () => {
      if (!recipient.value.trim() || !recipient.reportValidity()) {
        throw new Error('Въведете валиден имейл.');
      }
      const { blob } = await captureCard('png', 'card', false);
      await sendCard(
        recipient.value.trim(),
        subject.value.trim() || 'Персонална картичка',
        blob,
      );
      alert('Картичката беше изпратена успешно!');
    }),
  );

  function loadPreset(row) {
    recipient.value = row.email || '';
    subject.value = row.subject || '';
    msgInput.value = row.message || '';
    msgInput.dispatchEvent(new Event('input', { bubbles: true }));

    fontSelect.value = row.font || fontSelect.value;
    fontSelect.dispatchEvent(new Event('change'));

    fontSize.value = row.fontSize || fontSize.value;
    fontSize.dispatchEvent(new Event('input'));

    bgColor.value = row.bgColor || bgColor.value;
    bgColor.dispatchEvent(new Event('input'));

    if (row.cardW) cardW.value = row.cardW;
    if (row.cardH) cardH.value = row.cardH;
    updateSize();

    const imgPath = (row.image || '').trim();
    imgSelect.value = imgPath;
    imgSelect.dispatchEvent(new Event('change'));

    if (row.imgSize) {
      imgSize.value = row.imgSize;
      imgSize.dispatchEvent(new Event('input'));
    }

    if (row.pos) {
      txt.style.top = row.pos;
      txt.style.left = '50%';
      txt.style.transform = 'translate(-50%,-50%)';
    }

    currentSticker = null;
    sizeBlock.style.display = 'none';
    document.querySelectorAll('.sticker-el').forEach((s) => s.remove());

    if (row.stickers) {
      row.stickers.split(';').forEach((entry) => {
        const raw = entry.trim();
        if (!raw) return;

        let [path, coord = ''] = raw.split('@');
        path = path.trim().replace(/^img\//, '');
        if (
          ![...document.querySelectorAll('#stickerGallery img')].some(
            (image) => image.dataset.src === 'img/' + path,
          )
        )
          return;

        const [xStr = '', yStr = '', wStr = ''] = coord.split(',');
        const hasPos = xStr && yStr;
        const hasSize = wStr.trim() !== '';

        const stk = document.createElement('img');
        stk.src = path.startsWith('img/') ? path : 'img/' + path;
        stk.className = 'sticker-el';

        let left = '50%',
          top = '50%';
        if (hasPos) {
          left = xStr.trim();
          if (!left.endsWith('%')) left += 'px';
          top = yStr.trim();
          if (!top.endsWith('%')) top += 'px';
          stk.style.transform = ''; // no centring offset
        } else {
          stk.style.transform = 'translate(-50%,-50%)';
        }
        stk.style.left = left;
        stk.style.top = top;

        if (hasSize) {
          let w = wStr.trim();
          if (!w.endsWith('%') && !w.endsWith('px')) w += 'px';
          stk.style.width = w;
          stk.style.height = 'auto';
        } else {
          stk.style.width = '80px';
        }

        preview.appendChild(stk);
        makeDraggable(stk);
        stk.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectSticker(stk);
        });
      });
    }
  }

  document.getElementById('csvInput').addEventListener('change', (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    runAction(async () => {
      const parsed = Papa.parse(await file.text(), { header: true, skipEmptyLines: 'greedy' });
      if (
        parsed.errors.length ||
        !parsed.data.length ||
        !parsed.meta.fields.includes('message')
      ) {
        throw new Error('Невалиден CSV дизайн.');
      }
      const rows = parsed.data;
      if (rows.length === 1) {
        loadPreset(rows[0]);
        statusDiv.textContent = 'Дизайнът е зареден. За изпращане натиснете „Изпрати“.';
        return;
      }
      const addresses = rows.map((row) => row.email?.trim());
      if (addresses.some((email) => !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        throw new Error('Невалиден имейл в CSV файла.');
      }
      if (!confirm('Изпращане на ' + rows.length + ' картички до посочените получатели?'))
        return;
      statusDiv.textContent = 'Изпратени 0 / ' + rows.length;
      for (const [index, row] of rows.entries()) {
        loadPreset(row);
        const { blob } = await captureCard('png', 'card', false);
        await sendCard(addresses[index], row.subject || 'Персонална картичка', blob);
        statusDiv.textContent = 'Изпратени ' + (index + 1) + ' / ' + rows.length;
      }
    });
  });

  document.getElementById('saveCsvBtn').addEventListener('click', () => {
    const row = {
      email: document.getElementById('recipientEmail').value.trim(),
      subject: document.getElementById('subjectInput').value.trim(),
      message: msgInput.value,
      font: fontSelect.value,
      fontSize: fontSize.value,
      bgColor: bgColor.value,
      cardW: preview.offsetWidth,
      cardH: preview.offsetHeight,
      image: imgSelect.value,
      imgSize: document.getElementById('imgSize').value,
      pos: txt.style.top || '50%',
    };

    const cardBox = preview.getBoundingClientRect();
    const stickers = [...document.querySelectorAll('.sticker-el')]
      .map((stk) => {
        const r = stk.getBoundingClientRect(); // includes any transform
        const src = stk.src.split('/').pop(); // just the file name
        const x = Math.round(r.left - cardBox.left); // px inside card
        const y = Math.round(r.top - cardBox.top);
        const w = Math.round(r.width);
        return `${src}@${x},${y},${w}`;
      })
      .join(';');
    row.stickers = stickers;

    const csv = Papa.unparse([row]);

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, 'card-preset.csv');
  });
})();
