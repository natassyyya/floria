import { fmt, unique, loadData, analyze, tableRows, exportCSV, source } from './data.js';
import { drawCharts, saveChart } from './charts.js';

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const year = $('#year'),
  region = $('#region'),
  query = $('#search');
let data, state, results;
let page = 1,
  sortKey = 'rank',
  direction = 1;
const pageSize = 10;

// Bandingkan negara yang sama, walaupun posisi puncak atau terakhir berpindah.
function delta(value, digits = 3) {
  if (value === null) return '';
  const style = value > 0 ? '' : value < 0 ? 'loss' : 'stable';
  const symbol = value > 0 ? 'arrow-up-right' : value < 0 ? 'arrow-down-right' : 'minus';
  const meaning = value > 0 ? 'Naik ' : value < 0 ? 'Turun ' : 'Tetap ';
  return (
    '<b class="' +
    style +
    '" aria-label="' +
    meaning +
    fmt(Math.abs(value), digits) +
    '">' +
    icon(symbol) +
    (value === 0 ? 'Tetap' : fmt(Math.abs(value), digits)) +
    '</b>'
  );
}
function summary() {
  const { rows, year, mean, change, previous } = state;
  const first = rows[0],
    last = rows.at(-1);
  const details = (row) => {
    const old = previous.find((d) => d.code === row.code);
    return 'Skor ' + fmt(row.score) + ' ' + (old ? delta(row.score - old.score) : '');
  };
  const prior = 'dari ' + (year - 1);
  const stats = [
    [
      'smile',
      'Rata-rata Skor Kebahagiaan',
      fmt(mean),
      change === null ? 'Skala 0–10' : delta(change) + ' ' + prior,
      'flower',
    ],
    ['trophy', 'Negara Paling Bahagia', first.country, details(first), 'sun'],
    [
      'earth',
      'Jumlah Negara',
      String(rows.length),
      previous.length
        ? rows.length === previous.length
          ? 'Sama seperti ' + (year - 1)
          : delta(rows.length - previous.length, 0) + ' ' + prior
        : 'Negara terdata',
      'globe',
    ],
    ['frown', 'Negara dengan Skor Terendah', last.country, details(last), 'cloud'],
  ];
  $('#summary').innerHTML = stats
    .map(
      ([symbol, title, value, detail, image], i) =>
        '<article class="stat"><h3 class="stat-label">' +
        icon(symbol) +
        title +
        '</h3>' +
        '<strong class="' +
        (i % 2 ? 'name ' : '') +
        (value.length > 10 ? 'long' : '') +
        '">' +
        value +
        '</strong>' +
        '<div class="change" title="Perubahan dibandingkan tahun sebelumnya, jika tersedia">' +
        detail +
        '</div>' +
        '<img alt="" src="assets/illustrations/' +
        image +
        '.svg"></article>',
    )
    .join('');
  const comparison =
    change === null
      ? 'Data tahun sebelumnya tidak tersedia dalam periode ini.'
      : 'Rata-rata ' +
        (change === 0
          ? '<b>tetap</b>'
          : '<b>' + (change > 0 ? 'naik ' : 'turun ') + fmt(Math.abs(change)) + ' poin</b>') +
        ' dibandingkan dengan ' +
        (year - 1) +
        '.';
  const location = state.region ? 'di ' + state.region : 'di dunia';
  $('#findings').innerHTML =
    '<p><b>' +
    first.country +
    '</b> meraih skor tertinggi ' +
    location +
    ' pada ' +
    year +
    ', yaitu <b>' +
    fmt(first.score) +
    '</b> dari 10.</p><p>Selisih skor antara ' +
    first.country +
    ' dan ' +
    last.country +
    ' mencapai <b>' +
    fmt(first.score - last.score) +
    ' poin</b>.</p><p>' +
    comparison +
    '</p>';
}

function renderTable() {
  results = tableRows(state.rows, query.value, sortKey, direction);
  const start = (page - 1) * pageSize,
    count = results.length;
  const pages = Math.ceil(count / pageSize);
  $('tbody').innerHTML = results
    .slice(start, start + pageSize)
    .map((r) => {
      const flag = ['xc', 'xs'].includes(r.code)
        ? ''
        : '<img alt="" src="assets/icons/flags/' + r.code + '.svg">';
      return (
        '<tr><td>' +
        r.rank +
        '</td><td>' +
        flag +
        r.country +
        '</td><td>' +
        r.region +
        '</td><td>' +
        fmt(r.score, r.score === Number(r.score.toFixed(3)) ? 3 : 4) +
        '</td><td>' +
        r.year +
        '</td></tr>'
      );
    })
    .join('');
  $('#empty').hidden = count > 0;
  $('#csv').disabled = !count;
  $('#total').textContent = count
    ? 'Menampilkan ' +
      (start + 1) +
      '–' +
      Math.min(start + pageSize, count) +
      ' dari ' +
      count +
      ' negara'
    : '0 negara';
  all('th button').forEach((button) => {
    const active = sortKey === button.dataset.key;
    if (active)
      button.parentNode.setAttribute('aria-sort', direction === 1 ? 'ascending' : 'descending');
    else button.parentNode.removeAttribute('aria-sort');
    button.querySelector('svg, i')?.remove();
    button.insertAdjacentHTML(
      'beforeend',
      icon(active ? (direction === 1 ? 'arrow-up' : 'arrow-down') : 'chevrons-up-down'),
    );
  });
  const controls = $('#pages');
  controls.replaceChildren();
  function add(n, label, content, disabled = false) {
    const button = document.createElement('button');
    button.innerHTML = content;
    button.ariaLabel = label;
    if (page === n) button.setAttribute('aria-current', 'page');
    button.disabled = disabled;
    button.onclick = () => {
      page = n;
      renderTable();
      $('#pages [aria-current]').focus({ preventScroll: true });
    };
    controls.append(button);
  }
  if (pages > 1) {
    add(page - 1, 'Halaman sebelumnya', icon('chevron-left'), page === 1);
    const from = Math.max(1, Math.min(page - 2, pages - 4));
    for (let n = from; n <= Math.min(pages, from + 4); n++) add(n, 'Halaman ' + n, n);
    add(page + 1, 'Halaman berikutnya', icon('chevron-right'), page === pages);
  }
  window.drawIcons();
}

function chooseRegion(name) {
  region.value = region.value === name ? '' : name;
  render();
}

function render() {
  state = analyze(data, Number(year.value), region.value);
  const area = state.region || 'dunia';
  const yearLabel = state.year;
  summary();
  $('#top-card h2').textContent = Math.min(10, state.rows.length) + ' Negara Paling Bahagia';
  $('#top-caption').textContent = 'Skor kebahagiaan tertinggi di ' + area + ' pada ' + yearLabel;
  $('#trend-caption').textContent =
    'Rata-rata skor ' + (state.region ? 'di ' + area : 'global') + ' per tahun, 2014–2025';
  $('#pie-caption').textContent =
    'Proporsi ' + state.total + ' negara menurut wilayah pada ' + yearLabel;
  $('#areas-caption').textContent = 'Rata-rata skor setiap wilayah pada ' + yearLabel;
  $('#table-caption').textContent =
    (state.region || 'Semua Wilayah') + ' · ' + yearLabel + ' · Peringkat sesuai filter';
  drawCharts(state, chooseRegion);
  page = 1;
  renderTable();
  updateNav();
}

function updateNav() {
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  const links = all('nav a');
  const current = atEnd
    ? links.at(-1)
    : links.filter((a) => $(a.hash).getBoundingClientRect().top <= 100).at(-1) || links[0];
  links.forEach((a) =>
    a === current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'),
  );
}
function setupNavigation() {
  const mobile = matchMedia('(max-width:1050px)');
  const toggle = (open) => {
    document.body.classList.toggle('open', open);
    $('main').inert = $('.mobilebar').inert = open;
    $('#menu').ariaExpanded = String(open);
    if (open) requestAnimationFrame(() => $('#close').focus());
    else if (mobile.matches) $('#menu').focus({ preventScroll: true });
  };
  $('#menu').onclick = () => toggle(true);
  $('#close').onclick = $('#veil').onclick = () => toggle(false);
  all('aside a').forEach((a) => (a.onclick = () => toggle(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('open')) toggle(false);
  });
  $('#collapse').onclick = () => {
    const collapsed = document.body.classList.toggle('compact');
    const button = $('#collapse');
    button.ariaExpanded = String(!collapsed);
    button.title = button.ariaLabel = collapsed ? 'Perluas menu' : 'Ciutkan menu';
    button.innerHTML = icon(collapsed ? 'panel-left-open' : 'panel-left-close');
    window.drawIcons();
    drawCharts(state, chooseRegion);
  };
  mobile.onchange = () => toggle(false);
  window.addEventListener('scroll', updateNav, { passive: true });
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (state) drawCharts(state, chooseRegion);
    }, 180);
  });
}

async function init() {
  setupNavigation();
  all('.report').forEach((link) => (link.href = source));
  for (const card of all('.plots article')) {
    const id = card.querySelector('canvas').id;
    const label = 'Unduh grafik ' + card.querySelector('h2').textContent + ' (PNG)';
    card.insertAdjacentHTML(
      'beforeend',
      '<button class="icon png" title="' +
        label +
        '" aria-label="' +
        label +
        '">' +
        icon('download') +
        '</button><a class="source" href="' +
        source +
        '">Sumber: World Happiness Report ' +
        icon('external-link') +
        '</a>',
    );
    card.querySelector('button').onclick = () => saveChart(id, state);
  }
  all('.report,.source,#tentang a').forEach((a) => {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  });
  window.drawIcons();
  [data] = await Promise.all([loadData(), document.fonts.ready]);
  const years = unique(data, 'year').reverse();
  years.forEach((y) => year.add(new Option(y, y)));
  unique(data, 'region').forEach((r) => region.add(new Option(r, r)));
  $('#scope').textContent =
    fmt(data.length, 0) +
    ' observasi negara-tahun dari ' +
    years.at(-1) +
    ' hingga ' +
    years[0] +
    ' (Gambar 2.1). Istilah negara mencakup teritori yang dilaporkan terpisah. Cakupan dapat berubah setiap tahun.';
  year.onchange = region.onchange = render;
  query.oninput = () => {
    page = 1;
    renderTable();
  };
  $('#clear').onclick = () => {
    query.value = '';
    query.oninput();
    query.focus();
  };
  all('th button').forEach(
    (button) =>
      (button.onclick = () => {
        direction = sortKey === button.dataset.key ? -direction : 1;
        sortKey = button.dataset.key;
        page = 1;
        renderTable();
      }),
  );
  $('#csv').onclick = () => exportCSV(results, state.year);
  $('#notice').hidden = true;
  render();
}
init().catch((error) => {
  $('#notice').hidden = false;
  $('#notice').textContent =
    'Dashboard gagal dimuat. Buka melalui server lokal atau muat ulang halaman.';
  console.error(error);
});
