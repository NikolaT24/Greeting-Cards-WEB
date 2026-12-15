const errorMsg = document.getElementById('errorMsg');
function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.style.display = 'inline';
}

function clearError() {
  errorMsg.textContent = '';
  errorMsg.style.display = 'none';
}

const table = document.getElementById('previewTable');
function clearTable() {
  if (table) {
    table.innerHTML = ''; // премахва всички редове и клетки
  }
}

let currentPage = 1;
const rowsPerPage = 6;
let allRows = []; // тук ще са всички редове от CSV

function renderTablePage(page) {
  currentPage = page;
  const tbody = document.querySelector('#previewTable tbody');
  tbody.innerHTML = '';

  if (!Array.isArray(allRows)) return;

  const start = (page - 1) * rowsPerPage;
  const end = start + rowsPerPage;
  const pageRows = allRows.slice(start, end);

  if (!Array.isArray(pageRows)) return;

  pageRows.forEach((cells) => {
    if (!Array.isArray(cells)) return;
    const row = document.createElement('tr');
    cells.forEach((cell) => {
      const td = document.createElement('td');
      td.textContent = cell;
      row.appendChild(td);
    });
    tbody.appendChild(row);
  });

  renderPaginationButtons();
}

function renderPaginationButtons() {
  const pageCount = Math.ceil(allRows.length / rowsPerPage);
  const container = document.getElementById('pagination');
  container.innerHTML = '';

  if (pageCount <= 10) {
    for (let i = 1; i <= pageCount; i++) {
      addPageBtn(i);
    }
  } else {
    let pages = [];

    pages.push(1);

    if (currentPage > 4) pages.push('...');

    let start = Math.max(2, currentPage - 2);
    let end = Math.min(pageCount - 1, currentPage + 2);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (currentPage < pageCount - 3) pages.push('...');

    pages.push(pageCount);

    pages.forEach((p, idx) => {
      if (p === '...') {
        // Не добавяй многоточие два пъти поред
        if (idx === 0 || pages[idx - 1] === '...') return;
        const span = document.createElement('span');
        span.textContent = '...';
        span.style.margin = '0 4px';
        container.appendChild(span);
      } else {
        addPageBtn(p);
      }
    });
  }

  function addPageBtn(i) {
    const btn = document.createElement('button');
    btn.textContent = i;
    btn.disabled = i === currentPage;
    if (i === currentPage) btn.classList.add('active');
    btn.addEventListener('click', () => {
      currentPage = i;
      renderTablePage(currentPage);
    });
    container.appendChild(btn);
  }
}

function getSelectedTemplate() {
  const selected = document.querySelector('input[name="template"]:checked');
  return selected ? selected.value : null;
}

let currentIndex = 0;

function showCard(index) {
  const box = document.getElementById('singleCardContainer');
  const info = document.getElementById('cardIndexInfo');
  box.replaceChildren();
  info.textContent = '';
  if (!allRows[index]) return;
  const card = document.createElement('div');
  card.className = 'card';
  card.id = 'card';
  card.style.backgroundImage = 'url("templates/' + getSelectedTemplate() + '")';
  const heading = document.createElement('h2');
  heading.textContent = allRows[index][2];
  card.appendChild(heading);
  box.appendChild(card);
  info.textContent = index + 1 + ' / ' + allRows.length;
  return card;
}

document.getElementById('prevBtn').addEventListener('click', () => {
  if (currentIndex > 0) showCard(--currentIndex);
});
document.getElementById('nextBtn').addEventListener('click', () => {
  if (currentIndex + 1 < allRows.length) showCard(++currentIndex);
});

function parseRecipients(text) {
  const result = Papa.parse(text, { delimiter: ',', skipEmptyLines: 'greedy' });
  const [header, ...rows] = result.data;
  if (
    result.errors.length ||
    !header ||
    header.map((v) => v.trim()).join(',') !== 'име,имейл,пожелание' ||
    !rows.length
  ) {
    throw new Error('Проверете заглавния ред и добавете поне един получател.');
  }
  return rows.map((row, i) => {
    const [name, email, message] = row.map((v) => v.trim());
    if (
      row.length !== 3 ||
      !name ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !message ||
      message.length > 200
    ) {
      throw new Error('Невалидни данни на ред ' + (i + 2));
    }
    return [name, email, message];
  });
}

const fileInput = document.getElementById('csvFile');
const progress = document.getElementById('progressContainer');
const send = document.getElementById('sendAllBtn');
fileInput.addEventListener('change', async () => {
  clearTable();
  clearError();
  allRows = [];
  currentIndex = 0;
  progress.style.display = 'none';
  const file = fileInput.files[0];
  if (!file) return;
  fileInput.disabled = true;
  try {
    if (!/\.csv$/i.test(file.name)) throw new Error('Моля изберете CSV файл.');
    allRows = parseRecipients(await file.text());
    send.disabled = false;
    showCard(0);
    table.innerHTML =
      '<thead><tr><th>Име</th><th>Имейл</th><th>Пожелание</th></tr></thead><tbody></tbody>';
    renderTablePage(1);
    showStep(2);
  } catch (error) {
    showError(error.message);
  } finally {
    fileInput.value = '';
    fileInput.disabled = false;
  }
});

document.querySelectorAll('input[name="template"]').forEach((radio) => {
  radio.addEventListener('change', () => showCard(currentIndex));
});

send.addEventListener('click', async () => {
  if (!allRows.length || send.disabled) return;
  if (!confirm('Изпращане на ' + allRows.length + ' картички?')) return;
  const controls = document.querySelectorAll('#step3 button, #step3 input');
  controls.forEach((control) => (control.disabled = true));
  const bar = document.getElementById('progressBar');
  const status = document.getElementById('progressText');
  progress.style.display = 'block';
  bar.value = 0;
  bar.max = allRows.length;
  status.textContent = 'Подготовка…';
  try {
    for (const [i, [name, email]] of allRows.entries()) {
      currentIndex = i;
      const canvas = await html2canvas(showCard(i));
      const response = await fetch('send_card_email.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, image: canvas.toDataURL('image/png') }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'Неуспешно изпращане.');
      bar.value = i + 1;
      status.textContent = 'Изпратени ' + bar.value + ' / ' + allRows.length;
    }
  } catch (error) {
    status.textContent =
      'Изпратени ' + bar.value + ' / ' + allRows.length + '. ' + error.message;
  } finally {
    controls.forEach((control) => (control.disabled = false));
    if (bar.value > 0) send.disabled = true;
  }
});

function showStep(step) {
  document.querySelectorAll('.step-section').forEach((s) => s.classList.remove('active'));
  const section = document.getElementById('step' + step);
  if (section) {
    section.classList.add('active');
  }
  document.getElementById('sendAllBtn').style.display = step === 3 ? 'block' : 'none';
}

document.addEventListener('DOMContentLoaded', function () {
  const backToStep1Btn = document.getElementById('backToStep1Btn');
  if (backToStep1Btn) {
    backToStep1Btn.addEventListener('click', function () {
      showStep(1);
    });
  }

  const toStep3Btn = document.getElementById('toStep3Btn');
  if (toStep3Btn) {
    toStep3Btn.addEventListener('click', function () {
      showStep(3);
    });
  }

  const backToStep2Btn = document.getElementById('backToStep2Btn');
  if (backToStep2Btn) {
    backToStep2Btn.addEventListener('click', function () {
      showStep(2);
    });
  }
});
