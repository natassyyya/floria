import { fmt, download } from './data.js';

const styles = getComputedStyle(document.documentElement);
const color = (name) => styles.getPropertyValue('--' + name).trim();
const font = '"Plus Jakarta Sans", sans-serif';
const text = color('ink'),
  rose = color('rose'),
  white = color('paper');
const palette = {
  Afrika: 'blue',
  'Amerika Selatan': 'rose',
  'Amerika Utara': 'butter',
  Asia: 'pink',
  Eropa: 'mint',
  Oseania: 'cream',
};
const charts = {};
const flags = new Map();
const short = () => document.querySelector('#trend-card').clientWidth < 490;
const tick = () => ({
  color: color('tick'),
  font: { family: font, size: short() ? 10 : 11, weight: 500 },
  padding: 7,
});
const axis = () => ({
  border: { display: false, dash: [4, 4] },
  grid: { drawTicks: false, color: color('grid') },
  ticks: tick(),
});
const hiddenGrid = () => ({ ...axis(), grid: { display: false } });
const ink = (ctx, size, weight = 650) => {
  ctx.fillStyle = text;
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.textBaseline = 'middle';
};
function base(mode, label) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    devicePixelRatio: Math.max(2, window.devicePixelRatio),
    animation: matchMedia('(prefers-reduced-motion:reduce)').matches
      ? false
      : { duration: 650, easing: 'easeOutQuart' },
    interaction: { mode, intersect: mode === 'nearest' },
    plugins: {
      legend: { display: false },
      tooltip: {
        displayColors: false,
        padding: 11,
        cornerRadius: 10,
        backgroundColor: color('ink'),
        titleFont: { family: font },
        bodyFont: { family: font },
        callbacks: { label: (item) => label(item.dataIndex) },
      },
    },
  };
}
function build(id, type, labels, dataset, options, draw) {
  charts[id]?.destroy();
  const canvas = document.getElementById(id);
  charts[id] = new Chart(canvas, {
    type,
    data: { labels, datasets: [dataset] },
    options,
    plugins: draw
      ? [
          {
            id: 'keterangan',
            afterDatasetsDraw(chart) {
              chart.ctx.save();
              draw(chart, chart.ctx, chart.getDatasetMeta(0).data);
              chart.ctx.restore();
            },
          },
        ]
      : [],
  });
}

// Bendera dan angka digambar dalam kanvas agar juga terlihat pada hasil PNG.
function ranking(rows) {
  const top = rows.slice(0, 10);
  for (const { code } of top) {
    if (flags.has(code) || ['xc', 'xs'].includes(code)) continue;
    const image = new Image();
    flags.set(code, image);
    image.onload = () => charts.top?.draw();
    image.src = 'assets/icons/flags/' + code + '.svg';
  }
  const options = base('index', (i) => 'Skor ' + fmt(top[i].score));
  options.indexAxis = 'y';
  options.interaction.axis = 'y';
  options.layout = { padding: { left: short() ? 104 : 141, right: 42, top: 1 } };
  options.scales = {
    x: { ...axis(), min: 0, max: 8, ticks: { ...tick(), stepSize: 2 } },
    y: { display: false },
  };
  build(
    'top',
    'bar',
    top.map((r) => r.country),
    {
      data: top.map((r) => r.score),
      backgroundColor: top.map((_, i) => color(i ? 'blue' : 'pink')),
      borderSkipped: false,
      borderRadius: 7,
      maxBarThickness: 18,
      barPercentage: 0.78,
      categoryPercentage: 0.84,
    },
    options,
    ({ chartArea }, ctx, bars) => {
      bars.forEach(({ x, y }, i) => {
        const image = flags.get(top[i].code);
        const w = short() ? 16 : 20;
        if (image?.naturalWidth) {
          ctx.save();
          const h = w * 0.75;
          ctx.beginPath();
          ctx.roundRect(1, y - h / 2, w, h, 2);
          ctx.clip();
          ctx.drawImage(image, 1, y - h / 2, w, h);
          ctx.strokeStyle = color('border');
          ctx.stroke();
          ctx.restore();
        }
        ink(ctx, short() ? 10.5 : 12, i ? 550 : 750);
        const name = top[i].country,
          limit = chartArea.left - w - 16;
        const lines = [name];
        if (ctx.measureText(name).width > limit && name.includes(' ')) {
          const words = name.split(' ');
          const split = Math.ceil(words.length / 2);
          lines.splice(0, 1, words.slice(0, split).join(' '), words.slice(split).join(' '));
        }
        lines.forEach((s, j) => ctx.fillText(s, w + 9, y + (j - (lines.length - 1) / 2) * 12, limit));
        ink(ctx, short() ? 10 : 11.5, 700);
        ctx.fillText(fmt(top[i].score), x + 7, y);
      });
    },
  );
}

function line({ trend, year }) {
  const index = trend.findIndex((d) => d.year === year);
  const values = trend.map((d) => d.score);
  const options = base(
    'index',
    (i) => 'Rata-rata ' + fmt(values[i]) + ' · ' + trend[i].count + ' negara',
  );
  options.interaction.axis = 'x';
  options.layout = { padding: { top: 36, right: 14 } };
  const step = Math.max(...values) - Math.min(...values) > 0.45 ? 0.2 : 0.1;
  options.scales = {
    x: {
      ...hiddenGrid(),
      ticks: {
        ...tick(),
        maxRotation: 0,
        autoSkip: false,
        callback: (_, i) => (short() && i % 2 !== index % 2 ? '' : String(trend[i].year)),
      },
      afterFit: (scale) => {
        scale.height = 31;
      },
    },
    y: {
      ...axis(),
      min: Math.floor((Math.min(...values) - 0.04) / step) * step,
      max: Math.ceil((Math.max(...values) + 0.03) / step) * step,
      ticks: { ...tick(), stepSize: step, callback: (n) => fmt(n, 1) },
    },
  };
  // Latar merah muda makin transparan ke bawah, tanpa mengubah nilai seri.
  const fill = ({ chart }) => {
    if (!chart.chartArea) return 'transparent';
    const gradient = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
    gradient.addColorStop(0, color('pink') + '99');
    gradient.addColorStop(1, color('pink') + '0a');
    return gradient;
  };
  build(
    'trend',
    'line',
    trend.map((d) => d.year),
    {
      data: values,
      borderColor: rose,
      borderWidth: 3,
      cubicInterpolationMode: 'monotone',
      tension: 0.32,
      fill: true,
      backgroundColor: fill,
      pointBackgroundColor: values.map((_, i) => (i === index ? rose : white)),
      pointBorderColor: rose,
      pointBorderWidth: 2.3,
      pointRadius: values.map((_, i) => (i === index ? 5 : 3.8)),
      pointHoverRadius: 6,
    },
    options,
    ({ chartArea, width }, ctx, points) => {
      const { x, y } = points[index];
      ctx.strokeStyle = rose;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + 7);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      ctx.fillStyle = color('pink') + '66';
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      const left = Math.min(width - 56, Math.max(chartArea.left - 20, x - 27));
      ctx.fillStyle = rose;
      ctx.beginPath();
      ctx.roundRect(left, y - 40, 54, 25, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 16);
      ctx.lineTo(x, y - 10);
      ctx.lineTo(x + 5, y - 16);
      ctx.fill();
      ink(ctx, 12, 750);
      ctx.fillStyle = white;
      ctx.textAlign = 'center';
      ctx.fillText(fmt(values[index]), left + 27, y - 28);
    },
  );
}

function distribution({ regions, region }, choose) {
  const groups = [...regions].sort((a, b) => b.count - a.count);
  const colors = groups.map((d) => color(palette[d.name]));
  const options = base(
    'nearest',
    (i) => groups[i].count + ' negara · ' + fmt(groups[i].percent, 1) + '%',
  );
  options.layout = { padding: 9 };
  options.onClick = (_, items) => {
    if (items.length) choose(groups[items[0].index].name);
  };
  options.onHover = (_, items, chart) =>
    (chart.canvas.style.cursor = items.length ? 'pointer' : 'default');
  build(
    'pie',
    'pie',
    groups.map((d) => d.name),
    {
      data: groups.map((d) => d.count),
      backgroundColor: colors,
      borderWidth: 2,
      borderColor: groups.map((d) => (d.name === region ? rose : white)),
      offset: groups.map((d) => (d.name === region ? 14 : 0)),
      hoverOffset: 8,
    },
    options,
    (_, ctx, arcs) => {
      ink(ctx, 11, 750);
      ctx.textAlign = 'center';
      arcs.forEach((arc, i) => {
        if (groups[i].percent < 7 || arc.outerRadius < 89) return;
        const angle = (arc.startAngle + arc.endAngle) / 2;
        const radius = arc.outerRadius * 0.685;
        ctx.fillStyle = colors[i] === rose ? white : text;
        ctx.fillText(
          fmt(groups[i].percent, 1) + '%',
          arc.x + Math.cos(angle) * radius,
          arc.y + Math.sin(angle) * radius,
        );
      });
    },
  );
  const list = document.querySelector('#legend');
  list.replaceChildren();
  groups.forEach((d, i) => {
    const item = document.createElement('li'),
      button = document.createElement('button');
    button.innerHTML = '<i></i>' + d.name + '<b>' + fmt(d.percent, 1) + '%</b>';
    button.style.setProperty('--color', colors[i]);
    button.setAttribute('aria-pressed', d.name === region);
    button.title = d.count + ' negara · ' + (d.name === region ? 'Hapus filter' : 'Pilih wilayah');
    button.onclick = () => choose(d.name);
    item.append(button);
    list.append(item);
  });
}

function comparison({ regions, region }) {
  const groups = [...regions].sort((a, b) => b.score - a.score);
  const options = base('index', (i) => fmt(groups[i].score) + ' poin · ' + groups[i].count + ' negara');
  options.plugins.tooltip.callbacks.title = (items) => groups[items[0].dataIndex].name;
  options.scales = {
    x: {
      ...hiddenGrid(),
      ticks: {
        ...tick(),
        autoSkip: false,
        maxRotation: 0,
        font: { family: font, size: short() ? 9.5 : 11 },
      },
    },
    y: { ...axis(), min: 0, max: 8, ticks: { ...tick(), stepSize: 2 } },
  };
  build(
    'areas',
    'bar',
    groups.map((d) => d.name.split(' ')),
    {
      data: groups.map((d) => d.score),
      backgroundColor: groups.map((d) => color(d.name === 'Oseania' ? 'lime' : palette[d.name])),
      borderColor: rose,
      borderWidth: groups.map((d) => (d.name === region ? 2 : 0)),
      borderRadius: 9,
      barPercentage: 0.8,
      maxBarThickness: 62,
    },
    options,
    (_, ctx, bars) => {
      ink(ctx, short() ? 10 : 12, 700);
      ctx.textAlign = 'center';
      bars.forEach(({ x, y }, i) => ctx.fillText(fmt(groups[i].score, 2), x, y - 10));
    },
  );
}

export function drawCharts(state, choose) {
  ranking(state.rows);
  line(state);
  distribution(state, choose);
  comparison(state);
}

// Susun kembali grafik pada kanvas lebar tetap agar unduhan dari ponsel tetap tajam.
export function saveChart(id, state) {
  const graph = charts[id];
  graph.stop();
  graph.setActiveElements([]);
  graph.tooltip.setActiveElements([], { x: 0, y: 0 });
  graph.update('none');
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  const w = 1100,
    h = id === 'pie' ? 620 : Math.round((graph.height / graph.width) * 960);
  canvas.width = w;
  canvas.height = h + 246;
  ctx.fillStyle = white;
  ctx.fillRect(0, 0, w, canvas.height);
  ink(ctx, 33, 800);
  ctx.fillText(document.querySelector('#' + id + '-card h2').textContent, 58, 58, 980);
  ink(ctx, 22);
  ctx.fillStyle = color('tick');
  ctx.fillText(
    (id === 'trend' ? '2014–2025 · Tahun terpilih ' : '') +
      state.year +
      ' · ' +
      (state.region && ['areas', 'pie'].includes(id) ? 'Sorotan wilayah · ' : '') +
      (state.region || 'Semua Wilayah'),
    58,
    111,
  );
  if (id === 'pie') {
    const ratio = Math.min(590 / graph.width, 590 / graph.height);
    ctx.drawImage(graph.canvas, 40, 145, graph.width * ratio, graph.height * ratio);
    graph.data.labels.forEach((label, i) => {
      const y = 246 + 70 * i;
      ctx.fillStyle = graph.data.datasets[0].backgroundColor[i];
      ctx.fillRect(660, y - 10, 22, 22);
      ink(ctx, 22);
      ctx.fillText(label, 696, y);
      ctx.fillText(fmt(state.regions.find((r) => r.name === label).percent, 1) + '%', 944, y);
    });
  } else ctx.drawImage(graph.canvas, 64, 150, 960, h);
  ink(ctx, 20, 500);
  ctx.fillStyle = color('tick');
  ctx.fillText(
    'Floria   ·   World Happiness Report 2026   ·   worldhappiness.report/data-sharing/',
    58,
    h + 194,
  );
  canvas.toBlob((blob) => download(blob, 'floria-' + id + '-' + state.year + '.png'));
}
