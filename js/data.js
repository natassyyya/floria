// Perhitungan memakai presisi data sumber. Pembulatan hanya untuk tampilan.
export const source = 'https://www.worldhappiness.report/data-sharing/';
export const fmt = (number, digits = 3) =>
  number.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
export const average = (rows) => rows.reduce((sum, row) => sum + row.score, 0) / rows.length;
export const unique = (data, key) => [...new Set(data.map((row) => row[key]))].sort();

export async function loadData() {
  const response = await fetch('data/happiness.json');
  if (!response.ok) throw Error('Dataset gagal dimuat');
  return response.json();
}

export function analyze(data, year, region) {
  const world = data.filter((row) => row.year === year);
  const scope = region ? data.filter((row) => row.region === region) : data;
  const rows = scope
    .filter((row) => row.year === year)
    .sort((a, b) => b.score - a.score)
    .map((row, i) => ({ ...row, rank: i + 1 }));
  const previous = scope.filter((row) => row.year === year - 1);
  const trend = unique(data, 'year').map((year) => {
    const subset = scope.filter((row) => row.year === year);
    return { year, score: average(subset), count: subset.length };
  });

  // Kedua grafik wilayah selalu memuat konteks global pada tahun yang sama.
  const regions = unique(world, 'region').map((name) => {
    const group = world.filter((row) => row.region === name);
    return {
      name,
      score: average(group),
      count: group.length,
      percent: (group.length * 100) / world.length,
    };
  });
  return {
    year,
    region,
    rows,
    previous,
    trend,
    regions,
    total: world.length,
    mean: average(rows),
    change: previous.length ? average(rows) - average(previous) : null,
  };
}

export function tableRows(rows, query, key, direction) {
  const term = query.trim().toLocaleLowerCase('id');
  return rows
    .filter((r) => r.country.toLocaleLowerCase('id').includes(term))
    .sort((a, b) => {
      const comparison =
        typeof a[key] === 'string' ? a[key].localeCompare(b[key], 'id') : a[key] - b[key];
      return direction * comparison;
    });
}

export function download(blob, name) {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
}

export function exportCSV(rows, year) {
  // Sertakan semua halaman hasil pencarian dan simpan presisi asli skor.
  const lines = rows.map((r) =>
    [r.rank, r.country, r.region, r.score, r.year]
      .map((value) => '"' + String(value).replaceAll('"', '""') + '"')
      .join(','),
  );
  const header = 'Peringkat,Negara,Wilayah,Skor Kebahagiaan,Tahun';
  download(
    new Blob(['\uFEFF' + [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    'floria-' + year + '.csv',
  );
}
